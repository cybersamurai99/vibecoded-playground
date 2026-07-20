const betterSqlite3 = require('better-sqlite3');
const path = require('path');

// Path to the SQLite database file within the container's data directory
const dbPath = path.join(__dirname, '../data/notes.db');
let db;

/**
 * Initializes and returns the database connection.
 * Sets up the necessary tables if they don't exist.
 */
function initializeDatabase() {
  // Open the database connection. If it doesn't exist, it will be created.
  if (db) {
    return db; // Already initialized
  }

  console.log("Connecting to SQLite database at:", dbPath);
  try {
    // better-sqlite3 handles creating the file if it does not exist.
    db = betterSqlite3(dbPath, { verbose: (msg) => console.log("[SQLite]:", msg) });

    console.log("Running database migrations...");

    // 1. Notes Table Schema
    db.exec(`
      CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT DEFAULT '',
        content TEXT DEFAULT JSON, -- Storing TipTap JSON content
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Tags Table Schema
    db.exec(`
      CREATE TABLE IF NOT EXISTS tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL
      );
    `);

    // 3. Note-Tags Junction Table Schema
    db.exec(`
      CREATE TABLE IF NOT EXISTS note_tags (
        note_id INTEGER NOT NULL,
        tag_id INTEGER NOT NULL,
        PRIMARY KEY (note_id, tag_id),
        FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE,
        FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
      );
    `);

    console.log("Database initialized and schema checked successfully.");
  } catch (error) {
    console.error("FATAL: Could not initialize database:", error.message);
    process.exit(1);
  }

  return db;
}

/**
 * Helper function to get the database instance.
 */
function getDb() {
    if (!db) {
        return initializeDatabase();
    }
    return db;
}

module.exports = {
    getDb,
    initializeDatabase // Exporting for direct testing if needed
};