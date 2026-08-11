import { pgTable, serial, text, timestamp, integer, boolean } from 'drizzle-orm/pg-core';

/**
 * Stores all travel gallery photos — both the static hardcoded ones (seeded
 * from travel-photos.json on startup) and admin-uploaded ones.
 *
 * isStatic = true  → seeded from travel-photos.json; cannot be deleted;
 *                     src is a public static path like /travel/travel-39.jpg.
 * isStatic = false → uploaded by admin via the upload flow;
 *                     src is an object-storage path like /objects/…
 *
 * All photos share the same sortOrder so Inés can interleave them freely.
 */
export const travelGalleryTable = pgTable('travel_gallery', {
  id: serial('id').primaryKey(),
  src: text('src').notNull(),       // static path or object-storage path
  locationEs: text('location_es'),  // Spanish location label
  locationEn: text('location_en'),  // English location label
  dateEs: text('date_es'),          // Spanish date string
  dateEn: text('date_en'),          // English date string
  sortOrder: integer('sort_order').notNull().default(0),
  isStatic: boolean('is_static').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type InsertTravelGallery = typeof travelGalleryTable.$inferInsert;
export type TravelGallery = typeof travelGalleryTable.$inferSelect;
