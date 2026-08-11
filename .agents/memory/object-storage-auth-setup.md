---
name: Object storage + Replit Auth setup
description: Both are wired in this project; key gotchas for future additions
---

## What's set up
- Object storage provisioned (bucket env vars in secrets)
- Replit Auth wired (sessions in PostgreSQL, OIDC via openid-client)
- `lib/replit-auth-web` and `lib/object-storage-web` copied and referenced
- Auth middleware in `artifacts/api-server/src/middlewares/authMiddleware.ts`
- Storage routes at `/api/storage/...`, auth routes at `/api/login`, `/api/callback`, `/api/logout`, `/api/auth/user`

## Why: Uppy v5 React override
Uppy v5 declares `react@>=19` as a peer dep. Add to root `package.json`:
```json
{ "pnpm": { "overrides": { "react": "19.1.0", "react-dom": "19.1.0" } } }
```
Use the literal version from the catalog, NOT `$react` (root has no direct react dep).

## How to apply
When adding any new lib that needs Vite types, add `"types": ["vite/client"]` to its tsconfig.
When adding object storage upload to a new component, use `useUpload` from `@workspace/object-storage-web` — no Uppy UI needed, just `uploadFile(file)`.
