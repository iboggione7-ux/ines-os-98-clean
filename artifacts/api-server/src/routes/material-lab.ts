import { Readable } from "stream";
import { Router, type IRouter, type Request, type Response } from "express";
import { db, materialLabCardTable, materialLabGalleryTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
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
      error: "Admin not configured. Set ADMIN_USER_ID or ADMIN_EMAIL in Replit Secrets.",
    };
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

// ── Valid card keys ────────────────────────────────────────────────────

const VALID_CARD_KEYS = [
  "kombucha",
  "agar-agar",
  "biohilos",
  "biogemas",
  "natural-pigments",
  "pla",
] as const;

type CardKey = (typeof VALID_CARD_KEYS)[number];

function isValidCardKey(k: string): k is CardKey {
  return (VALID_CARD_KEYS as readonly string[]).includes(k);
}

// ── Helpers ─────────────────────────────────────────────────────────────

function cardProxySrc(cardKey: string): string {
  return `/api/material-lab/cards/${cardKey}/photo`;
}

function galleryProxySrc(id: number): string {
  return `/api/material-lab/gallery/${id}/photo`;
}

function rowToCard(row: typeof materialLabCardTable.$inferSelect) {
  return {
    cardKey: row.cardKey,
    src: row.src?.startsWith("/objects/") ? cardProxySrc(row.cardKey) : row.src,
    updatedAt: row.updatedAt?.toISOString() ?? null,
  };
}

function rowToGallery(row: typeof materialLabGalleryTable.$inferSelect) {
  return {
    id: row.id,
    src: row.src.startsWith("/objects/") ? galleryProxySrc(row.id) : row.src,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt?.toISOString() ?? null,
  };
}

// ── Schemas ──────────────────────────────────────────────────────────────

const putCardSchema = z.object({ src: z.string().min(1) });

const addGallerySchema = z.object({ src: z.string().min(1) });

const reorderGallerySchema = z.object({
  order: z
    .array(z.object({ id: z.number(), sortOrder: z.number() }))
    .min(1),
});

// ════════════════════════════════════════════════════════════════════════
// CARD ROUTES
// ════════════════════════════════════════════════════════════════════════

/**
 * GET /material-lab/cards
 * Public — returns one object per valid card key that has an uploaded photo.
 */
router.get("/material-lab/cards", async (req: Request, res: Response) => {
  try {
    const rows = await db.select().from(materialLabCardTable);
    res.json(rows.map(rowToCard));
  } catch (err) {
    req.log.error({ err }, "Failed to fetch material lab cards");
    res.status(500).json({ error: "Failed to fetch cards" });
  }
});

/**
 * GET /material-lab/cards/:key/photo
 * Public proxy for a card photo stored in object storage.
 */
router.get("/material-lab/cards/:key/photo", async (req: Request, res: Response) => {
  const cardKey = req.params.key;
  if (!isValidCardKey(cardKey)) {
    res.status(400).json({ error: "Invalid card key" });
    return;
  }

  try {
    const [entry] = await db
      .select()
      .from(materialLabCardTable)
      .where(eq(materialLabCardTable.cardKey, cardKey))
      .limit(1);

    if (!entry?.src) {
      res.status(404).json({ error: "No photo for this card" });
      return;
    }

    if (!entry.src.startsWith("/objects/")) {
      res.redirect(entry.src);
      return;
    }

    const objectFile = await objectStorageService.getObjectEntityFile(entry.src);
    const response = await objectStorageService.downloadObject(objectFile);

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));

    if (response.body) {
      const nodeStream = Readable.fromWeb(response.body as ReadableStream<Uint8Array>);
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    if (err instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Photo not found in storage" });
      return;
    }
    req.log.error({ err }, "Failed to serve material lab card photo");
    res.status(500).json({ error: "Failed to serve photo" });
  }
});

/**
 * PUT /material-lab/cards/:key
 * Admin-only: upload or replace the photo for a named card.
 * Body: { src: string } — object path from /storage/uploads/request-url.
 */
router.put("/material-lab/cards/:key", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const cardKey = req.params.key;
  if (!isValidCardKey(cardKey)) {
    res.status(400).json({ error: "Invalid card key" });
    return;
  }

  const parsed = putCardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid 'src' field" });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(materialLabCardTable)
      .where(eq(materialLabCardTable.cardKey, cardKey))
      .limit(1);

    const oldSrc = existing?.src ?? null;

    await db
      .insert(materialLabCardTable)
      .values({ cardKey, src: parsed.data.src, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: materialLabCardTable.cardKey,
        set: { src: parsed.data.src, updatedAt: new Date() },
      });

    if (oldSrc && oldSrc.startsWith("/objects/") && oldSrc !== parsed.data.src) {
      try {
        const objectFile = await objectStorageService.getObjectEntityFile(oldSrc);
        await objectFile.delete();
      } catch (storageErr) {
        req.log.warn({ err: storageErr, src: oldSrc }, "Failed to delete old card photo");
      }
    }

    const [updated] = await db
      .select()
      .from(materialLabCardTable)
      .where(eq(materialLabCardTable.cardKey, cardKey))
      .limit(1);

    res.json(rowToCard(updated));
  } catch (err) {
    req.log.error({ err }, "Failed to set material lab card photo");
    res.status(500).json({ error: "Failed to update card" });
  }
});

/**
 * DELETE /material-lab/cards/:key/photo
 * Admin-only: remove the photo for a card (reverts to static placeholder).
 */
router.delete("/material-lab/cards/:key/photo", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const cardKey = req.params.key;
  if (!isValidCardKey(cardKey)) {
    res.status(400).json({ error: "Invalid card key" });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(materialLabCardTable)
      .where(eq(materialLabCardTable.cardKey, cardKey))
      .limit(1);

    if (!existing?.src) {
      res.status(204).end();
      return;
    }

    if (existing.src.startsWith("/objects/")) {
      try {
        const objectFile = await objectStorageService.getObjectEntityFile(existing.src);
        await objectFile.delete();
      } catch (storageErr) {
        req.log.warn({ err: storageErr, src: existing.src }, "Failed to delete card photo from storage");
      }
    }

    await db
      .update(materialLabCardTable)
      .set({ src: null, updatedAt: new Date() })
      .where(eq(materialLabCardTable.cardKey, cardKey));

    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete material lab card photo");
    res.status(500).json({ error: "Failed to delete photo" });
  }
});

// ════════════════════════════════════════════════════════════════════════
// GALLERY ROUTES
// ════════════════════════════════════════════════════════════════════════

/**
 * GET /material-lab/gallery
 * Public — returns gallery photos ordered by sort_order ascending.
 */
router.get("/material-lab/gallery", async (req: Request, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(materialLabGalleryTable)
      .orderBy(asc(materialLabGalleryTable.sortOrder));
    res.json(rows.map(rowToGallery));
  } catch (err) {
    req.log.error({ err }, "Failed to fetch material lab gallery");
    res.status(500).json({ error: "Failed to fetch gallery" });
  }
});

/**
 * GET /material-lab/gallery/:id/photo
 * Public proxy for a gallery photo stored in object storage.
 */
router.get("/material-lab/gallery/:id/photo", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id < 1) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  try {
    const [entry] = await db
      .select()
      .from(materialLabGalleryTable)
      .where(eq(materialLabGalleryTable.id, id))
      .limit(1);

    if (!entry) {
      res.status(404).json({ error: "Gallery entry not found" });
      return;
    }

    if (!entry.src.startsWith("/objects/")) {
      res.redirect(entry.src);
      return;
    }

    const objectFile = await objectStorageService.getObjectEntityFile(entry.src);
    const response = await objectStorageService.downloadObject(objectFile);

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));

    if (response.body) {
      const nodeStream = Readable.fromWeb(response.body as ReadableStream<Uint8Array>);
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    if (err instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Photo not found in storage" });
      return;
    }
    req.log.error({ err }, "Failed to serve material lab gallery photo");
    res.status(500).json({ error: "Failed to serve photo" });
  }
});

/**
 * POST /material-lab/gallery
 * Admin-only: add a photo to the gallery.
 * Body: { src: string } — object path from /storage/uploads/request-url.
 */
router.post("/material-lab/gallery", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = addGallerySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid 'src' field" });
    return;
  }

  try {
    // Place at end of current order
    const existing = await db.select().from(materialLabGalleryTable);
    const maxOrder = existing.reduce((m, r) => Math.max(m, r.sortOrder), -1);

    const [inserted] = await db
      .insert(materialLabGalleryTable)
      .values({ src: parsed.data.src, sortOrder: maxOrder + 1 })
      .returning();

    res.status(201).json(rowToGallery(inserted));
  } catch (err) {
    req.log.error({ err }, "Failed to add material lab gallery photo");
    res.status(500).json({ error: "Failed to add photo" });
  }
});

/**
 * DELETE /material-lab/gallery/:id
 * Admin-only: remove a gallery photo and delete it from object storage.
 */
router.delete("/material-lab/gallery/:id", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id < 1) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(materialLabGalleryTable)
      .where(eq(materialLabGalleryTable.id, id))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "Gallery entry not found" });
      return;
    }

    if (existing.src.startsWith("/objects/")) {
      try {
        const objectFile = await objectStorageService.getObjectEntityFile(existing.src);
        await objectFile.delete();
      } catch (storageErr) {
        req.log.warn({ err: storageErr, src: existing.src }, "Failed to delete gallery photo from storage");
      }
    }

    await db.delete(materialLabGalleryTable).where(eq(materialLabGalleryTable.id, id));
    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete material lab gallery photo");
    res.status(500).json({ error: "Failed to delete photo" });
  }
});

/**
 * PATCH /material-lab/gallery/reorder
 * Admin-only: bulk-update sort_order for gallery photos.
 * Body: { order: [{ id, sortOrder }] }
 */
router.patch("/material-lab/gallery/reorder", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = reorderGallerySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      for (const { id, sortOrder } of parsed.data.order) {
        await tx
          .update(materialLabGalleryTable)
          .set({ sortOrder })
          .where(eq(materialLabGalleryTable.id, id));
      }
    });
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to reorder material lab gallery");
    res.status(500).json({ error: "Failed to reorder gallery" });
  }
});

export default router;
