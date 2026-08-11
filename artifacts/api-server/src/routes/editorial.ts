import { Readable } from "stream";
import { Router, type IRouter, type Request, type Response } from "express";
import { db, behindTheSeamsCaptionsTable, behindTheSeamsCreditsTable, editorialMetaTable, editorialCreditsTable, editorialCaptionsTable, editorialGalleryTable, editorialHiddenPhotoTable, travelCaptionsTable, travelGalleryTable } from "@workspace/db";
import { and, asc, eq, max } from "drizzle-orm";
import { ObjectNotFoundError, ObjectStorageService } from "../lib/objectStorage";
import { z } from "zod";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

// ── Admin guard (same pattern as cats.ts) ─────────────────────────────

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

const patchCaptionSchema = z.object({
  src: z.string().min(1),
  captionEs: z.string().nullable().optional(),
  captionEn: z.string().nullable().optional(),
});

const patchMetaSchema = z.object({
  nameEs: z.string().nullable().optional(),
  nameEn: z.string().nullable().optional(),
  typeEs: z.string().nullable().optional(),
  typeEn: z.string().nullable().optional(),
  year: z.string().nullable().optional(),
  descEs: z.string().nullable().optional(),
  descEn: z.string().nullable().optional(),
});

// ── Routes ─────────────────────────────────────────────────────────────

/**
 * GET /editorial/behind-the-seams/captions
 * Public — returns all caption overrides for the Behind the Seams gallery.
 */
router.get(
  "/editorial/behind-the-seams/captions",
  async (req: Request, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(behindTheSeamsCaptionsTable);
      res.json(rows);
    } catch (err) {
      req.log.error({ err }, "Failed to fetch BTS captions");
      res.status(500).json({ error: "Failed to fetch captions" });
    }
  },
);

/**
 * PATCH /editorial/behind-the-seams/captions
 * Admin-only: upsert caption overrides for a single photo (identified by src).
 */
router.patch(
  "/editorial/behind-the-seams/captions",
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const parsed = patchCaptionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Missing or invalid fields" });
      return;
    }

    const { src, captionEs, captionEn } = parsed.data;

    if (captionEs === undefined && captionEn === undefined) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    try {
      // Upsert: insert new row or update existing one for this src
      const updateValues: Record<string, string | null> = {
        updatedAt: new Date().toISOString(),
      };
      if (captionEs !== undefined) updateValues.captionEs = captionEs;
      if (captionEn !== undefined) updateValues.captionEn = captionEn;

      const [existing] = await db
        .select()
        .from(behindTheSeamsCaptionsTable)
        .where(eq(behindTheSeamsCaptionsTable.src, src))
        .limit(1);

      let result;
      if (existing) {
        const [updated] = await db
          .update(behindTheSeamsCaptionsTable)
          .set(updateValues)
          .where(eq(behindTheSeamsCaptionsTable.src, src))
          .returning();
        result = updated;
      } else {
        const [inserted] = await db
          .insert(behindTheSeamsCaptionsTable)
          .values({
            src,
            captionEs: captionEs ?? null,
            captionEn: captionEn ?? null,
          })
          .returning();
        result = inserted;
      }

      res.json(result);
    } catch (err) {
      req.log.error({ err }, "Failed to update BTS caption");
      res.status(500).json({ error: "Failed to update caption" });
    }
  },
);

// ── Generic editorial caption endpoints ────────────────────────────────
//
// GET  /editorial/:projectId/captions  — public, returns all caption overrides
// PATCH /editorial/:projectId/captions — admin-only, upserts one caption override
//
// For 'behind-the-seams', GET merges legacy behindTheSeamsCaptionsTable rows
// with new editorialCaptionsTable rows (new-table takes priority for the same src).
// This ensures previously saved BTS overrides remain visible even after a first
// new-row edit causes editorialCaptionsTable to have BTS rows.

/**
 * GET /editorial/:projectId/captions
 * Public — returns all caption overrides for any editorial project.
 * Returns [] when no overrides have been saved yet.
 * For 'behind-the-seams', merges legacy + new-table rows (new-table wins on conflict).
 */
router.get(
  "/editorial/:projectId/captions",
  async (req: Request, res: Response) => {
    const { projectId } = req.params;
    try {
      const rows = await db
        .select()
        .from(editorialCaptionsTable)
        .where(eq(editorialCaptionsTable.projectId, projectId));

      // Backward compat for BTS: always merge with legacy table so existing
      // overrides remain visible even when the new table has some BTS rows.
      if (projectId === "behind-the-seams") {
        const btsRows = await db
          .select()
          .from(behindTheSeamsCaptionsTable);

        // Build merged map: legacy first, then new-table overrides (higher priority)
        const merged = new Map<string, { id: number; src: string; captionEs: string | null; captionEn: string | null }>();
        for (const r of btsRows) {
          merged.set(r.src, { id: r.id, src: r.src, captionEs: r.captionEs, captionEn: r.captionEn });
        }
        for (const r of rows) {
          merged.set(r.src, { id: r.id, src: r.src, captionEs: r.captionEs, captionEn: r.captionEn });
        }
        res.json(Array.from(merged.values()));
        return;
      }

      res.json(rows);
    } catch (err) {
      req.log.error({ err }, "Failed to fetch editorial captions");
      res.status(500).json({ error: "Failed to fetch captions" });
    }
  },
);

/**
 * PATCH /editorial/:projectId/captions
 * Admin-only: upsert a caption override for a single photo (identified by src).
 * Pass null for captionEs/captionEn to clear the override for that language.
 */
router.patch(
  "/editorial/:projectId/captions",
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const { projectId } = req.params;

    const parsed = patchCaptionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Missing or invalid fields" });
      return;
    }

    const { src, captionEs, captionEn } = parsed.data;

    if (captionEs === undefined && captionEn === undefined) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    try {
      const updateValues: Record<string, string | null | Date> = {
        updatedAt: new Date(),
      };
      if (captionEs !== undefined) updateValues.captionEs = captionEs;
      if (captionEn !== undefined) updateValues.captionEn = captionEn;

      const [existing] = await db
        .select()
        .from(editorialCaptionsTable)
        .where(
          and(
            eq(editorialCaptionsTable.projectId, projectId),
            eq(editorialCaptionsTable.src, src),
          ),
        )
        .limit(1);

      let result;
      if (existing) {
        const [updated] = await db
          .update(editorialCaptionsTable)
          .set(updateValues)
          .where(
            and(
              eq(editorialCaptionsTable.projectId, projectId),
              eq(editorialCaptionsTable.src, src),
            ),
          )
          .returning();
        result = updated;
      } else {
        const [inserted] = await db
          .insert(editorialCaptionsTable)
          .values({
            projectId,
            src,
            captionEs: captionEs ?? null,
            captionEn: captionEn ?? null,
          })
          .returning();
        result = inserted;
      }

      res.json(result);
    } catch (err) {
      req.log.error({ err }, "Failed to update editorial caption");
      res.status(500).json({ error: "Failed to update caption" });
    }
  },
);

// ── Generic editorial meta endpoints ───────────────────────────────────
//
// GET  /editorial/:projectId/meta  — public, returns overrides (or {})
// PATCH /editorial/:projectId/meta — admin-only, upserts overrides

/**
 * GET /editorial/:projectId/meta
 * Public — returns stored metadata overrides for any editorial project.
 * Returns {} when no overrides have been saved yet.
 */
router.get(
  "/editorial/:projectId/meta",
  async (req: Request, res: Response) => {
    const { projectId } = req.params;
    try {
      const [row] = await db
        .select()
        .from(editorialMetaTable)
        .where(eq(editorialMetaTable.key, projectId))
        .limit(1);

      if (row) {
        res.json(row);
        return;
      }

      res.json({});
    } catch (err) {
      req.log.error({ err }, "Failed to fetch editorial meta");
      res.status(500).json({ error: "Failed to fetch metadata" });
    }
  },
);

/**
 * PATCH /editorial/:projectId/meta
 * Admin-only: upsert metadata overrides for any editorial project.
 * Pass null for any field to clear its override (falls back to JSON default).
 */
router.patch(
  "/editorial/:projectId/meta",
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const { projectId } = req.params;

    const parsed = patchMetaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Missing or invalid fields" });
      return;
    }

    const data = parsed.data;
    if (Object.keys(data).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    try {
      const updateValues: Record<string, string | null | Date> = {
        updatedAt: new Date(),
      };
      for (const [k, v] of Object.entries(data)) {
        if (v !== undefined) updateValues[k] = v;
      }

      const [existing] = await db
        .select()
        .from(editorialMetaTable)
        .where(eq(editorialMetaTable.key, projectId))
        .limit(1);

      let result;
      if (existing) {
        const [updated] = await db
          .update(editorialMetaTable)
          .set(updateValues)
          .where(eq(editorialMetaTable.key, projectId))
          .returning();
        result = updated;
      } else {
        const [inserted] = await db
          .insert(editorialMetaTable)
          .values({
            key: projectId,
            nameEs: data.nameEs ?? null,
            nameEn: data.nameEn ?? null,
            typeEs: data.typeEs ?? null,
            typeEn: data.typeEn ?? null,
            year: data.year ?? null,
            descEs: data.descEs ?? null,
            descEn: data.descEn ?? null,
          })
          .returning();
        result = inserted;
      }

      res.json(result);
    } catch (err) {
      req.log.error({ err }, "Failed to update editorial meta");
      res.status(500).json({ error: "Failed to update metadata" });
    }
  },
);

// ── BTS Credits endpoints ───────────────────────────────────────────────

const BTS_CREDITS_KEY = "behind-the-seams";

const patchCreditsSchema = z.object({
  overrides: z.record(z.string(), z.string().nullable()),
});

/**
 * GET /editorial/behind-the-seams/credits
 * Public — returns the stored credit value overrides for the BTS project.
 * Returns {} (empty object) when no overrides have been saved yet.
 */
router.get(
  "/editorial/behind-the-seams/credits",
  async (req: Request, res: Response) => {
    try {
      const [row] = await db
        .select()
        .from(behindTheSeamsCreditsTable)
        .where(eq(behindTheSeamsCreditsTable.key, BTS_CREDITS_KEY))
        .limit(1);
      if (!row) {
        res.json({});
        return;
      }
      let parsed: Record<string, string | null> = {};
      try {
        parsed = JSON.parse(row.creditsJson);
      } catch {
        // malformed; return empty
      }
      res.json(parsed);
    } catch (err) {
      req.log.error({ err }, "Failed to fetch BTS credits");
      res.status(500).json({ error: "Failed to fetch credits" });
    }
  },
);

/**
 * PATCH /editorial/behind-the-seams/credits
 * Admin-only: upsert credit value overrides for the BTS project.
 * Pass null for a key to clear its override (falls back to JSON default).
 * The incoming overrides are merged with any existing ones.
 */
router.patch(
  "/editorial/behind-the-seams/credits",
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const parsed = patchCreditsSchema.safeParse(req.body);
    if (!parsed.success || Object.keys(parsed.data.overrides).length === 0) {
      res.status(400).json({ error: "Missing or invalid fields" });
      return;
    }

    try {
      const [existing] = await db
        .select()
        .from(behindTheSeamsCreditsTable)
        .where(eq(behindTheSeamsCreditsTable.key, BTS_CREDITS_KEY))
        .limit(1);

      let current: Record<string, string | null> = {};
      if (existing) {
        try {
          current = JSON.parse(existing.creditsJson);
        } catch {
          // start fresh if malformed
        }
      }

      const merged = { ...current, ...parsed.data.overrides };
      const creditsJson = JSON.stringify(merged);

      let result;
      if (existing) {
        const [updated] = await db
          .update(behindTheSeamsCreditsTable)
          .set({ creditsJson, updatedAt: new Date() })
          .where(eq(behindTheSeamsCreditsTable.key, BTS_CREDITS_KEY))
          .returning();
        result = updated;
      } else {
        const [inserted] = await db
          .insert(behindTheSeamsCreditsTable)
          .values({ key: BTS_CREDITS_KEY, creditsJson })
          .returning();
        result = inserted;
      }

      res.json(JSON.parse((result as { creditsJson: string }).creditsJson));
    } catch (err) {
      req.log.error({ err }, "Failed to update BTS credits");
      res.status(500).json({ error: "Failed to update credits" });
    }
  },
);

// ── Generic editorial credits endpoints ────────────────────────────────
//
// GET  /editorial/:projectId/credits  — public, returns overrides (or {})
// PATCH /editorial/:projectId/credits — admin-only, merges overrides
//
// For 'behind-the-seams', the GET falls back to behindTheSeamsCreditsTable
// when no row exists in the new editorialCreditsTable (backward compat).

/**
 * GET /editorial/:projectId/credits
 * Public — returns stored credit value overrides for any editorial project.
 * Returns {} (empty object) when no overrides have been saved yet.
 */
router.get(
  "/editorial/:projectId/credits",
  async (req: Request, res: Response) => {
    const { projectId } = req.params;
    try {
      const [row] = await db
        .select()
        .from(editorialCreditsTable)
        .where(eq(editorialCreditsTable.key, projectId))
        .limit(1);

      if (row) {
        let parsed: Record<string, string | null> = {};
        try { parsed = JSON.parse(row.creditsJson); } catch { /* malformed */ }
        res.json(parsed);
        return;
      }

      // Backward compat: fall back to the legacy BTS-specific table
      if (projectId === "behind-the-seams") {
        const [btsRow] = await db
          .select()
          .from(behindTheSeamsCreditsTable)
          .where(eq(behindTheSeamsCreditsTable.key, projectId))
          .limit(1);
        if (btsRow) {
          let parsed: Record<string, string | null> = {};
          try { parsed = JSON.parse(btsRow.creditsJson); } catch { /* malformed */ }
          res.json(parsed);
          return;
        }
      }

      res.json({});
    } catch (err) {
      req.log.error({ err }, "Failed to fetch editorial credits");
      res.status(500).json({ error: "Failed to fetch credits" });
    }
  },
);

/**
 * PATCH /editorial/:projectId/credits
 * Admin-only: merge credit value overrides for any editorial project.
 * Pass null for a key to clear its override (falls back to JSON default).
 */
router.patch(
  "/editorial/:projectId/credits",
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const { projectId } = req.params;

    const parsed = patchCreditsSchema.safeParse(req.body);
    if (!parsed.success || Object.keys(parsed.data.overrides).length === 0) {
      res.status(400).json({ error: "Missing or invalid fields" });
      return;
    }

    try {
      const [existing] = await db
        .select()
        .from(editorialCreditsTable)
        .where(eq(editorialCreditsTable.key, projectId))
        .limit(1);

      let current: Record<string, string | null> = {};
      if (existing) {
        try { current = JSON.parse(existing.creditsJson); } catch { /* start fresh */ }
      } else if (projectId === "behind-the-seams") {
        // Seed from legacy BTS table so edits aren't lost on first write
        const [btsRow] = await db
          .select()
          .from(behindTheSeamsCreditsTable)
          .where(eq(behindTheSeamsCreditsTable.key, projectId))
          .limit(1);
        if (btsRow) {
          try { current = JSON.parse(btsRow.creditsJson); } catch { /* ignore */ }
        }
      }

      const merged = { ...current, ...parsed.data.overrides };
      const creditsJson = JSON.stringify(merged);

      let result;
      if (existing) {
        const [updated] = await db
          .update(editorialCreditsTable)
          .set({ creditsJson, updatedAt: new Date() })
          .where(eq(editorialCreditsTable.key, projectId))
          .returning();
        result = updated;
      } else {
        const [inserted] = await db
          .insert(editorialCreditsTable)
          .values({ key: projectId, creditsJson })
          .returning();
        result = inserted;
      }

      res.json(JSON.parse((result as { creditsJson: string }).creditsJson));
    } catch (err) {
      req.log.error({ err }, "Failed to update editorial credits");
      res.status(500).json({ error: "Failed to update credits" });
    }
  },
);

// ── Travel caption endpoints ────────────────────────────────────────────

const patchTravelCaptionSchema = z.object({
  photoId: z.number().int().positive(),
  locationEs: z.string().nullable().optional(),
  locationEn: z.string().nullable().optional(),
  dateEs: z.string().nullable().optional(),
  dateEn: z.string().nullable().optional(),
});

/**
 * GET /travel/captions
 * Public — returns all location/date overrides for the Travel gallery.
 */
router.get("/travel/captions", async (req: Request, res: Response) => {
  try {
    const rows = await db.select().from(travelCaptionsTable);
    res.json(rows);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch travel captions");
    res.status(500).json({ error: "Failed to fetch travel captions" });
  }
});

/**
 * PATCH /travel/captions
 * Admin-only: upsert location/date overrides for a single travel photo (by photoId).
 */
router.patch("/travel/captions", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = patchTravelCaptionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid fields" });
    return;
  }

  const { photoId, locationEs, locationEn, dateEs, dateEn } = parsed.data;

  if (
    locationEs === undefined &&
    locationEn === undefined &&
    dateEs === undefined &&
    dateEn === undefined
  ) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  try {
    const updateValues: Record<string, string | null> = {
      updatedAt: new Date().toISOString(),
    };
    if (locationEs !== undefined) updateValues.locationEs = locationEs;
    if (locationEn !== undefined) updateValues.locationEn = locationEn;
    if (dateEs !== undefined) updateValues.dateEs = dateEs;
    if (dateEn !== undefined) updateValues.dateEn = dateEn;

    const [existing] = await db
      .select()
      .from(travelCaptionsTable)
      .where(eq(travelCaptionsTable.photoId, photoId))
      .limit(1);

    let result;
    if (existing) {
      const [updated] = await db
        .update(travelCaptionsTable)
        .set(updateValues)
        .where(eq(travelCaptionsTable.photoId, photoId))
        .returning();
      result = updated;
    } else {
      const [inserted] = await db
        .insert(travelCaptionsTable)
        .values({
          photoId,
          locationEs: locationEs ?? null,
          locationEn: locationEn ?? null,
          dateEs: dateEs ?? null,
          dateEn: dateEn ?? null,
        })
        .returning();
      result = inserted;
    }

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to update travel caption");
    res.status(500).json({ error: "Failed to update travel caption" });
  }
});

// ── Travel Gallery endpoints ────────────────────────────────────────────

const patchTravelGallerySchema = z.object({
  locationEs: z.string().nullable().optional(),
  locationEn: z.string().nullable().optional(),
  dateEs: z.string().nullable().optional(),
  dateEn: z.string().nullable().optional(),
});

const addTravelPhotoSchema = z.object({
  src: z.string().min(1),
  locationEs: z.string().optional(),
  locationEn: z.string().optional(),
  dateEs: z.string().optional(),
  dateEn: z.string().optional(),
});

/** Convert a DB row's src to a proxied public URL. */
function toTravelDisplaySrc(entry: { id: number; src: string }): string {
  if (entry.src.startsWith("/objects/")) {
    return `/api/travel/gallery/photo/${entry.id}`;
  }
  return entry.src;
}

/**
 * GET /travel/gallery
 * Public — returns all admin-uploaded travel photos from the DB.
 */
router.get("/travel/gallery", async (req: Request, res: Response) => {
  try {
    const entries = await db
      .select()
      .from(travelGalleryTable)
      .orderBy(asc(travelGalleryTable.sortOrder), asc(travelGalleryTable.createdAt));
    res.json(entries.map((e) => ({ ...e, src: toTravelDisplaySrc(e) })));
  } catch (err) {
    req.log.error({ err }, "Failed to fetch travel gallery");
    res.status(500).json({ error: "Failed to fetch travel gallery" });
  }
});

/**
 * GET /travel/gallery/photo/:id
 * Public proxy for travel photos stored in object storage.
 */
router.get("/travel/gallery/photo/:id", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  try {
    const [entry] = await db
      .select()
      .from(travelGalleryTable)
      .where(eq(travelGalleryTable.id, id))
      .limit(1);

    if (!entry) {
      res.status(404).json({ error: "Not found" });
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
    req.log.error({ err }, "Failed to serve travel gallery photo");
    res.status(500).json({ error: "Failed to serve photo" });
  }
});

// ── Travel Gallery reorder ─────────────────────────────────────────────

const reorderTravelSchema = z.object({
  order: z
    .array(z.object({ id: z.number().int(), sortOrder: z.number().int() }))
    .min(1),
});

/**
 * PATCH /travel/gallery/reorder
 * Admin-only: bulk-update sortOrder for all supplied entries.
 * Body: { order: [{ id: number, sortOrder: number }, …] }
 */
router.patch("/travel/gallery/reorder", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = reorderTravelSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body — expected { order: [{id, sortOrder}] }" });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      for (const { id, sortOrder } of parsed.data.order) {
        await tx
          .update(travelGalleryTable)
          .set({ sortOrder })
          .where(eq(travelGalleryTable.id, id));
      }
    });
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to reorder travel gallery");
    res.status(500).json({ error: "Failed to reorder" });
  }
});

/**
 * PATCH /travel/gallery/:id
 * Admin-only: update location/date captions for an uploaded travel photo.
 */
router.patch("/travel/gallery/:id", async (req: Request, res: Response) => {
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

  const parsed = patchTravelGallerySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid fields" });
    return;
  }

  const { locationEs, locationEn, dateEs, dateEn } = parsed.data;
  if (
    locationEs === undefined &&
    locationEn === undefined &&
    dateEs === undefined &&
    dateEn === undefined
  ) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  try {
    const updateValues: Record<string, string | null> = {};
    if (locationEs !== undefined) updateValues.locationEs = locationEs;
    if (locationEn !== undefined) updateValues.locationEn = locationEn;
    if (dateEs !== undefined) updateValues.dateEs = dateEs;
    if (dateEn !== undefined) updateValues.dateEn = dateEn;

    const [updated] = await db
      .update(travelGalleryTable)
      .set(updateValues)
      .where(eq(travelGalleryTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Entry not found" });
      return;
    }

    res.json({ ...updated, src: toTravelDisplaySrc(updated) });
  } catch (err) {
    req.log.error({ err }, "Failed to update travel gallery entry");
    res.status(500).json({ error: "Failed to update entry" });
  }
});

/**
 * POST /travel/gallery
 * Admin-only: add a new uploaded travel photo entry.
 */
router.post("/travel/gallery", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = addTravelPhotoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  try {
    const [maxRow] = await db
      .select({ maxOrder: max(travelGalleryTable.sortOrder) })
      .from(travelGalleryTable);
    const maxOrder = maxRow?.maxOrder ?? 0;

    const [created] = await db
      .insert(travelGalleryTable)
      .values({
        src: parsed.data.src,
        locationEs: parsed.data.locationEs ?? null,
        locationEn: parsed.data.locationEn ?? null,
        dateEs: parsed.data.dateEs ?? null,
        dateEn: parsed.data.dateEn ?? null,
        sortOrder: maxOrder + 1,
      })
      .returning();

    res.status(201).json({ ...created, src: toTravelDisplaySrc(created!) });
  } catch (err) {
    req.log.error({ err }, "Failed to add travel gallery entry");
    res.status(500).json({ error: "Failed to add entry" });
  }
});

// ── Editorial Gallery upload endpoints ─────────────────────────────────
//
// GET    /editorial/:projectId/gallery           — public, returns all uploaded photos
// GET    /editorial/:projectId/gallery/photo/:id — public proxy for object storage
// POST   /editorial/:projectId/gallery           — admin-only, add uploaded photo
// DELETE /editorial/:projectId/gallery/:id       — admin-only, remove uploaded photo

const addEditorialPhotoSchema = z.object({
  src: z.string().min(1),
  captionEs: z.string().optional(),
  captionEn: z.string().optional(),
});

/** Convert a DB row's src to a proxied public URL. */
function toEditorialGalleryDisplaySrc(projectId: string, entry: { id: number; src: string }): string {
  if (entry.src.startsWith("/objects/")) {
    return `/api/editorial/${projectId}/gallery/photo/${entry.id}`;
  }
  return entry.src;
}

/**
 * GET /editorial/:projectId/gallery
 * Public — returns all admin-uploaded photos for any editorial project.
 */
router.get("/editorial/:projectId/gallery", async (req: Request, res: Response) => {
  const { projectId } = req.params;
  try {
    const entries = await db
      .select()
      .from(editorialGalleryTable)
      .where(eq(editorialGalleryTable.projectId, projectId))
      .orderBy(asc(editorialGalleryTable.sortOrder), asc(editorialGalleryTable.createdAt));
    res.json(entries.map((e) => ({ ...e, src: toEditorialGalleryDisplaySrc(projectId, e) })));
  } catch (err) {
    req.log.error({ err }, "Failed to fetch editorial gallery");
    res.status(500).json({ error: "Failed to fetch editorial gallery" });
  }
});

/**
 * GET /editorial/:projectId/gallery/photo/:id
 * Public proxy for editorial photos stored in object storage.
 */
router.get("/editorial/:projectId/gallery/photo/:id", async (req: Request, res: Response) => {
  const { projectId } = req.params;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  try {
    const [entry] = await db
      .select()
      .from(editorialGalleryTable)
      .where(
        and(
          eq(editorialGalleryTable.id, id),
          eq(editorialGalleryTable.projectId, projectId),
        ),
      )
      .limit(1);

    if (!entry) {
      res.status(404).json({ error: "Not found" });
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
    req.log.error({ err }, "Failed to serve editorial gallery photo");
    res.status(500).json({ error: "Failed to serve photo" });
  }
});

/**
 * POST /editorial/:projectId/gallery
 * Admin-only: add a new uploaded photo to an editorial project's gallery.
 * Body: { src: string, captionEs?: string, captionEn?: string }
 */
router.post("/editorial/:projectId/gallery", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const { projectId } = req.params;

  const parsed = addEditorialPhotoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  try {
    const [maxRow] = await db
      .select({ maxOrder: max(editorialGalleryTable.sortOrder) })
      .from(editorialGalleryTable)
      .where(eq(editorialGalleryTable.projectId, projectId));
    const maxOrder = maxRow?.maxOrder ?? 0;

    const [created] = await db
      .insert(editorialGalleryTable)
      .values({
        projectId,
        src: parsed.data.src,
        captionEs: parsed.data.captionEs ?? null,
        captionEn: parsed.data.captionEn ?? null,
        sortOrder: maxOrder + 1,
      })
      .returning();

    res.status(201).json({ ...created, src: toEditorialGalleryDisplaySrc(projectId, created!) });
  } catch (err) {
    req.log.error({ err }, "Failed to add editorial gallery photo");
    res.status(500).json({ error: "Failed to add photo" });
  }
});

/**
 * DELETE /editorial/:projectId/gallery/:id
 * Admin-only: remove an uploaded editorial photo and its object-storage file.
 */
router.delete("/editorial/:projectId/gallery/:id", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const { projectId } = req.params;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  try {
    const [deleted] = await db
      .delete(editorialGalleryTable)
      .where(
        and(
          eq(editorialGalleryTable.id, id),
          eq(editorialGalleryTable.projectId, projectId),
        ),
      )
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Entry not found" });
      return;
    }

    if (deleted.src.startsWith("/objects/")) {
      try {
        const objectFile = await objectStorageService.getObjectEntityFile(deleted.src);
        await objectFile.delete();
      } catch (storageErr) {
        req.log.warn({ err: storageErr, src: deleted.src }, "Failed to delete editorial photo from object storage");
      }
    }

    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete editorial gallery photo");
    res.status(500).json({ error: "Failed to delete photo" });
  }
});

// ── Hidden photos (JSON-backed galleries) ──────────────────────────────────
// GET    /editorial/:projectId/gallery/hidden       — public, returns hidden src list
// POST   /editorial/:projectId/gallery/hide         — admin-only, hide a JSON photo
// DELETE /editorial/:projectId/gallery/hide/:src    — admin-only, unhide (restore)

/**
 * GET /editorial/:projectId/gallery/hidden
 * Public — returns the list of JSON-photo srcs that are hidden for this project.
 */
router.get("/editorial/:projectId/gallery/hidden", async (req: Request, res: Response) => {
  const { projectId } = req.params;
  try {
    const rows = await db
      .select({ src: editorialHiddenPhotoTable.src })
      .from(editorialHiddenPhotoTable)
      .where(eq(editorialHiddenPhotoTable.projectId, projectId));
    res.json(rows.map(r => r.src));
  } catch (err) {
    req.log.error({ err }, "Failed to fetch hidden editorial photos");
    res.status(500).json({ error: "Failed to fetch hidden photos" });
  }
});

const hideEditorialPhotoSchema = z.object({
  src: z.string().min(1),
});

/**
 * POST /editorial/:projectId/gallery/hide
 * Admin-only: hide a JSON-backed photo from the gallery.
 * Body: { src: string }
 */
router.post("/editorial/:projectId/gallery/hide", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const { projectId } = req.params;
  const parsed = hideEditorialPhotoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  try {
    await db
      .insert(editorialHiddenPhotoTable)
      .values({ projectId, src: parsed.data.src })
      .onConflictDoNothing();
    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to hide editorial photo");
    res.status(500).json({ error: "Failed to hide photo" });
  }
});

/**
 * DELETE /editorial/:projectId/gallery/hide
 * Admin-only: unhide (restore) a JSON-backed photo.
 * Body: { src: string }
 */
router.delete("/editorial/:projectId/gallery/hide", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const { projectId } = req.params;
  const parsed = hideEditorialPhotoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  try {
    await db
      .delete(editorialHiddenPhotoTable)
      .where(
        and(
          eq(editorialHiddenPhotoTable.projectId, projectId),
          eq(editorialHiddenPhotoTable.src, parsed.data.src),
        ),
      );
    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to unhide editorial photo");
    res.status(500).json({ error: "Failed to unhide photo" });
  }
});

/**
 * DELETE /travel/gallery/:id
 * Admin-only: remove an uploaded travel gallery entry and its object-storage file.
 * Static (hardcoded) photos cannot be deleted — they return 403.
 */
router.delete("/travel/gallery/:id", async (req: Request, res: Response) => {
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
    // Fetch first so we can check isStatic before deleting.
    const [entry] = await db
      .select()
      .from(travelGalleryTable)
      .where(eq(travelGalleryTable.id, id))
      .limit(1);

    if (!entry) {
      res.status(404).json({ error: "Entry not found" });
      return;
    }

    if (entry.isStatic) {
      res.status(403).json({ error: "Static photos cannot be deleted" });
      return;
    }

    const [deleted] = await db
      .delete(travelGalleryTable)
      .where(eq(travelGalleryTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Entry not found" });
      return;
    }

    if (deleted.src.startsWith("/objects/")) {
      try {
        const objectFile = await objectStorageService.getObjectEntityFile(deleted.src);
        await objectFile.delete();
      } catch (storageErr) {
        req.log.warn({ err: storageErr, src: deleted.src }, "Failed to delete travel photo from object storage");
      }
    }

    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete travel gallery entry");
    res.status(500).json({ error: "Failed to delete entry" });
  }
});

export default router;
