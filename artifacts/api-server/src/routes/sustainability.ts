import { Readable } from "stream";
import { Router, type IRouter, type Request, type Response } from "express";
import { db, sustainabilityExperimentTable } from "@workspace/db";
import { asc, eq } from "drizzle-orm";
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

// ── Helpers ─────────────────────────────────────────────────────────────

const SLOT_COUNT = 4;

/** Proxy URL for object-storage photos; null src → null display src. */
function toDisplaySrc(
  entry: { slotIndex: number; src: string | null } | null,
  slotIndex: number,
): string | null {
  if (!entry?.src) return null;
  if (entry.src.startsWith("/objects/")) {
    return `/api/sustainability/experiments/${slotIndex}/photo`;
  }
  return entry.src;
}

type DbRow = typeof sustainabilityExperimentTable.$inferSelect;

function rowToSlot(row: DbRow | undefined, i: number) {
  return {
    slotIndex: i,
    sortOrder: row?.sortOrder ?? i,
    src: toDisplaySrc(row ?? null, i),
    titleEs: row?.titleEs ?? null,
    titleEn: row?.titleEn ?? null,
    descEs: row?.descEs ?? null,
    descEn: row?.descEn ?? null,
    updatedAt: row?.updatedAt?.toISOString() ?? null,
  };
}

/**
 * Return a consistent list of all 4 slots ordered by sortOrder, whether or not they have DB rows.
 */
async function allSlots() {
  const rows = await db
    .select()
    .from(sustainabilityExperimentTable)
    .orderBy(asc(sustainabilityExperimentTable.sortOrder));

  const bySlot = new Map(rows.map((r) => [r.slotIndex, r]));

  // Build all 4 slots; assign default sortOrder = slotIndex for rows not yet in DB
  const slots = Array.from({ length: SLOT_COUNT }, (_, i) => rowToSlot(bySlot.get(i), i));
  // Sort by sortOrder so caller gets them in display order
  slots.sort((a, b) => a.sortOrder - b.sortOrder);
  return slots;
}

// ── Schema ──────────────────────────────────────────────────────────────

const reorderSchema = z.object({
  order: z
    .array(
      z.object({
        slotIndex: z.number().int().min(0).max(SLOT_COUNT - 1),
        sortOrder: z.number().int().min(0).max(SLOT_COUNT - 1),
      }),
    )
    // Require the full set of 4 slots so the entire ordering is always
    // authoritative. Partial payloads would leave existing rows with stale
    // sort_order values and could produce duplicate sortOrder values in the DB.
    .length(SLOT_COUNT)
    .refine(
      (items) => new Set(items.map((i) => i.slotIndex)).size === SLOT_COUNT,
      { message: "slotIndex values must be unique and cover all 4 slots (0–3)" },
    )
    .refine(
      (items) => new Set(items.map((i) => i.sortOrder)).size === SLOT_COUNT,
      { message: "sortOrder values must be unique and cover 0–3" },
    ),
});

const putSlotSchema = z.object({
  src: z.string().min(1),
});

const patchSlotSchema = z.object({
  // Empty string is allowed and treated as "clear this field" (sets column to NULL).
  titleEs: z.string().optional(),
  titleEn: z.string().optional(),
  descEs: z.string().optional(),
  descEn: z.string().optional(),
});

/**
 * Map an incoming patch value to the DB value:
 *   undefined  → skip (field was not sent in the payload)
 *   "" / "  " → null (clear the column)
 *   otherwise  → trimmed string (store as-is)
 *
 * Exported so the unit-test suite can verify every branch without a live DB.
 */
export function patchValue(v: string | undefined): string | null | undefined {
  if (v === undefined) return undefined;
  return v.trim() === '' ? null : v.trim();
}

// ── Routes ──────────────────────────────────────────────────────────────

/**
 * PATCH /sustainability/experiments/reorder
 * Admin-only: bulk-update sortOrder for all experiment slots.
 * Body: { order: [{ slotIndex: number, sortOrder: number }, …] }
 *
 * NOTE: This route must be defined BEFORE /sustainability/experiments/:slot
 * so Express does not mistake "reorder" for a slot param.
 */
router.patch(
  "/sustainability/experiments/reorder",
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const parsed = reorderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid body — expected { order: [{slotIndex, sortOrder}] }" });
      return;
    }

    try {
      await db.transaction(async (tx) => {
        for (const { slotIndex, sortOrder } of parsed.data.order) {
          // Upsert so that even slots with no photo/metadata get their
          // sort order persisted. A plain UPDATE silently no-ops on missing rows.
          await tx
            .insert(sustainabilityExperimentTable)
            .values({ slotIndex, sortOrder, updatedAt: new Date() })
            .onConflictDoUpdate({
              target: sustainabilityExperimentTable.slotIndex,
              set: { sortOrder, updatedAt: new Date() },
            });
        }
      });
      res.json({ ok: true });
    } catch (err) {
      req.log.error({ err }, "Failed to reorder sustainability experiments");
      res.status(500).json({ error: "Failed to reorder" });
    }
  },
);

/**
 * GET /sustainability/experiments
 * Public — returns all 4 slots (empty slots have src: null).
 */
router.get(
  "/sustainability/experiments",
  async (req: Request, res: Response) => {
    try {
      res.json(await allSlots());
    } catch (err) {
      req.log.error({ err }, "Failed to fetch sustainability experiments");
      res.status(500).json({ error: "Failed to fetch experiments" });
    }
  },
);

/** Timeout (ms) for a single object-storage download attempt. */
export const PHOTO_FETCH_TIMEOUT_MS = 8_000;

/**
 * Injectable dependencies for the photo proxy handler.
 * The production route uses the real DB and object-storage service; tests
 * substitute lightweight mocks so no real network I/O is needed.
 */
export interface PhotoProxyDeps {
  /** Look up the DB row for a slot. Returns null when the row does not exist. */
  dbLookup: (slotIndex: number) => Promise<{ src: string | null } | null | undefined>;
  /**
   * Download a photo from object storage.
   * Should reject with Error("storage_timeout") after the configured timeout
   * (the handler races this against AbortSignal.timeout).
   */
  storageFetch: (src: string) => Promise<Response>;
  /** Override the default timeout (ms); useful in tests to keep them fast. */
  timeoutMs?: number;
}

/**
 * Returns an Express request handler that proxies experiment photos from object
 * storage. Accepts injectable deps so the handler can be unit-tested without a
 * real database or storage backend.
 *
 * The handler:
 *  - Returns 404 when no photo is recorded for the requested slot
 *  - Redirects to the URL directly when `src` is not an `/objects/` path
 *  - Returns 504 when storage exceeds `timeoutMs`
 *  - Sets a short Cache-Control on success so browsers reuse cached copies
 */
export function createPhotoProxyHandler(deps: PhotoProxyDeps) {
  const { dbLookup, storageFetch, timeoutMs = PHOTO_FETCH_TIMEOUT_MS } = deps;

  return async (req: Request, res: Response) => {
    const slotIndex = Number(req.params.slot);
    if (!Number.isFinite(slotIndex) || slotIndex < 0 || slotIndex >= SLOT_COUNT) {
      res.status(400).json({ error: "Invalid slot index" });
      return;
    }

    try {
      const entry = await dbLookup(slotIndex);

      if (!entry?.src) {
        res.status(404).json({ error: "No photo for this slot" });
        return;
      }

      if (!entry.src.startsWith("/objects/")) {
        res.redirect(entry.src);
        return;
      }

      // Race the storage download against a timeout so a slow/unavailable
      // backend returns a clean 504 instead of hanging the client connection.
      const timeoutSignal = AbortSignal.timeout(timeoutMs);

      const response = await Promise.race([
        storageFetch(entry.src),
        new Promise<never>((_, reject) =>
          timeoutSignal.addEventListener("abort", () =>
            reject(new Error("storage_timeout")),
          ),
        ),
      ]);

      res.status(response.status);
      response.headers.forEach((value, key) => res.setHeader(key, value));
      // Allow browsers to cache a successfully served photo for 5 minutes so
      // repeat loads skip the round-trip to object storage.
      res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=60");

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
      if (err instanceof Error && err.message === "storage_timeout") {
        req.log?.warn({ slotIndex }, "Timed out fetching experiment photo from object storage");
        res.status(504).json({ error: "Storage unavailable — try again shortly" });
        return;
      }
      req.log?.error({ err }, "Failed to serve sustainability experiment photo");
      res.status(500).json({ error: "Failed to serve photo" });
    }
  };
}

/**
 * GET /sustainability/experiments/:slot/photo
 * Public proxy for photos stored in object storage.
 * Returns 504 if storage takes longer than PHOTO_FETCH_TIMEOUT_MS.
 * Successful responses carry a short Cache-Control header so browsers
 * can serve a cached copy on repeat visits even when storage is slow.
 */
router.get(
  "/sustainability/experiments/:slot/photo",
  createPhotoProxyHandler({
    dbLookup: async (slotIndex) => {
      const [entry] = await db
        .select()
        .from(sustainabilityExperimentTable)
        .where(eq(sustainabilityExperimentTable.slotIndex, slotIndex))
        .limit(1);
      return entry ?? null;
    },
    storageFetch: async (src) => {
      const f = await objectStorageService.getObjectEntityFile(src);
      return objectStorageService.downloadObject(f);
    },
  }),
);

/**
 * PUT /sustainability/experiments/:slot
 * Admin-only: set or replace the photo for a slot.
 * Body: { src: string } — the object storage path from /storage/uploads/request-url.
 */
router.put(
  "/sustainability/experiments/:slot",
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const slotIndex = Number(req.params.slot);
    if (!Number.isFinite(slotIndex) || slotIndex < 0 || slotIndex >= SLOT_COUNT) {
      res.status(400).json({ error: "Invalid slot index" });
      return;
    }

    const parsed = putSlotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Missing or invalid 'src' field" });
      return;
    }

    try {
      // Fetch old src so we can clean up from storage after replacing
      const [existing] = await db
        .select()
        .from(sustainabilityExperimentTable)
        .where(eq(sustainabilityExperimentTable.slotIndex, slotIndex))
        .limit(1);

      const oldSrc = existing?.src ?? null;

      // On insert, initialize sortOrder = slotIndex so newly created rows
      // appear in natural position rather than defaulting to 0.
      await db
        .insert(sustainabilityExperimentTable)
        .values({ slotIndex, sortOrder: slotIndex, src: parsed.data.src, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: sustainabilityExperimentTable.slotIndex,
          set: { src: parsed.data.src, updatedAt: new Date() },
        });

      // Remove old object from storage if it was an upload
      if (oldSrc && oldSrc.startsWith("/objects/") && oldSrc !== parsed.data.src) {
        try {
          const objectFile =
            await objectStorageService.getObjectEntityFile(oldSrc);
          await objectFile.delete();
        } catch (storageErr) {
          req.log.warn(
            { err: storageErr, src: oldSrc },
            "Failed to delete old experiment photo from storage",
          );
        }
      }

      // Fetch updated row to return full slot data
      const [updated] = await db
        .select()
        .from(sustainabilityExperimentTable)
        .where(eq(sustainabilityExperimentTable.slotIndex, slotIndex))
        .limit(1);

      res.json(rowToSlot(updated, slotIndex));
    } catch (err) {
      req.log.error({ err }, "Failed to set sustainability experiment photo");
      res.status(500).json({ error: "Failed to update slot" });
    }
  },
);

/**
 * Slot data as returned by the PATCH response (same shape as rowToSlot output).
 * Exported for use in tests.
 */
export type SlotData = ReturnType<typeof rowToSlot>;

/**
 * Injectable dependencies for the PATCH metadata handler.
 * The production route supplies real DB calls; tests substitute in-process mocks.
 */
export interface PatchHandlerDeps {
  /**
   * Upsert a slot row.
   *
   * `fields` contains only the keys present in the request payload, already
   * mapped through `patchValue`: undefined = absent (leave column untouched),
   * null = clear the column, string = new value.
   *
   * On conflict (row already exists) the implementation must update ONLY the
   * keys present in `fields`; absent keys must not touch their columns.
   */
  dbUpsert: (
    slotIndex: number,
    fields: {
      titleEs?: string | null;
      titleEn?: string | null;
      descEs?: string | null;
      descEn?: string | null;
    },
  ) => Promise<SlotData>;
}

/**
 * Returns an Express request handler for PATCH /experiments/:slot.
 * Accepts injectable deps so the handler can be integration-tested without a
 * real database — the same pattern used by createPhotoProxyHandler.
 *
 * Admin authentication is NOT checked inside the factory — the caller is
 * responsible for mounting it behind an auth guard (as done in the production
 * router below).
 */
export function createPatchHandler(deps: PatchHandlerDeps) {
  return async (req: Request, res: Response) => {
    const slotIndex = Number(req.params.slot);
    if (!Number.isFinite(slotIndex) || slotIndex < 0 || slotIndex >= SLOT_COUNT) {
      res.status(400).json({ error: "Invalid slot index" });
      return;
    }

    const parsed = patchSlotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const { titleEs, titleEn, descEs, descEn } = parsed.data;

    // Resolve each field: undefined → skip (not in payload), "" → null (clear), otherwise keep trimmed value.
    const resolvedTitleEs = patchValue(titleEs);
    const resolvedTitleEn = patchValue(titleEn);
    const resolvedDescEs  = patchValue(descEs);
    const resolvedDescEn  = patchValue(descEn);

    // Build the fields object with only the keys that were present in the payload.
    const fields: Parameters<PatchHandlerDeps["dbUpsert"]>[1] = {
      ...(resolvedTitleEs !== undefined && { titleEs: resolvedTitleEs }),
      ...(resolvedTitleEn !== undefined && { titleEn: resolvedTitleEn }),
      ...(resolvedDescEs  !== undefined && { descEs: resolvedDescEs }),
      ...(resolvedDescEn  !== undefined && { descEn: resolvedDescEn }),
    };

    try {
      const slot = await deps.dbUpsert(slotIndex, fields);
      res.json(slot);
    } catch (err) {
      req.log?.error({ err }, "Failed to patch sustainability experiment");
      res.status(500).json({ error: "Failed to update slot" });
    }
  };
}

/** Real dbUpsert implementation used by the production router. */
async function realDbUpsert(
  slotIndex: number,
  fields: Parameters<PatchHandlerDeps["dbUpsert"]>[1],
): Promise<SlotData> {
  // On insert, initialize sortOrder = slotIndex so newly created rows
  // appear in natural position rather than defaulting to 0.
  await db
    .insert(sustainabilityExperimentTable)
    .values({
      slotIndex,
      sortOrder: slotIndex,
      titleEs: fields.titleEs ?? null,
      titleEn: fields.titleEn ?? null,
      descEs: fields.descEs ?? null,
      descEn: fields.descEn ?? null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: sustainabilityExperimentTable.slotIndex,
      set: {
        ...("titleEs" in fields && { titleEs: fields.titleEs ?? null }),
        ...("titleEn" in fields && { titleEn: fields.titleEn ?? null }),
        ...("descEs"  in fields && { descEs:  fields.descEs  ?? null }),
        ...("descEn"  in fields && { descEn:  fields.descEn  ?? null }),
        updatedAt: new Date(),
      },
    });

  const [updated] = await db
    .select()
    .from(sustainabilityExperimentTable)
    .where(eq(sustainabilityExperimentTable.slotIndex, slotIndex))
    .limit(1);

  return rowToSlot(updated, slotIndex);
}

/**
 * PATCH /sustainability/experiments/:slot
 * Admin-only: update title and/or description for a slot (upserts the row).
 * Body: { titleEs?, titleEn?, descEs?, descEn? }
 */
router.patch(
  "/sustainability/experiments/:slot",
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }
    return createPatchHandler({ dbUpsert: realDbUpsert })(req, res);
  },
);

/**
 * DELETE /sustainability/experiments/:slot
 * Admin-only: remove the photo for a slot (reverts to placeholder).
 * Title and description metadata are preserved — only src is cleared.
 */
router.delete(
  "/sustainability/experiments/:slot",
  async (req: Request, res: Response) => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const slotIndex = Number(req.params.slot);
    if (!Number.isFinite(slotIndex) || slotIndex < 0 || slotIndex >= SLOT_COUNT) {
      res.status(400).json({ error: "Invalid slot index" });
      return;
    }

    try {
      const [existing] = await db
        .select()
        .from(sustainabilityExperimentTable)
        .where(eq(sustainabilityExperimentTable.slotIndex, slotIndex))
        .limit(1);

      if (!existing || !existing.src) {
        // Nothing to remove
        res.status(204).end();
        return;
      }

      // Clean up from object storage if applicable
      if (existing.src.startsWith("/objects/")) {
        try {
          const objectFile = await objectStorageService.getObjectEntityFile(
            existing.src,
          );
          await objectFile.delete();
        } catch (storageErr) {
          req.log.warn(
            { err: storageErr, src: existing.src },
            "Failed to delete experiment photo from storage",
          );
        }
      }

      // Clear only the photo src — preserve title and description metadata
      await db
        .update(sustainabilityExperimentTable)
        .set({ src: null, updatedAt: new Date() })
        .where(eq(sustainabilityExperimentTable.slotIndex, slotIndex));

      res.status(204).end();
    } catch (err) {
      req.log.error({ err }, "Failed to delete sustainability experiment photo");
      res.status(500).json({ error: "Failed to delete photo" });
    }
  },
);

export default router;
