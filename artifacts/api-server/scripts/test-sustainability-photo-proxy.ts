#!/usr/bin/env tsx
/**
 * Unit test: sustainability experiment photo proxy timeout behaviour.
 *
 * Tests the actual `createPhotoProxyHandler` factory exported by
 * `src/routes/sustainability.ts` — NOT a copy of the logic — so a future
 * refactor that breaks the real route will also fail these tests.
 *
 * The DB and storage dependencies are replaced with lightweight in-process
 * mocks; no database connection or object-storage bucket is required.
 *
 * Exit 0 = all assertions passed.
 * Exit 1 = at least one assertion failed.
 */

import { once } from "node:events";
import http from "node:http";

import express, { type RequestHandler } from "express";

// ── Import the REAL handler factory ──────────────────────────────────────────
import { createPhotoProxyHandler } from "../src/routes/sustainability.js";

// ── helpers ───────────────────────────────────────────────────────────────────

let PASS = 0;
let FAIL = 0;

function green(s: string) { process.stdout.write(`\x1b[32m  ✓ ${s}\x1b[0m\n`); }
function red(s: string)   { process.stdout.write(`\x1b[31m  ✗ ${s}\x1b[0m\n`); }

function assertEqual<T>(label: string, actual: T, expected: T) {
  if (actual === expected) {
    green(`${label}: ${actual}`);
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

/** Attach a no-op pino-like `log` object to every request so the handler can call req.log.*. */
const mockLog: RequestHandler = (req, _res, next) => {
  (req as any).log = { warn: () => {}, error: () => {}, info: () => {} };
  next();
};

/**
 * Create a minimal Express server that mounts the real handler at
 * `/experiments/:slot/photo` with injectable mock deps.
 */
function makeTestServer(
  deps: Parameters<typeof createPhotoProxyHandler>[0],
): http.Server {
  const app = express();
  app.use(mockLog);
  app.get("/experiments/:slot/photo", createPhotoProxyHandler(deps));
  return http.createServer(app);
}

/** Fetch JSON from a running server and return { status, body }. */
async function getJson(server: http.Server, path: string) {
  const { port } = server.address() as { port: number };
  const resp = await fetch(`http://127.0.0.1:${port}${path}`);
  const body = await resp.json().catch(() => null);
  return { status: resp.status, body };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

async function main() {

  // ── Test 1: storage exceeds timeout → handler returns 504 ─────────────────
  console.log("Test 1: storage timeout returns 504");

  const TIMEOUT_MS = 80; // Short enough for a fast test suite

  const server1 = makeTestServer({
    dbLookup: async () => ({ src: "/objects/experiment-0/photo.jpg" }),
    // storageFetch never resolves — simulates a storage hiccup
    storageFetch: () => new Promise<Response>(() => {}),
    timeoutMs: TIMEOUT_MS,
  });
  server1.listen(0, "127.0.0.1");
  await once(server1, "listening");

  try {
    const { status, body } = await getJson(server1, "/experiments/0/photo");
    assertEqual("status is 504", status, 504);
    assert("body has error key", typeof body?.error === "string");
    assert(
      "error message mentions storage or try again",
      /storage|try again/i.test(body?.error ?? ""),
    );
  } finally {
    server1.close();
    await once(server1, "close");
  }

  // ── Test 2: storage responds quickly → handler returns 200 ────────────────
  console.log("\nTest 2: fast storage returns 200");

  const server2 = makeTestServer({
    dbLookup: async () => ({ src: "/objects/experiment-0/photo.jpg" }),
    storageFetch: async () =>
      new Response(null, { status: 200, headers: new Headers() }),
    timeoutMs: TIMEOUT_MS,
  });
  server2.listen(0, "127.0.0.1");
  await once(server2, "listening");

  try {
    // Use fetch directly so we can check non-JSON 200 response
    const { port: p2 } = server2.address() as { port: number };
    const resp = await fetch(`http://127.0.0.1:${p2}/experiments/0/photo`);
    assertEqual("status is 200", resp.status, 200);
    assert(
      "Cache-Control header is set",
      resp.headers.get("cache-control")?.includes("max-age=300") ?? false,
    );
  } finally {
    server2.close();
    await once(server2, "close");
  }

  // ── Test 3: no DB row for the slot → handler returns 404 ──────────────────
  console.log("\nTest 3: missing photo row returns 404");

  const server3 = makeTestServer({
    dbLookup: async () => null,
    storageFetch: async () => new Response(null, { status: 200 }),
    timeoutMs: TIMEOUT_MS,
  });
  server3.listen(0, "127.0.0.1");
  await once(server3, "listening");

  try {
    const { status } = await getJson(server3, "/experiments/0/photo");
    assertEqual("status is 404", status, 404);
  } finally {
    server3.close();
    await once(server3, "close");
  }

  // ── Test 4: invalid slot index → handler returns 400 ──────────────────────
  console.log("\nTest 4: invalid slot index returns 400");

  const server4 = makeTestServer({
    dbLookup: async () => null,
    storageFetch: async () => new Response(null, { status: 200 }),
    timeoutMs: TIMEOUT_MS,
  });
  server4.listen(0, "127.0.0.1");
  await once(server4, "listening");

  try {
    const { status } = await getJson(server4, "/experiments/99/photo");
    assertEqual("status is 400 for out-of-range slot", status, 400);
  } finally {
    server4.close();
    await once(server4, "close");
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log("");
  if (FAIL === 0) {
    green(
      `All ${PASS} assertion(s) passed — photo proxy timeout path returns 504 correctly.`,
    );
    process.exit(0);
  } else {
    red(`${FAIL} assertion(s) failed (${PASS} passed).`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Unexpected error:", err);
  process.exit(1);
});
