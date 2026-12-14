import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['admin', 'member'] }).notNull().default('member'),
  colorHex: text('color_hex').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const bookings = sqliteTable('bookings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  // ISO calendar dates (YYYY-MM-DD). endDate is the check-out day.
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  guestCount: integer('guest_count'),
  notes: text('notes'),
  allowOverlap: integer('allow_overlap', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const inviteCodes = sqliteTable('invite_codes', {
  code: text('code').primaryKey(),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  usedBy: integer('used_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  usedAt: integer('used_at'),
});

export const supplies = sqliteTable('supplies', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  text: text('text').notNull(),
  done: integer('done', { mode: 'boolean' }).notNull().default(false),
  addedBy: integer('added_by').references(() => users.id, { onDelete: 'set null' }),
  doneBy: integer('done_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: integer('created_at').notNull(),
  doneAt: integer('done_at'),
});

export const checkoutItems = sqliteTable('checkout_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  section: text('section').notNull().default(''),
  text: text('text').notNull(),
  done: integer('done', { mode: 'boolean' }).notNull().default(false),
  doneBy: integer('done_by').references(() => users.id, { onDelete: 'set null' }),
  doneAt: integer('done_at'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: integer('created_at').notNull(),
});

export const houseInfo = sqliteTable('house_info', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  label: text('label').notNull(),
  value: text('value').notNull(),
  kind: text('kind', { enum: ['wifi', 'door_code', 'custom'] }).notNull().default('custom'),
  isChecklist: integer('is_checklist', { mode: 'boolean' }).notNull().default(false),
  checkedLines: text('checked_lines').notNull().default('[]'),
  sortOrder: integer('sort_order').notNull().default(0),
  updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: integer('updated_at').notNull(),
});

export const notes = sqliteTable('notes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  body: text('body').notNull(),
  isChecklist: integer('is_checklist', { mode: 'boolean' }).notNull().default(false),
  checkedLines: text('checked_lines').notNull().default('[]'),
  createdAt: integer('created_at').notNull(),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export type User = typeof users.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
