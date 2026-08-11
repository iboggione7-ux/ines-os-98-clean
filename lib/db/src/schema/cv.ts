import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core';

/**
 * Stores CV page images produced by converting an uploaded PDF via pdftoppm.
 * `lang` is 'es' or 'en'.
 * `src` holds the normalised object storage path (e.g. `/objects/uploads/uuid`).
 */
export const cvPageTable = pgTable('cv_page', {
  id: serial('id').primaryKey(),
  lang: text('lang').notNull(),
  pageIndex: integer('page_index').notNull(),
  src: text('src').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertCvPage = typeof cvPageTable.$inferInsert;
export type CvPage = typeof cvPageTable.$inferSelect;
