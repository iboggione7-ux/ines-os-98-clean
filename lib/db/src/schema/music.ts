import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core';

export const musicTracksTable = pgTable('music_tracks', {
  id: serial('id').primaryKey(),
  playlistKey: text('playlist_key').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  title: text('title').notNull(),
  artist: text('artist').notNull(),
  art: text('art').notNull().default(''),
  previewUrl: text('preview_url'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertMusicTrack = typeof musicTracksTable.$inferInsert;
export type MusicTrack = typeof musicTracksTable.$inferSelect;
