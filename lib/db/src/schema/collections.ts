import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core';

/**
 * One row per collection (e.g. "J-Hope Collection", "Tango Collection").
 * The id is a text slug (e.g. "jhope", "tango-libre") for stable URLs.
 */
export const collectionTable = pgTable('collection', {
  id:          text('id').primaryKey(),
  nameEn:      text('name_en').notNull(),
  nameEs:      text('name_es').notNull(),
  year:        text('year'),
  cover:       text('cover'),
  descEn:      text('desc_en'),
  descEs:      text('desc_es'),
  editorialId: text('editorial_id'),
  sortOrder:   integer('sort_order').notNull().default(0),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type InsertCollection = typeof collectionTable.$inferInsert;
export type Collection = typeof collectionTable.$inferSelect;

/**
 * One row per section within a collection (concept, design-process, process,
 * garments, editorial). Ordered by sort_order ascending.
 */
export const collectionSectionTable = pgTable('collection_section', {
  id:           serial('id').primaryKey(),
  collectionId: text('collection_id').notNull().references(() => collectionTable.id, { onDelete: 'cascade' }),
  type:         text('type').notNull(),
  titleEn:      text('title_en').notNull(),
  titleEs:      text('title_es').notNull(),
  descEn:       text('desc_en'),
  descEs:       text('desc_es'),
  sortOrder:    integer('sort_order').notNull().default(0),
});

export type InsertCollectionSection = typeof collectionSectionTable.$inferInsert;
export type CollectionSection = typeof collectionSectionTable.$inferSelect;

/**
 * One row per image within a section.
 * Grouped images share a group_label and group_sort_order.
 * Ungrouped images have group_label = NULL.
 */
export const collectionSectionImageTable = pgTable('collection_section_image', {
  id:             serial('id').primaryKey(),
  sectionId:      integer('section_id').notNull().references(() => collectionSectionTable.id, { onDelete: 'cascade' }),
  src:            text('src').notNull(),
  groupLabel:     text('group_label'),
  groupSortOrder: integer('group_sort_order').notNull().default(0),
  sortOrder:      integer('sort_order').notNull().default(0),
  createdAt:      timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type InsertCollectionSectionImage = typeof collectionSectionImageTable.$inferInsert;
export type CollectionSectionImage = typeof collectionSectionImageTable.$inferSelect;
