import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core';

export const sketchbookPageTable = pgTable('sketchbook_page', {
  id: serial('id').primaryKey(),
  src: text('src').notNull(),
  chapter: text('chapter'),
  captionEs: text('caption_es'),
  captionEn: text('caption_en'),
  annotationEs: text('annotation_es'),
  annotationEn: text('annotation_en'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertSketchbookPage = typeof sketchbookPageTable.$inferInsert;
export type SketchbookPage = typeof sketchbookPageTable.$inferSelect;
