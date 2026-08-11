import { Router, type IRouter, type Request, type Response } from "express";
import { db, aboutBioTable } from "@workspace/db";
import { z } from "zod";

const router: IRouter = Router();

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

// ── Schema ─────────────────────────────────────────────────────────────

const putBioSchema = z.object({
  bioEs: z.string(),
  bioEn: z.string(),
  messengerReplyEs: z.string().optional(),
  messengerReplyEn: z.string().optional(),
});

// ── GET /about/bio ─────────────────────────────────────────────────────

router.get(
  "/about/bio",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const [row] = await db.select().from(aboutBioTable).limit(1);
      res.json({
        bioEs: row?.bioEs ?? null,
        bioEn: row?.bioEn ?? null,
        messengerReplyEs: row?.messengerReplyEs ?? null,
        messengerReplyEn: row?.messengerReplyEn ?? null,
        updatedAt: row?.updatedAt?.toISOString() ?? null,
      });
    } catch (err) {
      req.log.error({ err }, "Failed to fetch about bio");
      res.status(500).json({ error: "Failed to fetch about bio" });
    }
  },
);

// ── PUT /about/bio ─────────────────────────────────────────────────────

router.put(
  "/about/bio",
  async (req: Request, res: Response): Promise<void> => {
    const check = adminCheck(req);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const parsed = putBioSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const { bioEs, bioEn, messengerReplyEs, messengerReplyEn } = parsed.data;

    try {
      const [existing] = await db.select().from(aboutBioTable).limit(1);

      let row;
      if (existing) {
        [row] = await db
          .update(aboutBioTable)
          .set({
            bioEs: bioEs || null,
            bioEn: bioEn || null,
            messengerReplyEs: messengerReplyEs !== undefined ? messengerReplyEs || null : existing.messengerReplyEs,
            messengerReplyEn: messengerReplyEn !== undefined ? messengerReplyEn || null : existing.messengerReplyEn,
            updatedAt: new Date(),
          })
          .returning();
      } else {
        [row] = await db
          .insert(aboutBioTable)
          .values({
            bioEs: bioEs || null,
            bioEn: bioEn || null,
            messengerReplyEs: messengerReplyEs || null,
            messengerReplyEn: messengerReplyEn || null,
          })
          .returning();
      }

      res.json({
        bioEs: row?.bioEs ?? null,
        bioEn: row?.bioEn ?? null,
        messengerReplyEs: row?.messengerReplyEs ?? null,
        messengerReplyEn: row?.messengerReplyEn ?? null,
        updatedAt: row?.updatedAt?.toISOString() ?? null,
      });
    } catch (err) {
      req.log.error({ err }, "Failed to update about bio");
      res.status(500).json({ error: "Failed to update about bio" });
    }
  },
);

export default router;
