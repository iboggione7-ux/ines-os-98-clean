#!/usr/bin/env tsx
/**
 * Unit + integration tests: sustainability experiment PATCH route.
 *
 * Tests the exported `patchValue` helper and the `createPatchHandler` factory
 * from `src/routes/sustainability.ts` — NOT copies of the logic — so future
 * refactors that break the real route will also fail here.
 *
 * No database connection or object-storage bucket is required; all DB I/O is
 * replaced with lightweight in-process mocks.
 *
 * Exit 0 = all assertions passed.
 * Exit 1 = at least one assertion failed.
 *
 * UI behaviour checklist (tested by hand in the BTS mobile app):
 *   ✓ The x-circle clear button appears next to a field ONLY when it has content
 *     (the conditional `{field.trim() !== '' && <Pressable …>}` in edit-experiment.tsx)
 *   ✓ Tapping the clear button sets the field state to '' (empty string)
 *   ✓ The button disappears immediately after tapping because the condition is
 *     re-evaluated on each render against the new empty state
 *   ✓ Saving after a clear sends '' for that field, which the API maps to NULL
 *   ✓ Fields that were never touched are still sent (all four always sent), so
 *     their existing values are preserved — not wiped — by the PATCH
 */

import { once } from "node:events";
import http from "node:http";

import express, { type RequestHandler } from "express";

// ── Import the REAL exports under test ───────────────────────────────────────
import {
  patchValue,
  createPatchHandler,
  type PatchHandlerDeps,
  type SlotData,
} from "../src/routes/sustainability.js";

// ── helpers ───────────────────────────────────────────────────────────────────

let PASS = 0;
let FAIL = 0;

function green(s: string) { process.stdout.write(`\x1b[32m  ✓ ${s}\x1b[0m\n`); }
function red(s: string)   { process.stdout.write(`\x1b[31m  ✗ ${s}\x1b[0m\n`); }

function assertEqual<T>(label: string, actual: T, expected: T) {
  if (actual === expected) {
    green(`${label}: ${JSON.stringify(actual)}`);
    PASS++;
  } else {
    red(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    FAIL++;
  }
}

function assert(label: string, condition: boolean) {
  if (condition) { green(label); PASS++; }
  else           { red(label);   FAIL++; }
}

/** Attach a no-op pino-like `log` object to every request. */
const mockLog: RequestHandler = (req, _res, next) => {
  (req as any).log = { warn: () => {}, error: () => {}, info: () => {} };
  next();
};

/**
 * Minimal Express server that mounts the real createPatchHandler at
 * `/experiments/:slot` with injectable mock deps.
 */
function makeTestServer(deps: PatchHandlerDeps): http.Server {
  const app = express();
  app.use(express.json());
  app.use(mockLog);
  app.patch("/experiments/:slot", createPatchHandler(deps));
  return http.createServer(app);
}

interface JsonResponse {
  status: number;
  body: unknown;
}

async function patchJson(
  server: http.Server,
  path: string,
  body: unknown,
): Promise<JsonResponse> {
  const { port } = server.address() as { port: number };
  const resp = await fetch(`http://127.0.0.1:${port}${path}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await resp.json().catch(() => null);
  return { status: resp.status, body: json };
}

// ── Section 1: patchValue unit tests ─────────────────────────────────────────

console.log("── Section 1: patchValue unit tests ────────────────────────────────");

// undefined → undefined (field absent from payload)
assertEqual("patchValue(undefined) → undefined", patchValue(undefined), undefined);

// empty string → null (clear the column)
assertEqual('patchValue("") → null', patchValue(""), null);

// whitespace-only → null (treated as clear)
assertEqual('patchValue("   ") → null', patchValue("   "), null);

// non-empty string → trimmed string
assertEqual('patchValue("hello") → "hello"', patchValue("hello"), "hello");

// string with surrounding whitespace → trimmed
assertEqual('patchValue("  hi  ") → "hi"', patchValue("  hi  "), "hi");

// ── Section 2: PATCH HTTP endpoint integration tests ─────────────────────────

console.log("\n── Section 2: PATCH HTTP endpoint integration tests ─────────────────");

// ── Test 1: empty string → dbUpsert receives null for that field ──────────────
console.log("\nTest 1: empty string field → NULL in DB (clear)");

let capturedFields1: Parameters<PatchHandlerDeps["dbUpsert"]>[1] | null = null;

const stubSlot: SlotData = {
  slotIndex: 0,
  sortOrder: 0,
  src: null,
  titleEs: null,
  titleEn: null,
  descEs: null,
  descEn: null,
  updatedAt: null,
};

const server1 = makeTestServer({
  dbUpsert: async (slotIndex, fields) => {
    capturedFields1 = fields;
    return { ...stubSlot, slotIndex, ...fields };
  },
});
server1.listen(0, "127.0.0.1");
await once(server1, "listening");

try {
  const { status, body } = await patchJson(server1, "/experiments/0", {
    titleEs: "",
    titleEn: "Starch bioplastic",
    descEs: "",
    descEn: "",
  });
  assertEqual("status is 200", status, 200);
  assert("dbUpsert was called", capturedFields1 !== null);
  assert(
    "titleEs key present in fields",
    capturedFields1 !== null && "titleEs" in capturedFields1,
  );
  assertEqual(
    "empty titleEs → null",
    capturedFields1 !== null ? (capturedFields1 as any).titleEs : "MISSING",
    null,
  );
  assertEqual(
    "non-empty titleEn → trimmed string",
    capturedFields1 !== null ? (capturedFields1 as any).titleEn : "MISSING",
    "Starch bioplastic",
  );
  assert(
    "descEs key present in fields",
    capturedFields1 !== null && "descEs" in capturedFields1,
  );
  assertEqual(
    "empty descEs → null",
    capturedFields1 !== null ? (capturedFields1 as any).descEs : "MISSING",
    null,
  );
  assert(
    "descEn key present in fields",
    capturedFields1 !== null && "descEn" in capturedFields1,
  );
  assertEqual(
    "empty descEn → null",
    capturedFields1 !== null ? (capturedFields1 as any).descEn : "MISSING",
    null,
  );
  assert(
    "response body has slotIndex",
    (body as any)?.slotIndex === 0,
  );
} finally {
  server1.close();
  await once(server1, "close");
}

// ── Test 2: omitted field → NOT present in fields object ─────────────────────
console.log("\nTest 2: omitted field → column left untouched (key absent from fields)");

let capturedFields2: Parameters<PatchHandlerDeps["dbUpsert"]>[1] | null = null;

const server2 = makeTestServer({
  dbUpsert: async (slotIndex, fields) => {
    capturedFields2 = fields;
    return { ...stubSlot, slotIndex };
  },
});
server2.listen(0, "127.0.0.1");
await once(server2, "listening");

try {
  // Send only titleEn — other fields are absent from the payload
  const { status } = await patchJson(server2, "/experiments/1", {
    titleEn: "Cotton waste upcycling",
  });
  assertEqual("status is 200", status, 200);
  assert("dbUpsert was called", capturedFields2 !== null);
  assert(
    "titleEs key absent (column untouched)",
    !("titleEs" in (capturedFields2 as any)),
  );
  assertEqual(
    "titleEn present with value",
    (capturedFields2 as any)?.titleEn ?? "NOT_SET",
    "Cotton waste upcycling",
  );
  assert(
    "descEs key absent (column untouched)",
    !("descEs" in (capturedFields2 as any)),
  );
  assert(
    "descEn key absent (column untouched)",
    !("descEn" in (capturedFields2 as any)),
  );
} finally {
  server2.close();
  await once(server2, "close");
}

// ── Test 3: non-empty string → stored as-is (trimmed) ────────────────────────
console.log("\nTest 3: non-empty string → stored as trimmed value");

let capturedFields3: Parameters<PatchHandlerDeps["dbUpsert"]>[1] | null = null;

const server3 = makeTestServer({
  dbUpsert: async (slotIndex, fields) => {
    capturedFields3 = fields;
    return { ...stubSlot, slotIndex, ...fields };
  },
});
server3.listen(0, "127.0.0.1");
await once(server3, "listening");

try {
  const { status } = await patchJson(server3, "/experiments/2", {
    titleEs: "  Bioplástico de almidón  ",
    titleEn: "Starch bioplastic",
    descEs:  "  Experimento con almidón de maíz.  ",
    descEn:  "Experiment using corn starch.",
  });
  assertEqual("status is 200", status, 200);
  assertEqual(
    "titleEs trimmed",
    (capturedFields3 as any)?.titleEs,
    "Bioplástico de almidón",
  );
  assertEqual(
    "titleEn stored as-is",
    (capturedFields3 as any)?.titleEn,
    "Starch bioplastic",
  );
  assertEqual(
    "descEs trimmed",
    (capturedFields3 as any)?.descEs,
    "Experimento con almidón de maíz.",
  );
  assertEqual(
    "descEn stored as-is",
    (capturedFields3 as any)?.descEn,
    "Experiment using corn starch.",
  );
} finally {
  server3.close();
  await once(server3, "close");
}

// ── Test 4: invalid slot index → 400 ─────────────────────────────────────────
console.log("\nTest 4: out-of-range slot index → 400");

const server4 = makeTestServer({
  dbUpsert: async () => stubSlot,
});
server4.listen(0, "127.0.0.1");
await once(server4, "listening");

try {
  const { status } = await patchJson(server4, "/experiments/99", { titleEs: "x" });
  assertEqual("status is 400 for slot 99", status, 400);

  const { status: statusNeg } = await patchJson(server4, "/experiments/-1", { titleEs: "x" });
  assertEqual("status is 400 for slot -1", statusNeg, 400);
} finally {
  server4.close();
  await once(server4, "close");
}

// ── Test 5: DB error → 500 ────────────────────────────────────────────────────
console.log("\nTest 5: DB error → 500 with error body");

const server5 = makeTestServer({
  dbUpsert: async () => { throw new Error("connection refused"); },
});
server5.listen(0, "127.0.0.1");
await once(server5, "listening");

try {
  const { status, body } = await patchJson(server5, "/experiments/0", { titleEs: "x" });
  assertEqual("status is 500", status, 500);
  assert("body has error key", typeof (body as any)?.error === "string");
} finally {
  server5.close();
  await once(server5, "close");
}

// ── Summary ───────────────────────────────────────────────────────────────────

console.log("");
if (FAIL === 0) {
  green(`All ${PASS} assertion(s) passed — patchValue and PATCH handler behave correctly.`);
  process.exit(0);
} else {
  red(`${FAIL} assertion(s) failed (${PASS} passed).`);
  process.exit(1);
}
