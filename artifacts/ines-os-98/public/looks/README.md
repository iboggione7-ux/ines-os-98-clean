# Looks Board — Image Store

All images for the **Looks** inspiration board live in this folder.

---

## Naming convention

```
{person-name-kebab-case}-{event-or-context-kebab-case}.jpg
```

Examples that follow this pattern already:

| File | Subject | Context |
|------|---------|---------|
| `ariana-grande-met-gala-performance-2024.jpg` | Ariana Grande | Met Gala performance 2024 |
| `lady-gaga-met-gala-2019.jpg` | Lady Gaga | Met Gala 2019 |
| `miss-sohee-hc-ss24.jpg` | Miss Sohee | Haute Couture SS24 |

Rules:
- All **lowercase**, words separated by **hyphens** only (no spaces, underscores, or special characters).
- Use the person's common name, not their full birth name.
- Keep the context short: event + year is enough.
- If the same person has multiple looks, append `-2`, `-3`, … before the extension (e.g. `miss-sohee-hc-ss24-2.jpg`).
- Preferred format: **JPEG** (`.jpg`). PNG is fine for transparent or illustration-style images.

---

## Adding a new look

1. **Drop the image** into this folder using the naming convention above.

2. **Open** `artifacts/ines-os-98/src/components/windows/loves/LooksInspiration.tsx`.

3. **Append one entry** to the `LOOKS` array (order = display order, newest last is the convention):

```ts
{
  img: '/looks/filename.jpg',   // path relative to public/
  nameEs: 'Nombre del artista', // Spanish display name
  nameEn: 'Artist Name',        // English display name
  detailEs: 'Evento · Marca · Año',   // optional Spanish caption
  detailEn: 'Event · Brand · Year',   // optional English caption
},
```

4. Save. The dev server hot-reloads automatically — check the Looks window to confirm the new card appears.

---

## Removing or replacing a look

- Delete the entry from the `LOOKS` array.
- Optionally remove the image file if it is no longer referenced anywhere.
- Do **not** change the `img` path of an existing entry unless you also rename/move the file — a broken path shows a faded placeholder.

---

## Notes for agents

- The `img` path must start with `/looks/` (served from this public folder).
- `detailEs` / `detailEn` are optional but recommended; omit them only if truly unknown.
- The grid renders in insertion order; the lightbox viewer also navigates in that order.
- Images display at a 3:4 (portrait) aspect ratio cropped from the top — prefer portrait shots, or images where the subject is centred in the top two-thirds.
