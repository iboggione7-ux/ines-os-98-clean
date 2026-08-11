#!/usr/bin/env node
/**
 * Integration test: sustainability experiment reorder with partial data.
 *
 * Tests the critical scenario where only some of the 4 slots have DB rows —
 * the reorder endpoint must upsert (not UPDATE) so empty slots also get their
 * sort_order persisted.
 *
 * Requires DATABASE_URL to be set. Runs a controlled set of SQL statements
 * inside a transaction that is rolled back at the end, so it is safe against
 * the real database.
 *
 * Usage:
 *   node scripts/test-sustainability-reorder.mjs
 *
 * Exit 0 = all assertions passed.
 * Exit 1 = at least one assertion failed.
 */

import pg from 'pg';

const { Client } = pg;

// ── helpers ───────────────────────────────────────────────────────────────────

let PASS = 0;
let FAIL = 0;

function green(s) { process.stdout.write(`\x1b[32m  ✓ ${s}\x1b[0m\n`); }
function red(s)   { process.stdout.write(`\x1b[31m  ✗ ${s}\x1b[0m\n`); }

function assert(label, condition) {
  if (condition) { green(label); PASS++; }
  else           { red(label);   FAIL++; }
}

function assertEqual(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    green(`${label}: ${JSON.stringify(actual)}`);
    PASS++;
  } else {
    red(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    FAIL++;
  }
}

// ── test logic ────────────────────────────────────────────────────────────────

/**
 * Simulates the PATCH /sustainability/experiments/reorder upsert logic
 * (same SQL the route runs), then runs the GET allSlots ordering query.
 * Returns slots sorted by sort_order.
 */
async function runReorder(client, orderItems) {
  for (const { slotIndex, sortOrder } of orderItems) {
    await client.query(
      `INSERT INTO sustainability_experiment (slot_index, sort_order, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (slot_index)
       DO UPDATE SET sort_order = EXCLUDED.sort_order, updated_at = EXCLUDED.updated_at`,
      [slotIndex, sortOrder],
    );
  }
}

async function fetchAllSlots(client) {
  const { rows } = await client.query(
    `SELECT slot_index AS "slotIndex", sort_order AS "sortOrder", src, title_es AS "titleEs"
     FROM sustainability_experiment
     ORDER BY sort_order ASC`,
  );
  return rows;
}

// ── main ──────────────────────────────────────────────────────────────────────

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set — cannot run integration test.');
    process.exit(1);
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  // Wrap everything in a transaction and roll back at the end so no test data persists.
  await client.query('BEGIN');
  // Isolate by removing any existing rows for the 4 experiment slots before testing.
  await client.query(
    `DELETE FROM sustainability_experiment WHERE slot_index BETWEEN 0 AND 3`,
  );

  try {
    // ── Test 1: partial data (only slots 0 and 2 have rows) ─────────────────
    console.log('\nTest 1: reorder with partial data (2 of 4 slots populated)');

    // Seed 2 rows with default sort_order matching slot_index
    await client.query(
      `INSERT INTO sustainability_experiment (slot_index, sort_order, src, updated_at)
       VALUES (0, 0, '/objects/exp-a.jpg', NOW()),
              (2, 2, '/objects/exp-c.jpg', NOW())`,
    );

    // Reorder: put slot 2 first (sortOrder=0), slot 0 second (sortOrder=1),
    // and assign sortOrders to the two empty slots 1 and 3 as well.
    await runReorder(client, [
      { slotIndex: 2, sortOrder: 0 },
      { slotIndex: 0, sortOrder: 1 },
      { slotIndex: 1, sortOrder: 2 },
      { slotIndex: 3, sortOrder: 3 },
    ]);

    const slots1 = await fetchAllSlots(client);

    // All 4 slots must now exist in the DB (upsert created rows for slots 1 and 3)
    assertEqual(
      'All 4 slots present after reorder',
      slots1.length,
      4,
    );

    // First slot should be slot 2 (sortOrder=0)
    assertEqual(
      'First slot is slotIndex 2 (sortOrder 0)',
      slots1[0]?.slotIndex,
      2,
    );

    // Second slot should be slot 0 (sortOrder=1)
    assertEqual(
      'Second slot is slotIndex 0 (sortOrder 1)',
      slots1[1]?.slotIndex,
      0,
    );

    // sort_order values must be unique (no ties)
    const sortOrders1 = slots1.map((r) => r.sortOrder);
    assertEqual(
      'All sortOrder values are unique',
      new Set(sortOrders1).size,
      4,
    );

    // ── Test 2: re-reorder — all slots populated, new order is stable ────────
    console.log('\nTest 2: re-reorder when all 4 slots exist');

    await runReorder(client, [
      { slotIndex: 3, sortOrder: 0 },
      { slotIndex: 1, sortOrder: 1 },
      { slotIndex: 0, sortOrder: 2 },
      { slotIndex: 2, sortOrder: 3 },
    ]);

    const slots2 = await fetchAllSlots(client);

    assertEqual('Still 4 rows after second reorder', slots2.length, 4);
    assertEqual('First slot is slotIndex 3', slots2[0]?.slotIndex, 3);
    assertEqual('Last slot is slotIndex 2',  slots2[3]?.slotIndex, 2);

    // ── Test 3: no-content slot retains correct position across fetch ─────────
    console.log('\nTest 3: empty slots (no src) appear in dragged position');

    // Slot 1 and 3 have no src (empty). After the second reorder they should
    // still appear in their assigned positions, not fall back to slotIndex order.
    assert(
      'Slot 3 (sortOrder=0) has no src and still appears first',
      slots2[0]?.slotIndex === 3 && slots2[0]?.src === null,
    );

  } finally {
    // Always roll back so test data never persists to the real database.
    await client.query('ROLLBACK');
    await client.end();
  }

  // ── Summary ──────────────────────────────────────────────────────────────────
  console.log('');
  if (FAIL === 0) {
    green(`All ${PASS} assertion(s) passed — reorder with partial data works correctly.`);
    process.exit(0);
  } else {
    red(`${FAIL} assertion(s) failed (${PASS} passed).`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
