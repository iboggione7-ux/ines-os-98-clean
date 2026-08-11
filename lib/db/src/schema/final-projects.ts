import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core';

/**
 * Stores PDF page images for Final Projects (Silueta, Visagismo, Cata, etc.).
 * `projectSlug` is a URL-safe identifier (e.g. "silueta", "visagismo").
 * `src` holds the normalised object storage path (e.g. `/objects/uploads/uuid`).
 */
export const finalProjectPageTable = pgTable('final_project_page', {
  id: serial('id').primaryKey(),
  projectSlug: text('project_slug').notNull(),
  pageIndex: integer('page_index').notNull(),
  src: text('src').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertFinalProjectPage = typeof finalProjectPageTable.$inferInsert;
export type FinalProjectPage = typeof finalProjectPageTable.$inferSelect;
