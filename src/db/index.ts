import 'server-only';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as schema from './schema';

/**
 * Ordered list of schema migrations. Each entry runs exactly once, tracked via
 * SQLite's `PRAGMA user_version`. To evolve the schema, APPEND a new entry —
 * never edit an existing one. Migrations run automatically on first DB access,
 * so there is no manual CLI step when deploying.
 */
const MIGRATIONS: string[] = [
  /* 1: initial schema */ `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
    color_hex TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    guest_count INTEGER,
    notes TEXT,
    allow_overlap INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    CHECK (end_date >= start_date)
  );
  CREATE INDEX bookings_dates ON bookings(start_date, end_date);
  CREATE TABLE invite_codes (
    code TEXT PRIMARY KEY,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    used_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  );
  CREATE TABLE supplies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    done_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL,
    done_at INTEGER
  );
  CREATE TABLE house_info (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    label TEXT NOT NULL,
    value TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  /* 2: dedicated checkout list, wifi/door_code kinds, checklist options */ `
  CREATE TABLE checkout_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    done_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    done_at INTEGER,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL
  );
  ALTER TABLE house_info ADD COLUMN kind TEXT NOT NULL DEFAULT 'custom';
  ALTER TABLE house_info ADD COLUMN is_checklist INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE house_info ADD COLUMN checked_lines TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE notes ADD COLUMN is_checklist INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE notes ADD COLUMN checked_lines TEXT NOT NULL DEFAULT '[]';
  `,
  /* 3: optional section headings on checkout items */ `
  ALTER TABLE checkout_items ADD COLUMN section TEXT NOT NULL DEFAULT '';
  `,
];

const DEFAULT_HOUSE_INFO: [string, string, 'wifi' | 'door_code' | 'custom'][] = [
  ['Wi-Fi', 'Network: \nPassword: ', 'wifi'],
  ['Door / lockbox code', '', 'door_code'],
  ['Trash & recycling day', '', 'custom'],
];

const DEFAULT_CHECKOUT_ITEMS = [
  'Strip beds & start laundry',
  'Run dishwasher',
  'Take out trash',
  'Lock all doors & windows',
  'Set thermostat',
];

function migrate(sqlite: Database.Database) {
  const current = sqlite.pragma('user_version', { simple: true }) as number;
  for (let v = current; v < MIGRATIONS.length; v++) {
    sqlite.transaction(() => {
      sqlite.exec(MIGRATIONS[v]);
      sqlite.pragma(`user_version = ${v + 1}`);
    })();
    console.log(`[db] applied migration ${v + 1}`);
  }

  // Seed values that must always exist.
  const now = Date.now();
  sqlite
    .prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES ('feed_token', ?)`)
    .run(randomUUID());
  const seeded = sqlite.prepare(`SELECT value FROM settings WHERE key = 'house_info_seeded'`).get();
  if (!seeded) {
    const insert = sqlite.prepare(
      `INSERT INTO house_info (label, value, kind, sort_order, updated_at) VALUES (?, ?, ?, ?, ?)`,
    );
    sqlite.transaction(() => {
      DEFAULT_HOUSE_INFO.forEach(([label, value, kind], i) => insert.run(label, value, kind, i, now));
      sqlite.prepare(`INSERT INTO settings (key, value) VALUES ('house_info_seeded', '1')`).run();
    })();
  }

  // Ensure dedicated Wi-Fi, Door code, and Checkout checklist exist (migrating legacy rows if present).
  const v2Migrated = sqlite.prepare(`SELECT value FROM settings WHERE key = 'dedicated_sections_v2'`).get();
  if (!v2Migrated) {
    sqlite.transaction(() => {
      // Tag existing Wi-Fi & Door code rows or create them if missing.
      const wifiRow = sqlite
        .prepare(`SELECT id FROM house_info WHERE kind = 'wifi' OR lower(label) IN ('wi-fi', 'wifi') LIMIT 1`)
        .get() as { id: number } | undefined;
      if (wifiRow) {
        sqlite.prepare(`UPDATE house_info SET kind = 'wifi' WHERE id = ?`).run(wifiRow.id);
      } else {
        sqlite
          .prepare(`INSERT INTO house_info (label, value, kind, sort_order, updated_at) VALUES ('Wi-Fi', 'Network: \nPassword: ', 'wifi', 0, ?)`)
          .run(now);
      }

      const doorRow = sqlite
        .prepare(`SELECT id FROM house_info WHERE kind = 'door_code' OR lower(label) LIKE '%door%' OR lower(label) LIKE '%lock%' LIMIT 1`)
        .get() as { id: number } | undefined;
      if (doorRow) {
        sqlite.prepare(`UPDATE house_info SET kind = 'door_code' WHERE id = ?`).run(doorRow.id);
      } else {
        sqlite
          .prepare(`INSERT INTO house_info (label, value, kind, sort_order, updated_at) VALUES ('Door / lockbox code', '', 'door_code', 1, ?)`)
          .run(now);
      }

      // Migrate legacy Checkout checklist row into checkout_items if checkout_items is empty.
      const existingCount = (sqlite.prepare(`SELECT COUNT(*) AS c FROM checkout_items`).get() as { c: number }).c;
      const legacyCheckout = sqlite
        .prepare(`SELECT id, value FROM house_info WHERE lower(label) LIKE '%checkout%' LIMIT 1`)
        .get() as { id: number; value: string } | undefined;
      if (existingCount === 0) {
        const lines = legacyCheckout?.value
          ? legacyCheckout.value
              .split(/\r?\n/)
              .map((l) => l.replace(/^\s*[-*•]\s*/, '').trim())
              .filter(Boolean)
          : DEFAULT_CHECKOUT_ITEMS;
        const itemsToSeed = lines.length > 0 ? lines : DEFAULT_CHECKOUT_ITEMS;
        const insertCheckout = sqlite.prepare(
          `INSERT INTO checkout_items (text, sort_order, created_at) VALUES (?, ?, ?)`,
        );
        itemsToSeed.forEach((text, i) => insertCheckout.run(text, i, now));
      }
      if (legacyCheckout) {
        sqlite.prepare(`DELETE FROM house_info WHERE id = ?`).run(legacyCheckout.id);
      }

      sqlite.prepare(`INSERT INTO settings (key, value) VALUES ('dedicated_sections_v2', '1')`).run();
    })();
  }
}

type DB = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

const globalForDb = globalThis as unknown as { __vhDb?: DB };

/** Lazily opens the database (never at build time) and runs pending migrations. */
export function getDb(): DB {
  if (globalForDb.__vhDb) return globalForDb.__vhDb;

  const file = process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'vacation-home.db');
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const sqlite = new Database(file);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');
  migrate(sqlite);

  const db = drizzle(sqlite, { schema }) as DB;
  globalForDb.__vhDb = db;
  return db;
}

export function getSetting(key: string): string | undefined {
  const row = getDb().$client.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value;
}

export function setSetting(key: string, value: string) {
  getDb()
    .$client.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    )
    .run(key, value);
}

export { schema };
