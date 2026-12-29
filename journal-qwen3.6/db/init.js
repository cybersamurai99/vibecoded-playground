const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || './data/journal.db';

const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.function('regexp', (regex, text) => {
  if (!text) return 0;
  try {
    let flags = 'g';
    let pattern = regex;
    if (pattern.includes('(?i)')) {
      flags += 'i';
      pattern = pattern.replace('(?i)', '');
    }
    const re = new RegExp(pattern, flags);
    return re.test(text) ? 1 : 0;
  } catch {
    return 0;
  }
});

db.exec(`
  CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    content TEXT NOT NULL DEFAULT '',
    entry_type TEXT NOT NULL DEFAULT 'journal' CHECK(entry_type IN ('journal', 'dream')),
    created_at DATETIME NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    tags TEXT NOT NULL DEFAULT '[]'
  )
`);

// One-time normalization: older rows were stored as naive UTC
// ('YYYY-MM-DD HH:MM:SS'). Convert to ISO-8601 UTC with 'Z' so all
// timestamps are unambiguous and sort/parse correctly.
db.exec(`
  UPDATE entries
  SET created_at = replace(created_at, ' ', 'T') || 'Z'
  WHERE length(created_at) = 19
`);

module.exports = db;
