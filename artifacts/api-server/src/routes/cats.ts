import { Readable } from "stream";
import { Router, type IRouter, type Request, type Response } from "express";
import { db, catGalleryTable } from "@workspace/db";
import { asc, eq, max } from "drizzle-orm";
import { z } from "zod";
import {
  ObjectNotFoundError,
  ObjectStorageService,
} from "../lib/objectStorage";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

// ── Admin guard ────────────────────────────────────────────────────────
//
// Fails CLOSED: write endpoints return 503 until at least one of these
// Replit Secrets is configured:
//
//   ADMIN_USER_ID — the Replit user UUID (from GET /api/auth/user → user.id)
//   ADMIN_EMAIL   — the Replit account email
//
// Without a configured allowlist no one can write — avoids "any logged-in
// user can upload" on a public site.

type AdminResult =
  | { ok: true }
  | { ok: false; status: 401 | 403 | 503; error: string };

function adminCheck(req: Request): AdminResult {
  const adminId = process.env.ADMIN_USER_ID;
  const adminEmail = process.env.ADMIN_EMAIL;

  if (!adminId && !adminEmail) {
    return {
      ok: false,
      status: 503,
      error:
        "Admin not configured. Set ADMIN_USER_ID or ADMIN_EMAIL in Replit Secrets.",
    };
  }

  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const user = (
    req as Request & { user?: { id?: string; email?: string } }
  ).user;
  if (!user) return { ok: false, status: 401, error: "Unauthorized" };

  if (adminId && user.id === adminId) return { ok: true };
  if (adminEmail && user.email === adminEmail) return { ok: true };
  return { ok: false, status: 403, error: "Forbidden" };
}

// ── Schema ─────────────────────────────────────────────────────────────

const addEntrySchema = z.object({
  src: z.string().min(1),
  caption: z.string().min(1),
  captionEn: z.string().optional(),
  date: z.string().optional(),
  dateEn: z.string().optional(),
});

const patchEntrySchema = z.object({
  caption: z.string().min(1).optional(),
  captionEn: z.string().nullable().optional(),
  date: z.string().nullable().optional(),
  dateEn: z.string().nullable().optional(),
});

// ── Helper: transform src for the response ────────────────────────────
//
// Static photos (/cats/…) are served directly from the Vite public folder.
// New uploads stored in object storage (/objects/…) are proxied via the
// public /cats/gallery/photo/:id endpoint so private storage is never
// exposed directly.

function toDisplaySrc(entry: { id: number; src: string }): string {
  if (entry.src.startsWith("/objects/")) {
    return `/api/cats/gallery/photo/${entry.id}`;
  }
  return entry.src;
}

// ── Routes ─────────────────────────────────────────────────────────────

/**
 * GET /cats/gallery
 * Public — returns all entries, transforming object-storage srcs to the
 * public proxy URL.
 */
router.get("/cats/gallery", async (req: Request, res: Response) => {
  try {
    const entries = await db
      .select()
      .from(catGalleryTable)
      .orderBy(asc(catGalleryTable.sortOrder), asc(catGalleryTable.createdAt));

    res.json(
      entries.map((e) => ({ ...e, src: toDisplaySrc(e) })),
    );
  } catch (err) {
    req.log.error({ err }, "Failed to fetch cat gallery");
    res.status(500).json({ error: "Failed to fetch gallery" });
  }
});

/**
 * GET /cats/gallery/photo/:id
 * Public proxy for gallery photos stored in object storage.
 * Validates the entry exists in the DB before serving — prevents arbitrary
 * object path traversal via this endpoint.
 */
router.get(
  "/cats/gallery/photo/:id",
  async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    try {
      const [entry] = await db
        .select()
        .from(catGalleryTable)
        .where(eq(catGalleryTable.id, id))
        .limit(1);

      if (!entry) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      if (!entry.src.startsWith("/objects/")) {
        // Static file — redirect to the public path
        res.redirect(entry.src);
        return;
      }

      const objectFile = await objectStorageService.getObjectEntityFile(
        entry.src,
      );
      const response = await objectStorageService.downloadObject(objectFile);

      res.status(response.status);
      response.headers.forEach((value, key) => res.setHeader(key, value));

      if (response.body) {
        const nodeStream = Readable.fromWeb(
          response.body as ReadableStream<Uint8Array>,
        );
        nodeStream.pipe(res);
      } else {
        res.end();
      }
    } catch (err) {
      if (err instanceof ObjectNotFoundError) {
        res.status(404).json({ error: "Photo not found in storage" });
        return;
      }
      req.log.error({ err }, "Failed to serve gallery photo");
      res.status(500).json({ error: "Failed to serve photo" });
    }
  },
);

/**
 * POST /cats/gallery
 * Admin-only: add a new entry.
 */
router.post("/cats/gallery", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = addEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  try {
    const [maxRow] = await db
      .select({ maxOrder: max(catGalleryTable.sortOrder) })
      .from(catGalleryTable);

    const maxOrder = maxRow?.maxOrder ?? 0;

    const [created] = await db
      .insert(catGalleryTable)
      .values({
        src: parsed.data.src,
        caption: parsed.data.caption,
        captionEn: parsed.data.captionEn ?? null,
        date: parsed.data.date ?? null,
        dateEn: parsed.data.dateEn ?? null,
        sortOrder: maxOrder + 1,
      })
      .returning();

    res.status(201).json({ ...created, src: toDisplaySrc(created!) });
  } catch (err) {
    req.log.error({ err }, "Failed to add cat gallery entry");
    res.status(500).json({ error: "Failed to add entry" });
  }
});

/**
 * DELETE /cats/gallery/:id
 * Admin-only: remove a gallery entry.
 */
router.delete("/cats/gallery/:id", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  try {
    const [deleted] = await db
      .delete(catGalleryTable)
      .where(eq(catGalleryTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Entry not found" });
      return;
    }

    // Clean up the file from object storage if it was an uploaded photo
    if (deleted.src.startsWith("/objects/")) {
      try {
        const objectFile = await objectStorageService.getObjectEntityFile(deleted.src);
        await objectFile.delete();
      } catch (storageErr) {
        // Log but don't fail — the DB row is already gone; a dangling file is
        // preferable to returning an error that confuses the client.
        req.log.warn({ err: storageErr, src: deleted.src }, "Failed to delete photo from object storage after removing cat gallery entry");
      }
    }

    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete cat gallery entry");
    res.status(500).json({ error: "Failed to delete entry" });
  }
});

// ── Reorder schema ─────────────────────────────────────────────────────

const reorderSchema = z.object({
  order: z
    .array(z.object({ id: z.number().int(), sortOrder: z.number().int() }))
    .min(1),
});

/**
 * PATCH /cats/gallery/reorder
 * Admin-only: bulk-update sortOrder for all supplied entries.
 * Body: { order: [{ id: number, sortOrder: number }, …] }
 */
router.patch("/cats/gallery/reorder", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body — expected { order: [{id, sortOrder}] }" });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      for (const { id, sortOrder } of parsed.data.order) {
        await tx
          .update(catGalleryTable)
          .set({ sortOrder })
          .where(eq(catGalleryTable.id, id));
      }
    });
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to reorder cat gallery");
    res.status(500).json({ error: "Failed to reorder" });
  }
});

/**
 * PATCH /cats/gallery/:id
 * Admin-only: update caption and/or date fields of an existing entry.
 */
router.patch("/cats/gallery/:id", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const parsed = patchEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid fields" });
    return;
  }

  if (Object.keys(parsed.data).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  try {
    const updateValues: Record<string, string | null> = {};
    if (parsed.data.caption !== undefined) updateValues.caption = parsed.data.caption;
    if (parsed.data.captionEn !== undefined) updateValues.captionEn = parsed.data.captionEn;
    if (parsed.data.date !== undefined) updateValues.date = parsed.data.date;
    if (parsed.data.dateEn !== undefined) updateValues.dateEn = parsed.data.dateEn;

    const [updated] = await db
      .update(catGalleryTable)
      .set(updateValues)
      .where(eq(catGalleryTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Entry not found" });
      return;
    }

    res.json({ ...updated, src: toDisplaySrc(updated) });
  } catch (err) {
    req.log.error({ err }, "Failed to update cat gallery entry");
    res.status(500).json({ error: "Failed to update entry" });
  }
});

export default router;
