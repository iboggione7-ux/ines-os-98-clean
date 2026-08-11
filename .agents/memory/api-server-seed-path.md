---
name: API server file paths — process.cwd() vs import.meta.url
description: process.cwd() in the API server is artifacts/api-server/, NOT workspace root
---

## The rule
When running `pnpm run start` from `artifacts/api-server/`, `process.cwd()` = `/home/runner/workspace/artifacts/api-server/`.

To reach workspace root from code inside the API server bundle (`dist/index.mjs`):
```typescript
import { fileURLToPath } from "url";
import { dirname, join } from "path";
const __dirname = dirname(fileURLToPath(import.meta.url)); // = .../artifacts/api-server/dist
const workspaceRoot = join(__dirname, "..", "..", ".."); // 3 levels up
```

**Why:** esbuild bundles everything into `dist/index.mjs`; `import.meta.url` in the bundle refers to that file, so `__dirname` = `dist/`. Three `..` hops reach workspace root.

## How to apply
Use this pattern any time the API server needs to read a file from the broader workspace (e.g. seeding from a public/ JSON file in another artifact).
