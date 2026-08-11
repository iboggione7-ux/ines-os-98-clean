import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core';

export const sustainabilityExperimentTable = pgTable('sustainability_experiment', {
  id: serial('id').primaryKey(),
  slotIndex: integer('slot_index').notNull().unique(),
  sortOrder: integer('sort_order').notNull().default(0),
  src: text('src'),
  titleEs: text('title_es'),
  titleEn: text('title_en'),
  descEs: text('desc_es'),
  descEn: text('desc_en'),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InsertSustainabilityExperiment = typeof sustainabilityExperimentTable.$inferInsert;
export type SustainabilityExperiment = typeof sustainabilityExperimentTable.$inferSelect;
