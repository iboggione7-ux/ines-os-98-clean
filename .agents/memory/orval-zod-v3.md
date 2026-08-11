---
name: Orval v8.23 generates Zod v4 syntax — project uses Zod v3
description: OpenAPI spec must avoid certain types or orval generates incompatible Zod code
---

## The rule
`orval@8.23` generates Zod v4 methods (`zod.email()`, `zod.url()`, `zod.int()`) for:
- `format: email` → `zod.email()` (Zod v4 only)
- `format: uri` → `zod.url()` (Zod v4 only)
- `type: integer` → `zod.int()` (Zod v4 only)

**Why:** `zod@3.25.76` (the catalog version) is Zod v3 API. These methods don't exist.

## How to apply
In `lib/api-spec/openapi.yaml`:
- Replace `format: email` with plain `type: string`
- Replace `format: uri` with plain `type: string`
- Replace `type: integer` with `type: number`

After any openapi.yaml change, run: `pnpm --filter @workspace/api-spec run codegen`
