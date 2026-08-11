import { Readable } from "stream";
import { Router, type IRouter, type Request, type Response } from "express";
import { db, sketchbookPageTable } from "@workspace/db";
import { asc, eq, max } from "drizzle-orm";
import { z } from "zod";
import {
  ObjectNotFoundError,
  ObjectStorageService,
} from "../lib/objectStorage";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

// ── Admin guard ────────────────────────────────────────────────────────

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

// ── Schemas ────────────────────────────────────────────────────────────

const addPageSchema = z.object({
  src: z.string().min(1),
  chapter: z.string().optional(),
  captionEs: z.string().optional(),
  captionEn: z.string().optional(),
  annotationEs: z.string().optional(),
  annotationEn: z.string().optional(),
});

const patchPageSchema = z.object({
  chapter: z.string().nullable().optional(),
  captionEs: z.string().nullable().optional(),
  captionEn: z.string().nullable().optional(),
  annotationEs: z.string().nullable().optional(),
  annotationEn: z.string().nullable().optional(),
});

const reorderSchema = z.object({
  order: z
    .array(z.object({ id: z.number().int(), sortOrder: z.number().int() }))
    .min(1),
});

// ── Helper: transform src for response ────────────────────────────────

function toDisplaySrc(entry: { id: number; src: string }): string {
  if (entry.src.startsWith("/objects/")) {
    return `/api/sketchbook/pages/photo/${entry.id}`;
  }
  return entry.src;
}

// ── Routes ─────────────────────────────────────────────────────────────

/**
 * GET /sketchbook/pages
 * Public — returns all pages ordered by sortOrder then createdAt.
 */
router.get("/sketchbook/pages", async (req: Request, res: Response) => {
  try {
    const pages = await db
      .select()
      .from(sketchbookPageTable)
      .orderBy(asc(sketchbookPageTable.sortOrder), asc(sketchbookPageTable.createdAt));

    res.json(pages.map((p) => ({ ...p, src: toDisplaySrc(p) })));
  } catch (err) {
    req.log.error({ err }, "Failed to fetch sketchbook pages");
    res.status(500).json({ error: "Failed to fetch pages" });
  }
});

/**
 * GET /sketchbook/pages/photo/:id
 * Public proxy for pages stored in object storage.
 */
router.get(
  "/sketchbook/pages/photo/:id",
  async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    try {
      const [page] = await db
        .select()
        .from(sketchbookPageTable)
        .where(eq(sketchbookPageTable.id, id))
        .limit(1);

      if (!page) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      if (!page.src.startsWith("/objects/")) {
        res.redirect(page.src);
        return;
      }

      const objectFile = await objectStorageService.getObjectEntityFile(
        page.src,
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
      req.log.error({ err }, "Failed to serve sketchbook page photo");
      res.status(500).json({ error: "Failed to serve photo" });
    }
  },
);

/**
 * POST /sketchbook/pages
 * Admin-only: add a new page.
 */
router.post("/sketchbook/pages", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = addPageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  try {
    const [maxRow] = await db
      .select({ maxOrder: max(sketchbookPageTable.sortOrder) })
      .from(sketchbookPageTable);

    const maxOrder = maxRow?.maxOrder ?? 0;

    const [created] = await db
      .insert(sketchbookPageTable)
      .values({
        src: parsed.data.src,
        chapter: parsed.data.chapter ?? null,
        captionEs: parsed.data.captionEs ?? null,
        captionEn: parsed.data.captionEn ?? null,
        annotationEs: parsed.data.annotationEs ?? null,
        annotationEn: parsed.data.annotationEn ?? null,
        sortOrder: maxOrder + 1,
      })
      .returning();

    res.status(201).json({ ...created!, src: toDisplaySrc(created!) });
  } catch (err) {
    req.log.error({ err }, "Failed to add sketchbook page");
    res.status(500).json({ error: "Failed to add page" });
  }
});

/**
 * DELETE /sketchbook/pages/:id
 * Admin-only: remove a page.
 */
router.delete("/sketchbook/pages/:id", async (req: Request, res: Response) => {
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
      .delete(sketchbookPageTable)
      .where(eq(sketchbookPageTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Page not found" });
      return;
    }

    if (deleted.src.startsWith("/objects/")) {
      try {
        const objectFile = await objectStorageService.getObjectEntityFile(deleted.src);
        await objectFile.delete();
      } catch (storageErr) {
        req.log.warn({ err: storageErr, src: deleted.src }, "Failed to delete photo from object storage after removing sketchbook page");
      }
    }

    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete sketchbook page");
    res.status(500).json({ error: "Failed to delete page" });
  }
});

/**
 * PATCH /sketchbook/pages/reorder
 * Admin-only: bulk-update sortOrder.
 */
router.patch("/sketchbook/pages/reorder", async (req: Request, res: Response) => {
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
          .update(sketchbookPageTable)
          .set({ sortOrder })
          .where(eq(sketchbookPageTable.id, id));
      }
    });
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to reorder sketchbook pages");
    res.status(500).json({ error: "Failed to reorder" });
  }
});

/**
 * PATCH /sketchbook/pages/:id
 * Admin-only: update metadata of an existing page.
 */
router.patch("/sketchbook/pages/:id", async (req: Request, res: Response) => {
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

  const parsed = patchPageSchema.safeParse(req.body);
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
    if (parsed.data.chapter !== undefined) updateValues.chapter = parsed.data.chapter;
    if (parsed.data.captionEs !== undefined) updateValues.captionEs = parsed.data.captionEs;
    if (parsed.data.captionEn !== undefined) updateValues.captionEn = parsed.data.captionEn;
    if (parsed.data.annotationEs !== undefined) updateValues.annotationEs = parsed.data.annotationEs;
    if (parsed.data.annotationEn !== undefined) updateValues.annotationEn = parsed.data.annotationEn;

    const [updated] = await db
      .update(sketchbookPageTable)
      .set(updateValues)
      .where(eq(sketchbookPageTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Page not found" });
      return;
    }

    res.json({ ...updated, src: toDisplaySrc(updated) });
  } catch (err) {
    req.log.error({ err }, "Failed to update sketchbook page");
    res.status(500).json({ error: "Failed to update page" });
  }
});

export default router;
