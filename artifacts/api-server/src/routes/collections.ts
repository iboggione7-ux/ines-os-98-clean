import { Readable } from "stream";
import { exec } from "child_process";
import { promisify } from "util";
import { readFile, writeFile, rm, readdir, mkdir } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { randomUUID } from "crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import {
  db,
  collectionTable,
  collectionSectionTable,
  collectionSectionImageTable,
} from "@workspace/db";
import { eq, asc, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import {
  ObjectNotFoundError,
  ObjectStorageService,
  objectStorageClient,
} from "../lib/objectStorage";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();
const execAsync = promisify(exec);

// ── Helpers ─────────────────────────────────────────────────────────────

/**
 * Upload a buffer directly to private object storage from the server.
 * Returns the normalised object path (e.g. `/objects/uploads/uuid`).
 */
async function uploadBufferToStorage(
  buffer: Buffer,
  contentType: string,
): Promise<string> {
  const privateObjectDir = objectStorageService.getPrivateObjectDir();
  const objectId = randomUUID();

  const dirParts = privateObjectDir.replace(/^\//, "").split("/");
  const bucketName = dirParts[0];
  const prefix = dirParts.slice(1).join("/");
  const objectName = prefix
    ? `${prefix}/uploads/${objectId}`
    : `uploads/${objectId}`;

  const bucket = objectStorageClient.bucket(bucketName);
  const file = bucket.file(objectName);

  await file.save(buffer, { contentType, resumable: false });
  return `/objects/uploads/${objectId}`;
}

// ── Admin guard ────────────────────────────────────────────────────────────────

type AdminResult = { ok: true } | { ok: false; status: 401 | 403 | 503; error: string };

function adminCheck(req: Request): AdminResult {
  const adminId    = process.env.ADMIN_USER_ID;
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminId && !adminEmail) {
    return { ok: false, status: 503, error: "Admin not configured." };
  }
  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  const user = (req as Request & { user?: { id?: string; email?: string } }).user;
  if (!user) return { ok: false, status: 401, error: "Unauthorized" };
  if (adminId && user.id === adminId) return { ok: true };
  if (adminEmail && user.email === adminEmail) return { ok: true };
  return { ok: false, status: 403, error: "Forbidden" };
}

// ── Helpers ────────────────────────────────────────────────────────────────────

/** Resolve object-storage paths through the proxy, leave other URLs as-is. */
function resolveSrc(src: string | null | undefined, proxy: string): string | null {
  if (!src) return null;
  return src.startsWith("/objects/") ? proxy : src;
}

function coverProxySrc(id: string): string {
  return `/api/collections/${id}/cover/photo`;
}

function imageProxySrc(imageId: number): string {
  return `/api/collections/images/${imageId}/photo`;
}

// ── Build full nested collection response ──────────────────────────────────────

async function buildCollectionPayload(collectionId: string) {
  const [col] = await db
    .select()
    .from(collectionTable)
    .where(eq(collectionTable.id, collectionId))
    .limit(1);
  if (!col) return null;

  const sections = await db
    .select()
    .from(collectionSectionTable)
    .where(eq(collectionSectionTable.collectionId, collectionId))
    .orderBy(asc(collectionSectionTable.sortOrder));

  const sectionIds = sections.map((s) => s.id);
  let allImages: (typeof collectionSectionImageTable.$inferSelect)[] = [];
  if (sectionIds.length > 0) {
    // Fetch images for all sections in one query
    
    allImages = await db
      .select()
      .from(collectionSectionImageTable)
      .where(inArray(collectionSectionImageTable.sectionId, sectionIds))
      .orderBy(
        asc(collectionSectionImageTable.groupSortOrder),
        asc(collectionSectionImageTable.sortOrder)
      );
  }

  const imagesBySectionId = new Map<number, typeof allImages>();
  for (const img of allImages) {
    if (!imagesBySectionId.has(img.sectionId)) imagesBySectionId.set(img.sectionId, []);
    imagesBySectionId.get(img.sectionId)!.push(img);
  }

  return {
    id:          col.id,
    nameEn:      col.nameEn,
    nameEs:      col.nameEs,
    year:        col.year ?? null,
    cover:       resolveSrc(col.cover, coverProxySrc(col.id)),
    descEn:      col.descEn ?? null,
    descEs:      col.descEs ?? null,
    editorialId: col.editorialId ?? null,
    sortOrder:   col.sortOrder,
    sections: sections.map((sec) => {
      const imgs = imagesBySectionId.get(sec.id) ?? [];
      return {
        id:       sec.id,
        type:     sec.type,
        titleEn:  sec.titleEn,
        titleEs:  sec.titleEs,
        descEn:   sec.descEn ?? null,
        descEs:   sec.descEs ?? null,
        sortOrder: sec.sortOrder,
        images: imgs.map((img) => ({
          id:             img.id,
          src:            resolveSrc(img.src, imageProxySrc(img.id))!,
          groupLabel:     img.groupLabel ?? null,
          groupSortOrder: img.groupSortOrder,
          sortOrder:      img.sortOrder,
        })),
      };
    }),
  };
}

// ── Schemas ────────────────────────────────────────────────────────────────────

const createCollectionSchema = z.object({
  id:          z.string().min(1).regex(/^[a-z0-9-]+$/),
  nameEn:      z.string().min(1),
  nameEs:      z.string().min(1),
  year:        z.string().optional(),
  descEn:      z.string().optional(),
  descEs:      z.string().optional(),
  editorialId: z.string().optional(),
});

const patchCollectionSchema = z.object({
  nameEn:      z.string().min(1).optional(),
  nameEs:      z.string().min(1).optional(),
  year:        z.string().nullable().optional(),
  descEn:      z.string().nullable().optional(),
  descEs:      z.string().nullable().optional(),
  editorialId: z.string().nullable().optional(),
});

/** Only allow object-storage paths or static collection asset paths.
 *  Rejects javascript:, data:, http(s): and other schemes that would
 *  be stored and later served/redirected to visitors. */
const SAFE_SRC_RE = /^(\/objects\/|\/collections\/)/;
const safeSrcString = z.string().min(1).refine(
  (v) => SAFE_SRC_RE.test(v),
  { message: "src must start with /objects/ or /collections/" }
);

const setCoverSchema = z.object({ src: safeSrcString });

const addImageSchema = z.object({
  src:            safeSrcString,
  groupLabel:     z.string().optional(),
  groupSortOrder: z.number().optional(),
});

const patchSectionSchema = z.object({
  descEn: z.string().nullable().optional(),
  descEs: z.string().nullable().optional(),
});

const reorderCollectionsSchema = z.object({
  order: z.array(z.object({ id: z.string(), sortOrder: z.number() })).min(1),
});

// ════════════════════════════════════════════════════════════════════════
// COLLECTION ROUTES
// ════════════════════════════════════════════════════════════════════════

/**
 * GET /collections
 * Public — returns all collections with their sections and images.
 */
router.get("/collections", async (req: Request, res: Response) => {
  try {
    const cols = await db
      .select()
      .from(collectionTable)
      .orderBy(asc(collectionTable.sortOrder));

    const results = await Promise.all(cols.map((c) => buildCollectionPayload(c.id)));
    res.json(results.filter(Boolean));
  } catch (err) {
    req.log.error({ err }, "Failed to fetch collections");
    res.status(500).json({ error: "Failed to fetch collections" });
  }
});

/**
 * GET /collections/:id
 * Public proxy for a cover stored in object storage.
 * IMPORTANT: registered before GET /collections/:id so Express does not
 * swallow "/cover/photo" as extra path segments on the /:id route.
 */
router.get("/collections/:id/cover/photo", async (req: Request, res: Response) => {
  try {
    const [col] = await db
      .select({ cover: collectionTable.cover })
      .from(collectionTable)
      .where(eq(collectionTable.id, String(req.params.id)))
      .limit(1);

    if (!col?.cover) { res.status(404).json({ error: "No cover" }); return; }

    if (!col.cover.startsWith("/objects/")) {
      res.redirect(col.cover);
      return;
    }

    const objectFile = await objectStorageService.getObjectEntityFile(col.cover);
    const response   = await objectStorageService.downloadObject(objectFile);
    res.status(response.status);
    response.headers.forEach((v, k) => res.setHeader(k, v));
    if (response.body) {
      const stream = Readable.fromWeb(response.body as ReadableStream<Uint8Array>);
      stream.pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    if (err instanceof ObjectNotFoundError) { res.status(404).json({ error: "Not found" }); return; }
    req.log.error({ err }, "Failed to serve collection cover");
    res.status(500).json({ error: "Failed to serve cover" });
  }
});

/**
 * GET /collections/images/:imageId/photo
 * Public proxy for a section image stored in object storage.
 * IMPORTANT: registered before GET /collections/:id for the same reason.
 */
router.get("/collections/images/:imageId/photo", async (req: Request, res: Response) => {
  const imageId = parseInt(String(req.params.imageId), 10);
  if (isNaN(imageId)) { res.status(400).json({ error: "Invalid image ID" }); return; }

  try {
    const [img] = await db
      .select()
      .from(collectionSectionImageTable)
      .where(eq(collectionSectionImageTable.id, imageId))
      .limit(1);

    if (!img) { res.status(404).json({ error: "Image not found" }); return; }

    if (!img.src.startsWith("/objects/")) {
      res.redirect(img.src);
      return;
    }

    const objectFile = await objectStorageService.getObjectEntityFile(img.src);
    const response   = await objectStorageService.downloadObject(objectFile);
    res.status(response.status);
    response.headers.forEach((v, k) => res.setHeader(k, v));
    if (response.body) {
      const stream = Readable.fromWeb(response.body as ReadableStream<Uint8Array>);
      stream.pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    if (err instanceof ObjectNotFoundError) { res.status(404).json({ error: "Not found" }); return; }
    req.log.error({ err }, "Failed to serve collection image");
    res.status(500).json({ error: "Failed to serve image" });
  }
});

/**
 * GET /collections/:id
 * Public — returns a single collection with sections and images.
 */
router.get("/collections/:id", async (req: Request, res: Response) => {
  try {
    const payload = await buildCollectionPayload(req.params.id as string);
    if (!payload) {
      res.status(404).json({ error: "Collection not found" });
      return;
    }
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch collection");
    res.status(500).json({ error: "Failed to fetch collection" });
  }
});

/**
 * POST /collections
 * Admin-only: create a new collection.
 */
router.post("/collections", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) { res.status(check.status).json({ error: check.error }); return; }

  const parsed = createCollectionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body", details: parsed.error.flatten() });
    return;
  }

  const { id, nameEn, nameEs, year, descEn, descEs, editorialId } = parsed.data;

  try {
    // Check for duplicate id
    const [existing] = await db
      .select({ id: collectionTable.id })
      .from(collectionTable)
      .where(eq(collectionTable.id, id))
      .limit(1);
    if (existing) {
      res.status(409).json({ error: "A collection with this ID already exists" });
      return;
    }

    // Determine next sort_order
    
    const [{ maxOrder }] = await db
      .select({ maxOrder: sql<number>`COALESCE(MAX(sort_order), -1)` })
      .from(collectionTable);

    // Insert collection + default sections atomically
    await db.transaction(async (tx) => {
      await tx.insert(collectionTable).values({
        id, nameEn, nameEs,
        year: year ?? null,
        descEn: descEn ?? null,
        descEs: descEs ?? null,
        editorialId: editorialId ?? null,
        sortOrder: (maxOrder ?? -1) + 1,
        updatedAt: new Date(),
      });

      const defaultSections = [
        { type: 'concept',        titleEn: 'Inspiration / Concept', titleEs: 'Inspiración / Concepto', sortOrder: 0 },
        { type: 'design-process', titleEn: 'Design Process',        titleEs: 'Bitácora',               sortOrder: 1 },
        { type: 'process',        titleEn: 'Development',           titleEs: 'Desarrollo',             sortOrder: 2 },
        { type: 'garments',       titleEn: 'Final Looks',           titleEs: 'Prendas Finales',        sortOrder: 3 },
        { type: 'editorial',      titleEn: 'Editorial',             titleEs: 'Editorial',              sortOrder: 4 },
      ];
      for (const sec of defaultSections) {
        await tx.insert(collectionSectionTable).values({ collectionId: id, ...sec });
      }
    });

    const payload = await buildCollectionPayload(id);
    res.status(201).json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to create collection");
    res.status(500).json({ error: "Failed to create collection" });
  }
});

/**
 * PATCH /collections/reorder
 * Admin-only: bulk-update sort_order for collections.
 * IMPORTANT: this route must be registered BEFORE PATCH /collections/:id so
 * Express does not capture "reorder" as the :id parameter.
 */
router.patch("/collections/reorder", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) { res.status(check.status).json({ error: check.error }); return; }

  const parsed = reorderCollectionsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      for (const { id, sortOrder } of parsed.data.order) {
        await tx.update(collectionTable).set({ sortOrder }).where(eq(collectionTable.id, id));
      }
    });
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to reorder collections");
    res.status(500).json({ error: "Failed to reorder" });
  }
});

/**
 * PATCH /collections/:id
 * Admin-only: update collection metadata.
 */
router.patch("/collections/:id", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) { res.status(check.status).json({ error: check.error }); return; }

  const parsed = patchCollectionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const id = String(req.params.id);
  type ColUpdate = Partial<typeof collectionTable.$inferInsert>;
  const updates: ColUpdate = { updatedAt: new Date() };
  if (parsed.data.nameEn  !== undefined) updates.nameEn  = parsed.data.nameEn;
  if (parsed.data.nameEs  !== undefined) updates.nameEs  = parsed.data.nameEs;
  // Preserve null so clients can clear nullable fields (e.g. year, descriptions).
  if ('year'        in parsed.data) updates.year        = parsed.data.year        ?? null;
  if ('descEn'      in parsed.data) updates.descEn      = parsed.data.descEn      ?? null;
  if ('descEs'      in parsed.data) updates.descEs      = parsed.data.descEs      ?? null;
  if ('editorialId' in parsed.data) updates.editorialId = parsed.data.editorialId ?? null;

  try {
    await db.update(collectionTable).set(updates).where(eq(collectionTable.id, id));
    const payload = await buildCollectionPayload(id);
    if (!payload) { res.status(404).json({ error: "Collection not found" }); return; }
    res.json(payload);
  } catch (err) {
    req.log.error({ err }, "Failed to update collection");
    res.status(500).json({ error: "Failed to update collection" });
  }
});

/**
 * DELETE /collections/:id
 * Admin-only: delete a collection and all its sections/images.
 */
router.delete("/collections/:id", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) { res.status(check.status).json({ error: check.error }); return; }

  const id = String(req.params.id);
  try {
    // Delete cover from object storage if uploaded
    const [col] = await db.select().from(collectionTable).where(eq(collectionTable.id, id)).limit(1);
    if (col?.cover?.startsWith("/objects/")) {
      try {
        const f = await objectStorageService.getObjectEntityFile(col.cover);
        await f.delete();
      } catch (_) { /* ignore */ }
    }

    // Delete all section images from object storage
    const sections = await db
      .select({ id: collectionSectionTable.id })
      .from(collectionSectionTable)
      .where(eq(collectionSectionTable.collectionId, id));

    if (sections.length > 0) {
      
      const imgs = await db
        .select()
        .from(collectionSectionImageTable)
        .where(inArray(collectionSectionImageTable.sectionId, sections.map((s) => s.id)));
      for (const img of imgs) {
        if (img.src.startsWith("/objects/")) {
          try {
            const f = await objectStorageService.getObjectEntityFile(img.src);
            await f.delete();
          } catch (_) { /* ignore */ }
        }
      }
    }

    // Cascading deletes handle sections and images via FK
    await db.delete(collectionTable).where(eq(collectionTable.id, id));
    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete collection");
    res.status(500).json({ error: "Failed to delete collection" });
  }
});

// ════════════════════════════════════════════════════════════════════════
// COVER PHOTO ROUTES
// ════════════════════════════════════════════════════════════════════════

/**
 * PUT /collections/:id/cover
 * Admin-only: set the cover photo (object path from /storage/uploads/request-url).
 */
router.put("/collections/:id/cover", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) { res.status(check.status).json({ error: check.error }); return; }

  const parsed = setCoverSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Missing 'src'" }); return; }

  const id = String(req.params.id);
  try {
    const [existing] = await db
      .select({ cover: collectionTable.cover })
      .from(collectionTable)
      .where(eq(collectionTable.id, id))
      .limit(1);

    if (!existing) { res.status(404).json({ error: "Collection not found" }); return; }

    const oldCover = existing.cover;

    await db
      .update(collectionTable)
      .set({ cover: parsed.data.src, updatedAt: new Date() })
      .where(eq(collectionTable.id, id));

    // Delete old cover from object storage
    if (oldCover?.startsWith("/objects/") && oldCover !== parsed.data.src) {
      try {
        const f = await objectStorageService.getObjectEntityFile(oldCover);
        await f.delete();
      } catch (_) { /* ignore */ }
    }

    res.json({ src: coverProxySrc(id) });
  } catch (err) {
    req.log.error({ err }, "Failed to set collection cover");
    res.status(500).json({ error: "Failed to set cover" });
  }
});

/**
 * DELETE /collections/:id/cover
 * Admin-only: remove the collection cover.
 */
router.delete("/collections/:id/cover", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) { res.status(check.status).json({ error: check.error }); return; }

  const id = String(req.params.id);
  try {
    const [col] = await db
      .select({ cover: collectionTable.cover })
      .from(collectionTable)
      .where(eq(collectionTable.id, id))
      .limit(1);

    if (!col) { res.status(404).json({ error: "Collection not found" }); return; }

    if (col.cover?.startsWith("/objects/")) {
      try {
        const f = await objectStorageService.getObjectEntityFile(col.cover);
        await f.delete();
      } catch (_) { /* ignore */ }
    }

    await db.update(collectionTable).set({ cover: null, updatedAt: new Date() }).where(eq(collectionTable.id, id));
    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete collection cover");
    res.status(500).json({ error: "Failed to delete cover" });
  }
});

// ════════════════════════════════════════════════════════════════════════
// SECTION ROUTES
// ════════════════════════════════════════════════════════════════════════

/**
 * PATCH /collections/:id/sections/:type
 * Admin-only: update section description text.
 */
router.patch("/collections/:id/sections/:type", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) { res.status(check.status).json({ error: check.error }); return; }

  const parsed = patchSectionSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid request body" }); return; }

  const id   = String(req.params.id);
  const type = String(req.params.type);

  try {
    const [sec] = await db
      .select()
      .from(collectionSectionTable)
      .where(eq(collectionSectionTable.collectionId, id))
      .orderBy(asc(collectionSectionTable.sortOrder));

    const found = await db
      .select()
      .from(collectionSectionTable)
      .where(eq(collectionSectionTable.collectionId, id));

    const section = found.find((s) => s.type === type);
    if (!section) { res.status(404).json({ error: "Section not found" }); return; }

    const updates: Record<string, unknown> = {};
    if ('descEn' in parsed.data) updates.descEn = parsed.data.descEn;
    if ('descEs' in parsed.data) updates.descEs = parsed.data.descEs;

    await db.update(collectionSectionTable).set(updates).where(eq(collectionSectionTable.id, section.id));

    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to update section");
    res.status(500).json({ error: "Failed to update section" });
  }
});

// ════════════════════════════════════════════════════════════════════════
// SECTION IMAGE ROUTES
// ════════════════════════════════════════════════════════════════════════

/**
 * POST /collections/:id/sections/:type/images
 * Admin-only: add an image to a collection section.
 */
router.post("/collections/:id/sections/:type/images", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) { res.status(check.status).json({ error: check.error }); return; }

  const parsed = addImageSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Missing 'src'" }); return; }

  const id   = String(req.params.id);
  const type = String(req.params.type);

  try {
    const sections = await db
      .select()
      .from(collectionSectionTable)
      .where(eq(collectionSectionTable.collectionId, id));

    const section = sections.find((s) => s.type === type);
    if (!section) { res.status(404).json({ error: "Section not found" }); return; }

    
    const [{ maxOrder }] = await db
      .select({ maxOrder: sql<number>`COALESCE(MAX(sort_order), -1)` })
      .from(collectionSectionImageTable)
      .where(eq(collectionSectionImageTable.sectionId, section.id));

    const [inserted] = await db
      .insert(collectionSectionImageTable)
      .values({
        sectionId:      section.id,
        src:            parsed.data.src,
        groupLabel:     parsed.data.groupLabel ?? null,
        groupSortOrder: parsed.data.groupSortOrder ?? 0,
        sortOrder:      (maxOrder ?? -1) + 1,
      })
      .returning();

    res.status(201).json({
      id:             inserted.id,
      src:            resolveSrc(inserted.src, imageProxySrc(inserted.id))!,
      groupLabel:     inserted.groupLabel ?? null,
      groupSortOrder: inserted.groupSortOrder,
      sortOrder:      inserted.sortOrder,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to add collection image");
    res.status(500).json({ error: "Failed to add image" });
  }
});

/**
 * POST /collections/:id/sections/:type/pdf-upload
 * Admin-only: convert a PDF to page images and replace all images in the section.
 *
 * Body: { objectPath: string }
 *
 * The PDF must already be in object storage (uploaded via the standard
 * /api/storage/uploads/request-url + PUT flow). Each page becomes a PNG
 * image stored in object storage, replacing the existing images for this
 * section. Returns the new image list.
 */
router.post("/collections/:id/sections/:type/pdf-upload", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) { res.status(check.status).json({ error: check.error }); return; }

  const { objectPath } = req.body as { objectPath?: string };
  if (!objectPath || typeof objectPath !== "string") {
    res.status(400).json({ error: "Missing 'objectPath'" });
    return;
  }

  const id   = String(req.params.id);
  const type = String(req.params.type);

  const workDir  = join(tmpdir(), `bitacora-${randomUUID()}`);
  const pdfPath  = join(workDir, "input.pdf");
  const outPrefix = join(workDir, "page");

  try {
    // 1. Find the target section
    const sections = await db
      .select()
      .from(collectionSectionTable)
      .where(eq(collectionSectionTable.collectionId, id));

    const section = sections.find((s) => s.type === type);
    if (!section) { res.status(404).json({ error: "Section not found" }); return; }

    // 2. Download PDF from object storage
    await mkdir(workDir, { recursive: true });
    const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
    const response   = await objectStorageService.downloadObject(objectFile);

    if (!response.body) {
      res.status(500).json({ error: "Empty PDF response from storage" });
      return;
    }

    const arrayBuffer = await new Response(response.body).arrayBuffer();
    await writeFile(pdfPath, Buffer.from(arrayBuffer));

    // 3. Convert PDF pages to PNG images using pdftoppm
    await execAsync(`pdftoppm -r 200 -png "${pdfPath}" "${outPrefix}"`, { timeout: 120_000 });

    // 4. Collect generated page files (pdftoppm names them page-1.png, page-2.png …)
    const files = (await readdir(workDir))
      .filter((f) => f.startsWith("page-") && f.endsWith(".png"))
      .sort();

    if (files.length === 0) {
      res.status(422).json({ error: "PDF produced no page images" });
      return;
    }

    // 5. Upload each page image to object storage
    const uploadedPaths: string[] = [];
    for (const file of files) {
      const buf = await readFile(join(workDir, file));
      const objPath = await uploadBufferToStorage(buf, "image/png");
      uploadedPaths.push(objPath);
    }

    // 6. Fetch old images and delete their storage objects (best-effort)
    const oldImages = await db
      .select()
      .from(collectionSectionImageTable)
      .where(eq(collectionSectionImageTable.sectionId, section.id));

    for (const img of oldImages) {
      if (img.src.startsWith("/objects/")) {
        try {
          const f = await objectStorageService.getObjectEntityFile(img.src);
          await f.delete({ ignoreNotFound: true });
        } catch (_) { /* best-effort */ }
      }
    }

    // 7. Replace all section images in DB
    await db
      .delete(collectionSectionImageTable)
      .where(eq(collectionSectionImageTable.sectionId, section.id));

    const inserted = await db
      .insert(collectionSectionImageTable)
      .values(
        uploadedPaths.map((src, i) => ({
          sectionId:      section.id,
          src,
          groupLabel:     null,
          groupSortOrder: 0,
          sortOrder:      i,
        })),
      )
      .returning();

    res.status(201).json(
      inserted.map((img: { id: number; src: string; sortOrder: number }) => ({
        id:             img.id,
        src:            resolveSrc(img.src, imageProxySrc(img.id))!,
        groupLabel:     null,
        groupSortOrder: 0,
        sortOrder:      img.sortOrder,
      })),
    );
  } catch (err) {
    if (err instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Uploaded PDF not found in storage" });
      return;
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "PDF produced no page images") {
      res.status(422).json({ error: msg });
      return;
    }
    req.log.error({ err }, "Failed to process collection PDF upload");
    res.status(500).json({ error: "Failed to process PDF upload" });
  } finally {
    rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
});

/**
 * DELETE /collections/images/:imageId
 * Admin-only: remove a section image.
 */
router.delete("/collections/images/:imageId", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) { res.status(check.status).json({ error: check.error }); return; }

  const imageId = parseInt(String(req.params.imageId), 10);
  if (isNaN(imageId)) { res.status(400).json({ error: "Invalid image ID" }); return; }

  try {
    const [img] = await db
      .select()
      .from(collectionSectionImageTable)
      .where(eq(collectionSectionImageTable.id, imageId))
      .limit(1);

    if (!img) { res.status(404).json({ error: "Image not found" }); return; }

    if (img.src.startsWith("/objects/")) {
      try {
        const f = await objectStorageService.getObjectEntityFile(img.src);
        await f.delete();
      } catch (_) { /* ignore */ }
    }

    await db
      .delete(collectionSectionImageTable)
      .where(eq(collectionSectionImageTable.id, imageId));

    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete collection image");
    res.status(500).json({ error: "Failed to delete image" });
  }
});

export default router;
