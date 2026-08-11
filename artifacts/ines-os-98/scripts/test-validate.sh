#!/usr/bin/env bash
# test-validate.sh
#
# Confirms that validate-data.mjs exits 1 and emits the right error messages
# when given broken JSON files. Cleans up all temp fixtures afterwards.
#
# Exit 0 = all assertions passed.
# Exit 1 = at least one assertion failed.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DATA_DIR="$SCRIPT_DIR/../src/data"
VALIDATOR="$SCRIPT_DIR/validate-data.mjs"
PASS=0
FAIL=0

# ── helpers ──────────────────────────────────────────────────────────────────

green() { printf '\033[32m%s\033[0m\n' "$*"; }
red()   { printf '\033[31m%s\033[0m\n' "$*"; }

assert_exit_code() {
  local label="$1" expected="$2" actual="$3"
  if [ "$actual" -eq "$expected" ]; then
    green "  ✓ $label: exit code $actual (expected $expected)"
    PASS=$((PASS + 1))
  else
    red "  ✗ $label: exit code $actual (expected $expected)"
    FAIL=$((FAIL + 1))
  fi
}

assert_output_contains() {
  local label="$1" needle="$2" haystack="$3"
  if echo "$haystack" | grep -qF "$needle"; then
    green "  ✓ $label: output contains \"$needle\""
    PASS=$((PASS + 1))
  else
    red "  ✗ $label: output does NOT contain \"$needle\""
    red "    --- actual output ---"
    echo "$haystack" | sed 's/^/    /'
    FAIL=$((FAIL + 1))
  fi
}

# Run the validator and capture both output and exit code safely.
# Usage: run_validator; then check $RUN_OUTPUT and $RUN_EXIT
run_validator() {
  set +e
  RUN_OUTPUT=$(node "$VALIDATOR" 2>&1)
  RUN_EXIT=$?
  set -e
}

# ── fixtures ─────────────────────────────────────────────────────────────────

BROKEN_SYNTAX_FILE="$DATA_DIR/_test_broken_syntax.json"
BROKEN_SCHEMA_FILE="$DATA_DIR/_test_broken_schema.json"

cleanup() {
  rm -f "$BROKEN_SYNTAX_FILE" "$BROKEN_SCHEMA_FILE"
}
trap cleanup EXIT

# ── Test 1: syntactically invalid JSON (parse error) ─────────────────────────

printf '%s\n' "Test 1: syntactically invalid JSON triggers exit 1"

# Write only the broken file (remove schema file if leftover)
rm -f "$BROKEN_SCHEMA_FILE"
cat > "$BROKEN_SYNTAX_FILE" <<'EOF'
{ "id": "test", "this is": INVALID JSON }
EOF

run_validator

assert_exit_code "syntax-error exit code" 1 "$RUN_EXIT"
assert_output_contains "syntax-error message" "JSON parse error" "$RUN_OUTPUT"

# ── Test 2: valid JSON but fails schema (missing required fields) ─────────────

printf '%s\n' "Test 2: schema-invalid JSON triggers exit 1"

# Remove the previous fixture, add the schema-broken one
rm -f "$BROKEN_SYNTAX_FILE"
cat > "$BROKEN_SCHEMA_FILE" <<'EOF'
{
  "id": "test-project",
  "emoji": "🧵",
  "nameEs": "Proyecto de prueba"
}
EOF

run_validator

assert_exit_code "schema-error exit code" 1 "$RUN_EXIT"
# The validator reports missing required properties; check for a known one
assert_output_contains "schema-error missing field" "missing required property" "$RUN_OUTPUT"

# ── Summary ──────────────────────────────────────────────────────────────────

echo ""
if [ "$FAIL" -eq 0 ]; then
  green "✓ All $PASS assertion(s) passed — validate-data.mjs correctly rejects broken files."
else
  red "✗ $FAIL assertion(s) failed ($PASS passed)."
  exit 1
fi

# ── Vitest component tests ────────────────────────────────────────────────────
echo ""
printf '%s\n' "Running Vitest component tests…"
pnpm --filter @workspace/ines-os-98 exec vitest run --reporter=verbose 2>&1
VITEST_EXIT=$?
if [ "$VITEST_EXIT" -ne 0 ]; then
  red "✗ Vitest tests failed (exit $VITEST_EXIT)."
  exit 1
fi
green "✓ Vitest tests passed."
