import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core';

export const catGalleryTable = pgTable('cat_gallery', {
  id: serial('id').primaryKey(),
  src: text('src').notNull(),
  caption: text('caption').notNull(),
  captionEn: text('caption_en'),
  date: text('date'),
  dateEn: text('date_en'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertCatGallery = typeof catGalleryTable.$inferInsert;
export type CatGallery = typeof catGalleryTable.$inferSelect;
