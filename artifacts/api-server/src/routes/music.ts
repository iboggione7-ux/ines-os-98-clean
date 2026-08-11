import { Readable } from "stream";
import { Router, type IRouter, type Request, type Response } from "express";
import { db, musicTracksTable } from "@workspace/db";
import { asc, eq, max } from "drizzle-orm";
import { z } from "zod";
import {
  ObjectNotFoundError,
  ObjectStorageService,
} from "../lib/objectStorage";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

// ── Admin guard (mirrors cats.ts) ──────────────────────────────────────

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

// ── Helper: transform art for the response ────────────────────────────
// Object-storage paths (/objects/…) are proxied via /music/tracks/art/:id

function toDisplayArt(track: { id: number; art: string }): string {
  if (track.art.startsWith("/objects/")) {
    return `/api/music/tracks/art/${track.id}`;
  }
  return track.art;
}

// ── Schemas ────────────────────────────────────────────────────────────

const addTrackSchema = z.object({
  playlistKey: z.string().min(1),
  title: z.string().min(1),
  artist: z.string().min(1),
  art: z.string().default(""),
  previewUrl: z.string().url().optional().or(z.literal("")),
});

const patchTrackSchema = z.object({
  art: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  artist: z.string().min(1).optional(),
  previewUrl: z.string().url().optional().or(z.literal("")),
});

const reorderSchema = z.object({
  order: z
    .array(z.object({ id: z.number().int(), sortOrder: z.number().int() }))
    .min(1),
});

// ── Routes ─────────────────────────────────────────────────────────────

/**
 * GET /music/tracks
 * Public — returns all tracks ordered by playlist_key + sort_order.
 */
router.get("/music/tracks", async (req: Request, res: Response) => {
  try {
    const tracks = await db
      .select()
      .from(musicTracksTable)
      .orderBy(asc(musicTracksTable.playlistKey), asc(musicTracksTable.sortOrder));

    res.json(tracks.map((t) => ({ ...t, art: toDisplayArt(t) })));
  } catch (err) {
    req.log.error({ err }, "Failed to fetch music tracks");
    res.status(500).json({ error: "Failed to fetch tracks" });
  }
});

/**
 * GET /music/tracks/art/:id
 * Public proxy for track artwork stored in object storage.
 * Validates the entry exists in the DB before serving.
 */
router.get("/music/tracks/art/:id", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  try {
    const [track] = await db
      .select()
      .from(musicTracksTable)
      .where(eq(musicTracksTable.id, id))
      .limit(1);

    if (!track) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    if (!track.art.startsWith("/objects/")) {
      // External URL — redirect
      res.redirect(track.art);
      return;
    }

    const objectFile = await objectStorageService.getObjectEntityFile(track.art);
    const response = await objectStorageService.downloadObject(objectFile);

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));

    if (response.body) {
      const nodeStream = Readable.fromWeb(
        response.body as ReadableStream<Uint8Array>
      );
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    if (err instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Artwork not found in storage" });
      return;
    }
    req.log.error({ err }, "Failed to serve track artwork");
    res.status(500).json({ error: "Failed to serve artwork" });
  }
});

/**
 * POST /music/tracks
 * Admin-only: add a new track to a playlist.
 * Body: { playlistKey, title, artist, art? }
 */
router.post("/music/tracks", async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = addTrackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  try {
    // Find the current max sortOrder for this playlist
    const [maxRow] = await db
      .select({ maxOrder: max(musicTracksTable.sortOrder) })
      .from(musicTracksTable)
      .where(eq(musicTracksTable.playlistKey, parsed.data.playlistKey));

    const maxOrder = maxRow?.maxOrder ?? 0;

    const art = objectStorageService.normalizeObjectEntityPath(parsed.data.art);

    const [created] = await db
      .insert(musicTracksTable)
      .values({
        playlistKey: parsed.data.playlistKey,
        title: parsed.data.title,
        artist: parsed.data.artist,
        art,
        previewUrl: parsed.data.previewUrl || null,
        sortOrder: maxOrder + 1,
      })
      .returning();

    res.status(201).json({ ...created!, art: toDisplayArt(created!) });
  } catch (err) {
    req.log.error({ err }, "Failed to add music track");
    res.status(500).json({ error: "Failed to add track" });
  }
});

/**
 * DELETE /music/tracks/:id
 * Admin-only: remove a track.
 */
router.delete("/music/tracks/:id", async (req: Request, res: Response) => {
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
      .delete(musicTracksTable)
      .where(eq(musicTracksTable.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Track not found" });
      return;
    }

    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete music track");
    res.status(500).json({ error: "Failed to delete track" });
  }
});

/**
 * PATCH /music/tracks/reorder
 * Admin-only: bulk-update sortOrder for tracks within a playlist.
 * Body: { order: [{ id: number, sortOrder: number }, …] }
 * NOTE: must be registered BEFORE PATCH /music/tracks/:id so the literal
 * "reorder" segment is not captured by the :id param.
 */
router.patch("/music/tracks/reorder", async (req: Request, res: Response) => {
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
          .update(musicTracksTable)
          .set({ sortOrder })
          .where(eq(musicTracksTable.id, id));
      }
    });
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to reorder music tracks");
    res.status(500).json({ error: "Failed to reorder" });
  }
});

/**
 * PATCH /music/tracks/:id
 * Admin-only: update the artwork URL / object-storage path, title, or artist.
 * Body: { art?, title?, artist? }
 */
router.patch("/music/tracks/:id", async (req: Request, res: Response) => {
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

  const parsed = patchTrackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  if (Object.keys(parsed.data).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  try {
    const updateValues: Record<string, string | null> = {};
    if (parsed.data.art !== undefined) {
      updateValues.art = objectStorageService.normalizeObjectEntityPath(parsed.data.art);
    }
    if (parsed.data.title !== undefined) updateValues.title = parsed.data.title;
    if (parsed.data.artist !== undefined) updateValues.artist = parsed.data.artist;
    if (parsed.data.previewUrl !== undefined) {
      updateValues.previewUrl = parsed.data.previewUrl || null;
    }

    const [updated] = await db
      .update(musicTracksTable)
      .set(updateValues)
      .where(eq(musicTracksTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Track not found" });
      return;
    }

    res.json({ ...updated, art: toDisplayArt(updated) });
  } catch (err) {
    req.log.error({ err }, "Failed to update track");
    res.status(500).json({ error: "Failed to update track" });
  }
});

export default router;
