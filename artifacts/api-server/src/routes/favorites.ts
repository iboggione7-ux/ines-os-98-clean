import { Readable } from 'stream';
import { Router, type IRouter, type Request, type Response } from 'express';
import { db, favoritesBoardTable } from '@workspace/db';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  ObjectNotFoundError,
  ObjectStorageService,
} from '../lib/objectStorage';

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

// ── Valid section keys ─────────────────────────────────────────────────

const VALID_SECTIONS = [
  'garments',
  'collections',
  'details',
  'palettes',
  'designers',
] as const;

type Section = (typeof VALID_SECTIONS)[number];

function isValidSection(s: string): s is Section {
  return (VALID_SECTIONS as readonly string[]).includes(s);
}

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
        'Admin not configured. Set ADMIN_USER_ID or ADMIN_EMAIL in Replit Secrets.',
    };
  }

  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  const user = (req as Request & { user?: { id?: string; email?: string } })
    .user;
  if (!user) return { ok: false, status: 401, error: 'Unauthorized' };

  if (adminId && user.id === adminId) return { ok: true };
  if (adminEmail && user.email === adminEmail) return { ok: true };
  return { ok: false, status: 403, error: 'Forbidden' };
}

// ── Schemas ────────────────────────────────────────────────────────────

const putSlotSchema = z.object({ objectPath: z.string().min(1) });

// ── Helpers ────────────────────────────────────────────────────────────

function slotProxySrc(section: string, slotIndex: number): string {
  return `/api/favorites/board/${section}/${slotIndex}/image`;
}

function rowToSlot(row: typeof favoritesBoardTable.$inferSelect) {
  return {
    section: row.section,
    slotIndex: row.slotIndex,
    src: row.objectPath.startsWith('/objects/')
      ? slotProxySrc(row.section, row.slotIndex)
      : row.objectPath,
    updatedAt: row.updatedAt.toISOString(),
  };
}

// ── Routes ─────────────────────────────────────────────────────────────

/**
 * GET /favorites/board
 * Public — returns all uploaded slot records.
 */
router.get('/favorites/board', async (req: Request, res: Response) => {
  try {
    const rows = await db.select().from(favoritesBoardTable);
    res.json(rows.map(rowToSlot));
  } catch (err) {
    req.log.error({ err }, 'Failed to fetch favorites board');
    res.status(500).json({ error: 'Failed to fetch favorites board' });
  }
});

/**
 * GET /favorites/board/:section/:index/image
 * Public proxy — streams the uploaded image for a single slot.
 */
router.get(
  '/favorites/board/:section/:index/image',
  async (req: Request, res: Response) => {
    const { section, index } = req.params;
    const slotIndex = Number(index);

    if (!isValidSection(section) || !Number.isFinite(slotIndex)) {
      res.status(400).json({ error: 'Invalid section or index' });
      return;
    }

    try {
      const [row] = await db
        .select()
        .from(favoritesBoardTable)
        .where(
          and(
            eq(favoritesBoardTable.section, section),
            eq(favoritesBoardTable.slotIndex, slotIndex),
          ),
        )
        .limit(1);

      if (!row) {
        res.status(404).json({ error: 'Slot not found' });
        return;
      }

      const objectFile = await objectStorageService.getObjectEntityFile(
        row.objectPath,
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
        res.status(404).json({ error: 'Image not found in storage' });
        return;
      }
      req.log.error({ err }, 'Failed to serve favorites slot image');
      res.status(500).json({ error: 'Failed to serve image' });
    }
  },
);

/**
 * PUT /favorites/board/:section/:index
 * Admin-only — save (or replace) the uploaded objectPath for a slot.
 * Body: { objectPath: string }
 */
router.put(
  '/favorites/board/:section/:index',
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const { section, index } = req.params;
    const slotIndex = Number(index);

    if (!isValidSection(section) || !Number.isFinite(slotIndex) || slotIndex < 0 || slotIndex > 3) {
      res.status(400).json({ error: 'Invalid section or index' });
      return;
    }

    const parsed = putSlotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Missing or invalid objectPath' });
      return;
    }

    const { objectPath } = parsed.data;

    try {
      const [row] = await db
        .insert(favoritesBoardTable)
        .values({ section, slotIndex, objectPath, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: [favoritesBoardTable.section, favoritesBoardTable.slotIndex],
          set: { objectPath, updatedAt: new Date() },
        })
        .returning();

      res.json(rowToSlot(row));
    } catch (err) {
      req.log.error({ err }, 'Failed to save favorites slot');
      res.status(500).json({ error: 'Failed to save slot' });
    }
  },
);

/**
 * DELETE /favorites/board/:section/:index
 * Admin-only — remove the photo from a slot (restores placeholder).
 */
router.delete(
  '/favorites/board/:section/:index',
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const { section, index } = req.params;
    const slotIndex = Number(index);

    if (!isValidSection(section) || !Number.isFinite(slotIndex)) {
      res.status(400).json({ error: 'Invalid section or index' });
      return;
    }

    try {
      await db
        .delete(favoritesBoardTable)
        .where(
          and(
            eq(favoritesBoardTable.section, section),
            eq(favoritesBoardTable.slotIndex, slotIndex),
          ),
        );

      res.status(204).end();
    } catch (err) {
      req.log.error({ err }, 'Failed to delete favorites slot');
      res.status(500).json({ error: 'Failed to delete slot' });
    }
  },
);

export default router;
