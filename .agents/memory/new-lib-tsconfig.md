---
name: Adding a new composite lib — tsconfig requirements
description: New libs referenced in tsconfig.json "references" must meet two requirements
---

## The rule
1. The lib's `tsconfig.json` must have `"composite": true` in `compilerOptions`. Without it, `tsc --build` rejects the reference.
2. If the lib uses `import.meta.env` (Vite), add `"types": ["vite/client"]` to the lib's tsconfig `compilerOptions`.
3. Add the lib to BOTH the root `tsconfig.json` references AND the consuming artifact's `tsconfig.json` references.
4. The lib also needs a `package.json` `exports` pointing to `./src/index.ts` (workspace convention).

**Why:** TypeScript composite project references require `composite: true` to emit declaration files.

## How to apply
Checklist when copying a new lib from a skill template:
- [ ] Add `"composite": true` to tsconfig
- [ ] Add `"types": ["vite/client"]` if using import.meta.env
- [ ] Add `{ "path": "./lib/<name>" }` to root tsconfig.json references
- [ ] Add `{ "path": "../../lib/<name>" }` to artifact tsconfig.json references
- [ ] Run `pnpm install` to wire workspace symlink
