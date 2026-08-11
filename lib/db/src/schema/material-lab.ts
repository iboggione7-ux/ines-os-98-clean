import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core';

/** One row per named material card (key = slug like 'kombucha', 'agar-agar', …). */
export const materialLabCardTable = pgTable('material_lab_card', {
  id: serial('id').primaryKey(),
  cardKey: text('card_key').notNull().unique(),
  src: text('src'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type InsertMaterialLabCard = typeof materialLabCardTable.$inferInsert;
export type MaterialLabCard = typeof materialLabCardTable.$inferSelect;

/** Gallery photos — ordered by sort_order ascending. */
export const materialLabGalleryTable = pgTable('material_lab_gallery', {
  id: serial('id').primaryKey(),
  src: text('src').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type InsertMaterialLabGallery = typeof materialLabGalleryTable.$inferInsert;
export type MaterialLabGallery = typeof materialLabGalleryTable.$inferSelect;
