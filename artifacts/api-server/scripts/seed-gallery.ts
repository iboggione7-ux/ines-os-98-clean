/**
 * One-time migration: upload the 30 static Material Lab gallery photos from
 * artifacts/ines-os-98/public/materiallab/gallery/ into object storage and
 * insert rows into the material_lab_gallery table.
 *
 * Run from the workspace root:
 *   pnpm --filter @workspace/api-server run seed:gallery
 *
 * Idempotent: skips photos that already have a matching /objects/gallery/<name>
 * row in the database, and skips GCS upload if the object already exists.
 */

import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { Storage } from "@google-cloud/storage";
import { db, materialLabGalleryTable } from "@workspace/db";
import { eq, like } from "drizzle-orm";

// ── Resolve workspace root ────────────────────────────────────────────────────
// This script is at artifacts/api-server/scripts/seed-gallery.ts
// __dirname = artifacts/api-server/scripts (when run via tsx)
const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = join(__dirname, "..", "..", "..");
const GALLERY_DIR = join(
  WORKSPACE_ROOT,
  "artifacts",
  "ines-os-98",
  "public",
  "materiallab",
  "gallery"
);

// ── GCS client (same sidecar auth as ObjectStorageService) ───────────────────
const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

const gcsClient = new Storage({
  credentials: {
    audience: "replit",
    subject_token_type: "access_token",
    token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
    type: "external_account",
    credential_source: {
      url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
      format: {
        type: "json",
        subject_token_field_name: "access_token",
      },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function getPrivateObjectDir(): string {
  const dir = process.env.PRIVATE_OBJECT_DIR || "";
  if (!dir) throw new Error("PRIVATE_OBJECT_DIR env var not set");
  return dir;
}

function parseObjectPath(path: string): { bucketName: string; objectName: string } {
  if (!path.startsWith("/")) path = `/${path}`;
  const parts = path.split("/");
  if (parts.length < 3) throw new Error(`Invalid GCS path: ${path}`);
  return { bucketName: parts[1], objectName: parts.slice(2).join("/") };
}

// ── Gallery display order (mirrors STATIC_GALLERY in MaterialLab.tsx) ─────────
const GALLERY_ORDER: string[] = [
  // row 1
  "g12.jpg", "g1.jpg", "g15.jpg", "g4.jpg", "g16.jpg", "g21.jpg",
  // row 2
  "g2.jpg", "g14.jpg", "g5.jpg", "g17.jpg", "g22.jpg", "g3.jpg",
  // row 3
  "g7.jpg", "g19.jpg", "g11.jpg", "g23.jpg", "g6.jpg", "g13.jpg",
  // row 4
  "g18.jpg", "g24.jpg", "g9.jpg", "g20.jpg", "g25.jpg", "g10.jpg",
  // row 5
  "g26.jpg", "g8.jpg", "g27.jpg", "g28.jpg", "g29.jpg", "g30.jpg",
];

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const privateObjectDir = getPrivateObjectDir();

  // Fetch existing gallery rows that are already in object storage
  const existingRows = await db
    .select({ src: materialLabGalleryTable.src })
    .from(materialLabGalleryTable);

  const existingObjectPaths = new Set(
    existingRows
      .map((r) => r.src)
      .filter((s) => s.startsWith("/objects/gallery/"))
  );

  console.log(
    `Found ${existingObjectPaths.size} already-migrated photo(s) in the database.`
  );

  let uploaded = 0;
  let skipped = 0;

  for (let i = 0; i < GALLERY_ORDER.length; i++) {
    const filename = GALLERY_ORDER[i];
    const objectEntityPath = `/objects/gallery/${filename}`;

    // Skip if this photo is already in the DB
    if (existingObjectPaths.has(objectEntityPath)) {
      console.log(`  [skip] ${filename} — already in database`);
      skipped++;
      continue;
    }

    // Build GCS paths
    const gcsPath = `${privateObjectDir}/gallery/${filename}`;
    const { bucketName, objectName } = parseObjectPath(gcsPath);
    const bucket = gcsClient.bucket(bucketName);
    const gcsFile = bucket.file(objectName);

    // Upload only if the object doesn't already exist in GCS
    const [exists] = await gcsFile.exists();
    if (!exists) {
      const localPath = join(GALLERY_DIR, filename);
      const fileBytes = readFileSync(localPath);
      await gcsFile.save(fileBytes, {
        metadata: { contentType: "image/jpeg" },
      });
      console.log(`  [upload] ${filename} → gs://${bucketName}/${objectName}`);
    } else {
      console.log(`  [gcs-exists] ${filename} — already in GCS, skipping upload`);
    }

    // Insert DB row
    await db.insert(materialLabGalleryTable).values({
      src: objectEntityPath,
      sortOrder: i,
    });
    console.log(`  [db] Inserted row for ${filename} (sortOrder=${i})`);

    uploaded++;
  }

  console.log(`\nDone. Uploaded: ${uploaded}, Skipped: ${skipped}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
