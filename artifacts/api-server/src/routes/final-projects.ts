import { Readable } from 'stream';
import { exec } from 'child_process';
import { promisify } from 'util';
import { readFile, writeFile, rm, readdir } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { Router, type IRouter, type Request, type Response } from 'express';
import { db, finalProjectPageTable } from '@workspace/db';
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
  projectSlug: z.string().min(1).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with dashes'),
});

// ── Helpers ─────────────────────────────────────────────────────────────

function toDisplaySrc(entry: { id: number; src: string }): string {
  if (entry.src.startsWith('/objects/')) {
    return `/api/final-projects/pages/${entry.id}/image`;
  }
  return entry.src;
}

/**
 * Upload a buffer directly to private object storage from the server.
 */
async function uploadBufferToStorage(
  buffer: Buffer,
  contentType: string,
): Promise<string> {
  const privateObjectDir = objectStorageService.getPrivateObjectDir();
  const objectId = randomUUID();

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
 * GET /final-projects/projects
 * Public — returns the list of unique project slugs with page count and cover src.
 */
router.get('/final-projects/projects', async (req: Request, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(finalProjectPageTable)
      .orderBy(asc(finalProjectPageTable.projectSlug), asc(finalProjectPageTable.pageIndex));

    // Group by projectSlug
    const projectMap = new Map<string, { pageCount: number; coverSrc: string | null }>();
    for (const row of rows) {
      if (!projectMap.has(row.projectSlug)) {
        projectMap.set(row.projectSlug, {
          pageCount: 0,
          coverSrc: null,
        });
      }
      const entry = projectMap.get(row.projectSlug)!;
      entry.pageCount += 1;
      if (row.pageIndex === 0) {
        entry.coverSrc = toDisplaySrc(row);
      }
    }

    const result = Array.from(projectMap.entries()).map(([slug, info]) => ({
      slug,
      pageCount: info.pageCount,
      coverSrc: info.coverSrc,
    }));

    res.json(result);
  } catch (err) {
    req.log.error({ err }, 'Failed to fetch final projects');
    res.status(500).json({ error: 'Failed to fetch final projects' });
  }
});

/**
 * GET /final-projects/pages
 * Public — returns all pages, optionally filtered by ?projectSlug=
 */
router.get('/final-projects/pages', async (req: Request, res: Response) => {
  try {
    const projectSlug = req.query.projectSlug as string | undefined;

    const rows = projectSlug
      ? await db
          .select()
          .from(finalProjectPageTable)
          .where(eq(finalProjectPageTable.projectSlug, projectSlug))
          .orderBy(asc(finalProjectPageTable.pageIndex))
      : await db
          .select()
          .from(finalProjectPageTable)
          .orderBy(asc(finalProjectPageTable.projectSlug), asc(finalProjectPageTable.pageIndex));

    res.json(
      rows.map((r) => ({
        id: r.id,
        projectSlug: r.projectSlug,
        pageIndex: r.pageIndex,
        src: toDisplaySrc(r),
        createdAt: r.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    req.log.error({ err }, 'Failed to fetch final project pages');
    res.status(500).json({ error: 'Failed to fetch final project pages' });
  }
});

/**
 * GET /final-projects/pages/:id/image
 * Public proxy — streams a stored page image.
 */
router.get(
  '/final-projects/pages/:id/image',
  async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid id' });
      return;
    }

    try {
      const [entry] = await db
        .select()
        .from(finalProjectPageTable)
        .where(eq(finalProjectPageTable.id, id))
        .limit(1);

      if (!entry) {
        res.status(404).json({ error: 'Page not found' });
        return;
      }

      const objectFile = await objectStorageService.getObjectEntityFile(entry.src);
      const response = await objectStorageService.downloadObject(objectFile);

      res.status(response.status);
      response.headers.forEach((value, key) => res.setHeader(key, value));
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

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
      req.log.error({ err }, 'Failed to serve final project page image');
      res.status(500).json({ error: 'Failed to serve image' });
    }
  },
);

/**
 * POST /final-projects/projects/:slug/upload
 * Admin-only: upload a PDF, convert to page images, replace all pages for that slug.
 *
 * Body: { objectPath: string, projectSlug: string }
 */
router.post(
  '/final-projects/projects/:slug/upload',
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const slug = req.params.slug;
    if (!/^[a-z0-9-]+$/.test(slug)) {
      res.status(400).json({ error: 'Slug must be lowercase alphanumeric with dashes' });
      return;
    }

    const parsed = uploadSchema.safeParse({ ...req.body, projectSlug: slug });
    if (!parsed.success) {
      res.status(400).json({ error: 'Missing or invalid fields: objectPath is required' });
      return;
    }

    const { objectPath, projectSlug } = parsed.data;
    const workDir = join(tmpdir(), `fp-${randomUUID()}`);
    const pdfPath = join(workDir, 'input.pdf');
    const outPrefix = join(workDir, 'page');

    try {
      await (await import('fs/promises')).mkdir(workDir, { recursive: true });

      // Download PDF from object storage
      const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
      const response = await objectStorageService.downloadObject(objectFile);

      if (!response.body) {
        res.status(500).json({ error: 'Empty PDF response from storage' });
        return;
      }

      const arrayBuffer = await new Response(response.body).arrayBuffer();
      await writeFile(pdfPath, Buffer.from(arrayBuffer));

      // Convert PDF pages to PNG using pdftoppm
      await execAsync(
        `pdftoppm -r 200 -png "${pdfPath}" "${outPrefix}"`,
        { timeout: 120_000 },
      );

      // Collect generated page files
      const files = (await readdir(workDir))
        .filter((f) => f.startsWith('page-') && f.endsWith('.png'))
        .sort();

      if (files.length === 0) {
        res.status(422).json({ error: 'PDF produced no page images' });
        return;
      }

      // Upload each page image to object storage
      const uploadedPaths: string[] = [];
      for (const file of files) {
        const buf = await readFile(join(workDir, file));
        const objPath = await uploadBufferToStorage(buf, 'image/png');
        uploadedPaths.push(objPath);
      }

      // Replace all existing pages for this slug in DB
      await db
        .delete(finalProjectPageTable)
        .where(eq(finalProjectPageTable.projectSlug, projectSlug));

      const inserted = await db
        .insert(finalProjectPageTable)
        .values(
          uploadedPaths.map((src, i) => ({
            projectSlug,
            pageIndex: i,
            src,
          })),
        )
        .returning();

      res.status(201).json(
        inserted.map((r) => ({
          id: r.id,
          projectSlug: r.projectSlug,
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
      req.log.error({ err }, 'Failed to process Final Project PDF upload');
      res.status(500).json({ error: 'Failed to process PDF upload' });
    } finally {
      rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  },
);

/**
 * DELETE /final-projects/projects/:slug
 * Admin-only: remove all pages for a project slug.
 */
router.delete(
  '/final-projects/projects/:slug',
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const slug = req.params.slug;
    if (!/^[a-z0-9-]+$/.test(slug)) {
      res.status(400).json({ error: 'Slug must be lowercase alphanumeric with dashes' });
      return;
    }

    try {
      const deleted = await db
        .delete(finalProjectPageTable)
        .where(eq(finalProjectPageTable.projectSlug, slug))
        .returning();

      if (deleted.length === 0) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }

      res.status(204).end();
    } catch (err) {
      req.log.error({ err }, 'Failed to delete final project');
      res.status(500).json({ error: 'Failed to delete project' });
    }
  },
);

export default router;
