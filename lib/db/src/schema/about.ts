import { pgTable, serial, text, timestamp, integer, primaryKey } from 'drizzle-orm/pg-core';

/**
 * Singleton table — at most one row (id=1).
 * GET reads it; PUT upserts it.
 */
export const aboutBioTable = pgTable('about_bio', {
  id: serial('id').primaryKey(),
  bioEs: text('bio_es'),
  bioEn: text('bio_en'),
  messengerReplyEs: text('messenger_reply_es'),
  messengerReplyEn: text('messenger_reply_en'),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertAboutBio = typeof aboutBioTable.$inferInsert;
export type AboutBio = typeof aboutBioTable.$inferSelect;

/**
 * Favorites inspiration board — one row per (section, slotIndex) pair.
 * Five sections × 4 slots = 20 possible rows.
 * Rows only exist when a photo has been uploaded; empty slots have no row.
 */
export const favoritesBoardTable = pgTable(
  'favorites_board',
  {
    section: text('section').notNull(),
    slotIndex: integer('slot_index').notNull(),
    objectPath: text('object_path').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.section, t.slotIndex] })],
);

export type InsertFavoritesBoard = typeof favoritesBoardTable.$inferInsert;
export type FavoritesBoard = typeof favoritesBoardTable.$inferSelect;
