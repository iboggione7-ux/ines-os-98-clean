import { pgTable, serial, text, timestamp, integer, uniqueIndex } from 'drizzle-orm/pg-core';

/**
 * Stores admin-edited caption overrides for the Behind the Seams gallery.
 * The `src` column matches the photo path from behind-the-seams.json
 * (e.g. `/gallery/behind-the-seams/photo-02.jpg`).
 * When a row exists for a src, its captions override the JSON defaults.
 */
export const behindTheSeamsCaptionsTable = pgTable('behind_the_seams_captions', {
  id: serial('id').primaryKey(),
  src: text('src').notNull().unique(),
  captionEs: text('caption_es'),
  captionEn: text('caption_en'),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertBehindTheSeamsCaption = typeof behindTheSeamsCaptionsTable.$inferInsert;
export type BehindTheSeamsCaption = typeof behindTheSeamsCaptionsTable.$inferSelect;

/**
 * Generic editorial metadata overrides, keyed by editorial project ID
 * (e.g. 'behind-the-seams', 'sostene-la-mirada', 'butterfly-top', …).
 * Any non-null column overrides the corresponding JSON field.
 */
export const editorialMetaTable = pgTable('editorial_meta', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(), // editorial project ID
  nameEs: text('name_es'),
  nameEn: text('name_en'),
  typeEs: text('type_es'),
  typeEn: text('type_en'),
  year: text('year'),
  descEs: text('desc_es'),
  descEn: text('desc_en'),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertEditorialMeta = typeof editorialMetaTable.$inferInsert;
export type EditorialMeta = typeof editorialMetaTable.$inferSelect;

/**
 * Stores admin-edited location and date overrides for the Travel gallery.
 * The `photoId` column matches the numeric id from the PHOTOS array in Travel.tsx.
 * When a row exists for a photoId, its fields override the hardcoded defaults.
 */
export const travelCaptionsTable = pgTable('travel_captions', {
  id: serial('id').primaryKey(),
  photoId: integer('photo_id').notNull().unique(),
  locationEs: text('location_es'),
  locationEn: text('location_en'),
  dateEs: text('date_es'),
  dateEn: text('date_en'),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertTravelCaption = typeof travelCaptionsTable.$inferInsert;
export type TravelCaption = typeof travelCaptionsTable.$inferSelect;

/**
 * Stores admin-edited credit value overrides for the Behind the Seams project.
 * Uses a fixed singleton row (key = 'behind-the-seams').
 * creditsJson is a JSON object mapping labelEn → override value string (or null to clear).
 * Credits not present in the object fall back to the static JSON defaults.
 */
export const behindTheSeamsCreditsTable = pgTable('behind_the_seams_credits', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(), // always 'behind-the-seams'
  creditsJson: text('credits_json').notNull().default('{}'), // Record<string, string | null>
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertBehindTheSeamsCredits = typeof behindTheSeamsCreditsTable.$inferInsert;
export type BehindTheSeamsCredits = typeof behindTheSeamsCreditsTable.$inferSelect;

/**
 * Generic editorial caption overrides, keyed by (project_id, src).
 * `projectId` is the editorial project ID (e.g. 'behind-the-seams', 'sostene-la-mirada').
 * `src` matches the photo path from the project's JSON file.
 * When a row exists for (projectId, src), its captions override the JSON defaults.
 * For 'behind-the-seams', the GET endpoint also falls back to behindTheSeamsCaptionsTable
 * when no row exists here yet (backward compat with pre-existing edits).
 */
export const editorialCaptionsTable = pgTable('editorial_captions', {
  id: serial('id').primaryKey(),
  projectId: text('project_id').notNull(),
  src: text('src').notNull(),
  captionEs: text('caption_es'),
  captionEn: text('caption_en'),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (t) => [
  uniqueIndex('editorial_captions_project_id_src_unique').on(t.projectId, t.src),
]);

export type InsertEditorialCaption = typeof editorialCaptionsTable.$inferInsert;
export type EditorialCaption = typeof editorialCaptionsTable.$inferSelect;

/**
 * Generic editorial credits overrides, keyed by editorial project ID
 * (e.g. 'sostene-la-mirada', 'butterfly-top', 'hearts-vest', …).
 * creditsJson is a JSON object mapping labelEn → override value string (or null to clear).
 * For 'behind-the-seams', the API falls back to behindTheSeamsCreditsTable
 * if no row exists here yet (backward compat with pre-existing edits).
 */
export const editorialCreditsTable = pgTable('editorial_credits', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(), // editorial project ID
  creditsJson: text('credits_json').notNull().default('{}'), // Record<string, string | null>
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertEditorialCredits = typeof editorialCreditsTable.$inferInsert;
export type EditorialCredits = typeof editorialCreditsTable.$inferSelect;

/**
 * Stores admin-uploaded photos for any editorial project gallery.
 * `projectId` is the editorial project ID (e.g. 'sostene-la-mirada').
 * `src` is the object-storage path (e.g. /objects/…).
 * Rows are appended to the end of the project's gallery at runtime.
 */
export const editorialGalleryTable = pgTable('editorial_gallery', {
  id: serial('id').primaryKey(),
  projectId: text('project_id').notNull(),
  src: text('src').notNull(),          // object-storage path
  captionEs: text('caption_es'),       // Spanish caption (optional)
  captionEn: text('caption_en'),       // English caption (optional)
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type InsertEditorialGallery = typeof editorialGalleryTable.$inferInsert;
export type EditorialGallery = typeof editorialGalleryTable.$inferSelect;

/**
 * Stores the set of JSON-backed gallery photos that have been hidden (soft-deleted)
 * by the admin. A row for (projectId, src) means that photo is excluded from the
 * public gallery. Unlike editorialGalleryTable (uploaded photos), these rows do NOT
 * delete any file — they just suppress a photo that lives in the static JSON data.
 */
export const editorialHiddenPhotoTable = pgTable('editorial_hidden_photo', {
  id: serial('id').primaryKey(),
  projectId: text('project_id').notNull(),
  src: text('src').notNull(),
  hiddenAt: timestamp('hidden_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('editorial_hidden_photo_project_src_unique').on(t.projectId, t.src),
]);

export type InsertEditorialHiddenPhoto = typeof editorialHiddenPhotoTable.$inferInsert;
export type EditorialHiddenPhoto = typeof editorialHiddenPhotoTable.$inferSelect;
