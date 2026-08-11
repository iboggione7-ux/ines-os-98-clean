/**
 * One-time migration: upload the 6 static J-Hope concept photos from
 * artifacts/ines-os-98/public/collections/jhope/concept/ into object storage
 * and update the collection_section_image rows to use /objects/ paths.
 *
 * Run from the workspace root:
 *   pnpm --filter @workspace/api-server run migrate:jhope-concept
 *
 * Idempotent: skips photos whose DB row already starts with /objects/,
 * and skips GCS upload when the object already exists.
 */

import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { Storage } from "@google-cloud/storage";
import { db, collectionSectionImageTable, collectionSectionTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

// ── Resolve workspace root ────────────────────────────────────────────────────
// Script is at artifacts/api-server/scripts/migrate-jhope-concept.ts
// __dirname = artifacts/api-server/scripts (when run via tsx)
const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = join(__dirname, "..", "..", "..");
const CONCEPT_DIR = join(
  WORKSPACE_ROOT,
  "artifacts",
  "ines-os-98",
  "public",
  "collections",
  "jhope",
  "concept"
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

// ── The 6 concept photos ──────────────────────────────────────────────────────
const CONCEPT_FILES = [
  "concept-01.png",
  "concept-02.png",
  "concept-03.png",
  "concept-04.png",
  "concept-05.png",
  "concept-06.png",
];

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const privateObjectDir = getPrivateObjectDir();

  // Find the jhope concept section ID
  const [section] = await db
    .select({ id: collectionSectionTable.id })
    .from(collectionSectionTable)
    .where(
      and(
        eq(collectionSectionTable.collectionId, "jhope"),
        eq(collectionSectionTable.type, "concept")
      )
    )
    .limit(1);

  if (!section) {
    console.error("Error: jhope/concept section not found in DB. Has the DB been seeded?");
    process.exit(1);
  }

  console.log(`Found jhope/concept section (id=${section.id}). Starting migration...\n`);

  let uploaded = 0;
  let skipped = 0;

  for (const filename of CONCEPT_FILES) {
    const staticSrc = `/collections/jhope/concept/${filename}`;
    const objectEntityPath = `/objects/collections/jhope/concept/${filename}`;

    // Fetch the DB row for this image
    const [row] = await db
      .select()
      .from(collectionSectionImageTable)
      .where(
        and(
          eq(collectionSectionImageTable.sectionId, section.id),
          eq(collectionSectionImageTable.src, staticSrc)
        )
      )
      .limit(1);

    if (!row) {
      // Check if it is already migrated (src is already an object path)
      const [migratedRow] = await db
        .select()
        .from(collectionSectionImageTable)
        .where(
          and(
            eq(collectionSectionImageTable.sectionId, section.id),
            eq(collectionSectionImageTable.src, objectEntityPath)
          )
        )
        .limit(1);

      if (migratedRow) {
        console.log(`  [skip] ${filename} — already migrated to object storage`);
        skipped++;
        continue;
      }

      console.warn(`  [warn] ${filename} — no DB row found with static src, skipping`);
      skipped++;
      continue;
    }

    // Build GCS paths
    const gcsPath = `${privateObjectDir}/collections/jhope/concept/${filename}`;
    const { bucketName, objectName } = parseObjectPath(gcsPath);
    const bucket = gcsClient.bucket(bucketName);
    const gcsFile = bucket.file(objectName);

    // Upload only if the object doesn't already exist in GCS
    const [exists] = await gcsFile.exists();
    if (!exists) {
      const localPath = join(CONCEPT_DIR, filename);
      const fileBytes = readFileSync(localPath);
      const contentType = "image/png";
      await gcsFile.save(fileBytes, { metadata: { contentType } });
      console.log(`  [upload] ${filename} → gs://${bucketName}/${objectName}`);
    } else {
      console.log(`  [gcs-exists] ${filename} — already in GCS, skipping upload`);
    }

    // Update the DB row to point to the object storage path
    await db
      .update(collectionSectionImageTable)
      .set({ src: objectEntityPath })
      .where(eq(collectionSectionImageTable.id, row.id));

    console.log(`  [db] Updated row id=${row.id}: ${staticSrc} → ${objectEntityPath}`);
    uploaded++;
  }

  console.log(`\nDone. Migrated: ${uploaded}, Skipped: ${skipped}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
