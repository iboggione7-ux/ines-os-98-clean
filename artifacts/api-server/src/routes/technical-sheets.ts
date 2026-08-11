import { Readable } from 'stream';
import { Router, type IRouter, type Request, type Response } from 'express';
import { db, technicalSheetFilesTable } from '@workspace/db';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  ObjectNotFoundError,
  ObjectStorageService,
} from '../lib/objectStorage';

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
        'Admin not configured. Set ADMIN_USER_ID or ADMIN_EMAIL in Replit Secrets.',
    };
  }

  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  const user = (
    req as Request & { user?: { id?: string; email?: string } }
  ).user;
  if (!user) return { ok: false, status: 401, error: 'Unauthorized' };

  if (adminId && user.id === adminId) return { ok: true };
  if (adminEmail && user.email === adminEmail) return { ok: true };
  return { ok: false, status: 403, error: 'Forbidden' };
}

// ── Schemas ────────────────────────────────────────────────────────────

const addFileSchema = z.object({
  folderId: z.string().min(1),
  name: z.string().min(1),
  mimeType: z.string().min(1),
  src: z.string().min(1),
});

// ── Helper: resolve a display/proxy URL for an uploaded file ──────────

function toDisplaySrc(entry: { id: number; src: string }): string {
  if (entry.src.startsWith('/objects/')) {
    return `/api/technical-sheets/files/${entry.id}/download`;
  }
  return entry.src;
}

// ── Routes ─────────────────────────────────────────────────────────────

/**
 * GET /technical-sheets/files
 * Public — returns all uploaded files, optionally filtered by folderId.
 * ?folderId=tango
 */
router.get('/technical-sheets/files', async (req: Request, res: Response) => {
  try {
    const folderId = req.query.folderId as string | undefined;

    const rows = folderId
      ? await db
          .select()
          .from(technicalSheetFilesTable)
          .where(eq(technicalSheetFilesTable.folderId, folderId))
          .orderBy(
            asc(technicalSheetFilesTable.sortOrder),
            asc(technicalSheetFilesTable.createdAt),
          )
      : await db
          .select()
          .from(technicalSheetFilesTable)
          .orderBy(
            asc(technicalSheetFilesTable.sortOrder),
            asc(technicalSheetFilesTable.createdAt),
          );

    res.json(rows.map((f) => ({ ...f, src: toDisplaySrc(f) })));
  } catch (err) {
    req.log.error({ err }, 'Failed to fetch technical sheet files');
    res.status(500).json({ error: 'Failed to fetch files' });
  }
});

/**
 * GET /technical-sheets/files/:id/download
 * Public proxy — streams the private object for a single file entry.
 * Guards against arbitrary path traversal by looking up the entry in DB first.
 */
router.get(
  '/technical-sheets/files/:id/download',
  async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid id' });
      return;
    }

    try {
      const [entry] = await db
        .select()
        .from(technicalSheetFilesTable)
        .where(eq(technicalSheetFilesTable.id, id))
        .limit(1);

      if (!entry) {
        res.status(404).json({ error: 'File not found' });
        return;
      }

      const objectFile = await objectStorageService.getObjectEntityFile(
        entry.src,
      );
      const response = await objectStorageService.downloadObject(objectFile);

      res.status(response.status);
      response.headers.forEach((value, key) => res.setHeader(key, value));

      // Set content-disposition so the browser prompts to save with the
      // original filename rather than the UUID-based object path.
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${encodeURIComponent(entry.name)}"`,
      );
      if (entry.mimeType) {
        res.setHeader('Content-Type', entry.mimeType);
      }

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
        res.status(404).json({ error: 'File not found in storage' });
        return;
      }
      req.log.error({ err }, 'Failed to download technical sheet file');
      res.status(500).json({ error: 'Failed to download file' });
    }
  },
);

/**
 * POST /technical-sheets/files
 * Admin-only: register a newly-uploaded file into a folder.
 * The client should upload the file to object storage first (via
 * POST /storage/uploads/request-url), then call this with the returned
 * objectPath as `src`.
 */
router.post(
  '/technical-sheets/files',
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const parsed = addFileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Missing or invalid fields' });
      return;
    }

    try {
      const [inserted] = await db
        .insert(technicalSheetFilesTable)
        .values({
          folderId: parsed.data.folderId,
          name: parsed.data.name,
          mimeType: parsed.data.mimeType,
          src: parsed.data.src,
        })
        .returning();

      res.status(201).json({ ...inserted, src: toDisplaySrc(inserted) });
    } catch (err) {
      req.log.error({ err }, 'Failed to save technical sheet file');
      res.status(500).json({ error: 'Failed to save file' });
    }
  },
);

/**
 * DELETE /technical-sheets/files/:id
 * Admin-only: remove a file entry (does not delete the object from storage).
 */
router.delete(
  '/technical-sheets/files/:id',
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid id' });
      return;
    }

    try {
      const [deleted] = await db
        .delete(technicalSheetFilesTable)
        .where(eq(technicalSheetFilesTable.id, id))
        .returning();

      if (!deleted) {
        res.status(404).json({ error: 'File not found' });
        return;
      }

      res.json({ ok: true });
    } catch (err) {
      req.log.error({ err }, 'Failed to delete technical sheet file');
      res.status(500).json({ error: 'Failed to delete file' });
    }
  },
);

export default router;
