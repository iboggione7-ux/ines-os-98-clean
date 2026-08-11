import { Readable } from 'stream';
import { exec } from 'child_process';
import { promisify } from 'util';
import { readFile, writeFile, rm, readdir } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { Router, type IRouter, type Request, type Response } from 'express';
import { db, cvPageTable } from '@workspace/db';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  ObjectNotFoundError,
  ObjectStorageService,
  objectStorageClient,
} from '../lib/objectStorage';

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();
const execAsync = promisify(exec);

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

  const user = (
    req as Request & { user?: { id?: string; email?: string } }
  ).user;
  if (!user) return { ok: false, status: 401, error: 'Unauthorized' };

  if (adminId && user.id === adminId) return { ok: true };
  if (adminEmail && user.email === adminEmail) return { ok: true };
  return { ok: false, status: 403, error: 'Forbidden' };
}

// ── Schemas ────────────────────────────────────────────────────────────

const uploadSchema = z.object({
  objectPath: z.string().min(1),
  lang: z.enum(['es', 'en']),
});

const commitSchema = z.object({
  lang: z.enum(['es', 'en']),
  objectPaths: z.array(z.string().min(1)).min(1),
});

const discardSchema = z.object({
  objectPaths: z.array(z.string().min(1)).min(1),
});

// ── Helpers ─────────────────────────────────────────────────────────────

function toDisplaySrc(entry: { id: number; src: string }): string {
  if (entry.src.startsWith('/objects/')) {
    return `/api/cv/pages/${entry.id}/image`;
  }
  return entry.src;
}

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

  // Parse bucket name and prefix from PRIVATE_OBJECT_DIR
  // Format: /bucketName/prefix or /bucketName
  const dirParts = privateObjectDir.replace(/^\//, '').split('/');
  const bucketName = dirParts[0];
  const prefix = dirParts.slice(1).join('/');
  const objectName = prefix ? `${prefix}/uploads/${objectId}` : `uploads/${objectId}`;

  const bucket = objectStorageClient.bucket(bucketName);
  const file = bucket.file(objectName);

  await file.save(buffer, {
    contentType,
    resumable: false,
  });

  return `/objects/uploads/${objectId}`;
}

// ── Routes ─────────────────────────────────────────────────────────────

/**
 * GET /cv/pages
 * Public — returns all CV page records ordered by lang, pageIndex.
 */
router.get('/cv/pages', async (req: Request, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(cvPageTable)
      .orderBy(asc(cvPageTable.lang), asc(cvPageTable.pageIndex));

    res.json(
      rows.map((r) => ({
        id: r.id,
        lang: r.lang,
        pageIndex: r.pageIndex,
        src: toDisplaySrc(r),
        createdAt: r.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    req.log.error({ err }, 'Failed to fetch CV pages');
    res.status(500).json({ error: 'Failed to fetch CV pages' });
  }
});

/**
 * GET /cv/pages/:id/image
 * Public proxy — streams the stored page image for a single record.
 */
router.get('/cv/pages/:id/image', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid id' });
    return;
  }

  try {
    const [entry] = await db
      .select()
      .from(cvPageTable)
      .where(eq(cvPageTable.id, id))
      .limit(1);

    if (!entry) {
      res.status(404).json({ error: 'Page not found' });
      return;
    }

    const objectFile = await objectStorageService.getObjectEntityFile(
      entry.src,
    );
    const response = await objectStorageService.downloadObject(objectFile);

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.setHeader('Content-Type', 'image/png');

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
    req.log.error({ err }, 'Failed to serve CV page image');
    res.status(500).json({ error: 'Failed to serve image' });
  }
});

/**
 * Shared helper: download a PDF from object storage and convert it to page
 * images with pdftoppm, upload each image to object storage, and return the
 * list of object paths + preview URLs.
 */
async function convertPdfToPages(
  objectPath: string,
  log: Request['log'],
): Promise<{ objectPath: string; previewSrc: string }[]> {
  const workDir = join(tmpdir(), `cv-${randomUUID()}`);
  const pdfPath = join(workDir, 'input.pdf');
  const outPrefix = join(workDir, 'page');

  try {
    await (await import('fs/promises')).mkdir(workDir, { recursive: true });

    const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
    const response = await objectStorageService.downloadObject(objectFile);

    if (!response.body) {
      throw new Error('Empty PDF response from storage');
    }

    const arrayBuffer = await new Response(response.body).arrayBuffer();
    await writeFile(pdfPath, Buffer.from(arrayBuffer));

    await execAsync(`pdftoppm -r 200 -png "${pdfPath}" "${outPrefix}"`, {
      timeout: 60_000,
    });

    const files = (await readdir(workDir))
      .filter((f) => f.startsWith('page-') && f.endsWith('.png'))
      .sort();

    if (files.length === 0) {
      throw new Error('PDF produced no page images');
    }

    const results: { objectPath: string; previewSrc: string }[] = [];
    for (const file of files) {
      const buf = await readFile(join(workDir, file));
      const objPath = await uploadBufferToStorage(buf, 'image/png');
      const previewSrc = `/api/cv/preview-image?path=${encodeURIComponent(objPath)}`;
      results.push({ objectPath: objPath, previewSrc });
    }

    return results;
  } finally {
    rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

/**
 * GET /cv/preview-image?path=…
 * Admin-only — streams a converted-but-not-yet-committed page image from
 * object storage by its object path (returned by /cv/pages/convert).
 */
router.get('/cv/preview-image', async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const rawPath = req.query.path;
  if (!rawPath || typeof rawPath !== 'string') {
    res.status(400).json({ error: 'Missing path query parameter' });
    return;
  }

  try {
    const objectFile = await objectStorageService.getObjectEntityFile(rawPath);
    const response = await objectStorageService.downloadObject(objectFile);

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.setHeader('Content-Type', 'image/png');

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
    req.log.error({ err }, 'Failed to serve CV preview image');
    res.status(500).json({ error: 'Failed to serve preview image' });
  }
});

/**
 * POST /cv/pages/convert
 * Admin-only: convert a PDF to page images and return preview URLs without
 * writing anything to the database.
 *
 * Body: { objectPath: string, lang: 'es' | 'en' }
 */
router.post('/cv/pages/convert', async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = uploadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Missing or invalid fields: objectPath and lang (es|en) are required',
    });
    return;
  }

  const { objectPath, lang } = parsed.data;

  try {
    const pages = await convertPdfToPages(objectPath, req.log);
    res.json({ lang, pages });
  } catch (err) {
    if (err instanceof ObjectNotFoundError) {
      res.status(404).json({ error: 'Uploaded PDF not found in storage' });
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    if (message === 'PDF produced no page images') {
      res.status(422).json({ error: message });
      return;
    }
    req.log.error({ err }, 'Failed to convert CV PDF');
    res.status(500).json({ error: 'Failed to convert PDF' });
  }
});

/**
 * DELETE /cv/pages/discard
 * Admin-only: delete unconsumed preview images from object storage.
 * Called by the client when the user cancels the confirmation sheet so
 * that orphaned images do not accumulate in storage.
 *
 * Body: { objectPaths: string[] }
 */
router.delete('/cv/pages/discard', async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = discardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Missing or invalid fields: objectPaths (non-empty array) is required',
    });
    return;
  }

  const { objectPaths } = parsed.data;

  // Delete each image from object storage. We proceed best-effort: a missing
  // object is not an error (it may have never been created or already cleaned).
  const errors: string[] = [];
  for (const objectPath of objectPaths) {
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
      await objectFile.delete({ ignoreNotFound: true });
    } catch (err) {
      if (err instanceof ObjectNotFoundError) {
        // Already gone — that's fine.
        continue;
      }
      req.log.warn({ err, objectPath }, 'Could not delete CV preview image');
      errors.push(objectPath);
    }
  }

  if (errors.length > 0) {
    req.log.error({ errors }, 'Some CV preview images could not be deleted');
  }

  // Always respond 204 — partial failures are logged but not surfaced to the
  // client because cleanup is best-effort and should never block the user.
  res.status(204).end();
});

/**
 * POST /cv/pages/commit
 * Admin-only: persist converted page image objectPaths to the database.
 * Replaces all existing pages for the given lang.
 *
 * Body: { lang: 'es' | 'en', objectPaths: string[] }
 */
router.post('/cv/pages/commit', async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = commitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Missing or invalid fields: lang (es|en) and objectPaths (non-empty array) are required',
    });
    return;
  }

  const { lang, objectPaths } = parsed.data;

  try {
    await db.delete(cvPageTable).where(eq(cvPageTable.lang, lang));

    const inserted = await db
      .insert(cvPageTable)
      .values(
        objectPaths.map((src, i) => ({
          lang,
          pageIndex: i,
          src,
        })),
      )
      .returning();

    res.status(201).json(
      inserted.map((r: { id: number; lang: string; pageIndex: number; src: string; createdAt: Date }) => ({
        id: r.id,
        lang: r.lang,
        pageIndex: r.pageIndex,
        src: toDisplaySrc(r),
        createdAt: r.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    req.log.error({ err }, 'Failed to commit CV pages');
    res.status(500).json({ error: 'Failed to commit CV pages' });
  }
});

/**
 * POST /cv/pages/upload
 * Admin-only: download an uploaded PDF from object storage, convert to
 * page images with pdftoppm, upload each page image back to storage,
 * replace all existing pages for that lang, and return the new page list.
 *
 * Body: { objectPath: string, lang: 'es' | 'en' }
 */
router.post('/cv/pages/upload', async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const parsed = uploadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Missing or invalid fields: objectPath and lang (es|en) are required' });
    return;
  }

  const { objectPath, lang } = parsed.data;
  const workDir = join(tmpdir(), `cv-${randomUUID()}`);
  const pdfPath = join(workDir, 'input.pdf');
  const outPrefix = join(workDir, 'page');

  try {
    // 1. Create temp working directory
    await (await import('fs/promises')).mkdir(workDir, { recursive: true });

    // 2. Download PDF from object storage
    const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
    const response = await objectStorageService.downloadObject(objectFile);

    if (!response.body) {
      res.status(500).json({ error: 'Empty PDF response from storage' });
      return;
    }

    const arrayBuffer = await new Response(response.body).arrayBuffer();
    await writeFile(pdfPath, Buffer.from(arrayBuffer));

    // 3. Convert PDF pages to PNG images using pdftoppm
    await execAsync(
      `pdftoppm -r 200 -png "${pdfPath}" "${outPrefix}"`,
      { timeout: 60_000 },
    );

    // 4. Collect generated page files (pdftoppm names them page-1.png, page-2.png …)
    const files = (await readdir(workDir))
      .filter((f) => f.startsWith('page-') && f.endsWith('.png'))
      .sort();

    if (files.length === 0) {
      res.status(422).json({ error: 'PDF produced no page images' });
      return;
    }

    // 5. Upload each page image to object storage
    const uploadedPaths: string[] = [];
    for (const file of files) {
      const buf = await readFile(join(workDir, file));
      const objPath = await uploadBufferToStorage(buf, 'image/png');
      uploadedPaths.push(objPath);
    }

    // 6. Replace all existing pages for this lang in DB
    await db.delete(cvPageTable).where(eq(cvPageTable.lang, lang));

    const inserted = await db
      .insert(cvPageTable)
      .values(
        uploadedPaths.map((src, i) => ({
          lang,
          pageIndex: i,
          src,
        })),
      )
      .returning();

    res.status(201).json(
      inserted.map((r: { id: number; lang: string; pageIndex: number; src: string; createdAt: Date }) => ({
        id: r.id,
        lang: r.lang,
        pageIndex: r.pageIndex,
        src: toDisplaySrc(r),
        createdAt: r.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    if (err instanceof ObjectNotFoundError) {
      res.status(404).json({ error: 'Uploaded PDF not found in storage' });
      return;
    }
    req.log.error({ err }, 'Failed to process CV PDF upload');
    res.status(500).json({ error: 'Failed to process PDF upload' });
  } finally {
    // Clean up temp files
    rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
});

/**
 * DELETE /cv/pages/lang/:lang
 * Admin-only: remove all page entries for a language.
 */
router.delete('/cv/pages/lang/:lang', async (req: Request, res: Response) => {
  const check = adminCheck(req);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const lang = req.params.lang;
  if (lang !== 'es' && lang !== 'en') {
    res.status(400).json({ error: 'lang must be "es" or "en"' });
    return;
  }

  try {
    await db.delete(cvPageTable).where(eq(cvPageTable.lang, lang));
    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, 'Failed to delete CV pages');
    res.status(500).json({ error: 'Failed to delete CV pages' });
  }
});

export default router;
