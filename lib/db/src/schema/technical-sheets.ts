import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core';

/**
 * Stores files uploaded to the Technical Sheets window by the admin.
 * `folderId` matches one of the folder ids defined in the TechnicalSheets UI
 * ('tango', 'casimiro', 'future').
 * `src` holds the normalised object storage path (e.g. `/objects/uploads/uuid`).
 */
export const technicalSheetFilesTable = pgTable('technical_sheet_files', {
  id: serial('id').primaryKey(),
  folderId: text('folder_id').notNull(),
  name: text('name').notNull(),
  mimeType: text('mime_type').notNull(),
  src: text('src').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertTechnicalSheetFile = typeof technicalSheetFilesTable.$inferInsert;
export type TechnicalSheetFile = typeof technicalSheetFilesTable.$inferSelect;
