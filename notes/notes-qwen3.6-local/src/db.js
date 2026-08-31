const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'data', 'notes.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT DEFAULT '',
    content TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL
  );

  CREATE TABLE IF NOT EXISTS note_tags (
    note_id INTEGER NOT NULL,
    tag_id INTEGER NOT NULL,
    PRIMARY KEY (note_id, tag_id),
    FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
  );
`);

const getNoteById = db.prepare(`
  SELECT n.*,
    GROUP_CONCAT(t.id || ':' || t.name) as tags_raw
  FROM notes n
  LEFT JOIN note_tags nt ON n.id = nt.note_id
  LEFT JOIN tags t ON nt.tag_id = t.id
  WHERE n.id = ?
  GROUP BY n.id
`);

const insertNote = db.prepare(
  'INSERT INTO notes (title, content) VALUES (?, ?)'
);

const updateNote = db.prepare(
  'UPDATE notes SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
);

const deleteNote = db.prepare('DELETE FROM notes WHERE id = ?');

const getTags = db.prepare(`
  SELECT t.id, t.name, COUNT(nt.note_id) as note_count
  FROM tags t
  LEFT JOIN note_tags nt ON t.id = nt.tag_id
  GROUP BY t.id
  ORDER BY t.name
`);

const insertTag = db.prepare(
  'INSERT OR IGNORE INTO tags (name) VALUES (?)'
);

const getTagByName = db.prepare(
  'SELECT id FROM tags WHERE name = ?'
);

const addTagToNote = db.prepare(
  'INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)'
);

const removeTagFromNote = db.prepare(
  'DELETE FROM note_tags WHERE note_id = ? AND tag_id = ?'
);

const deleteTag = db.prepare('DELETE FROM tags WHERE id = ?');

const cleanupOrphanedTags = db.prepare(
  'DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags)'
);

function parseTags(tagsRaw) {
  if (!tagsRaw) return [];
  return tagsRaw.split(',').map(pair => {
    const [id, name] = pair.split(':');
    return { id: Number(id), name };
  });
}

function searchNotes(search, tagId) {
  let sql = `
    SELECT n.*,
      GROUP_CONCAT(t.id || ':' || t.name) as tags_raw
    FROM notes n
    LEFT JOIN note_tags nt ON n.id = nt.note_id
    LEFT JOIN tags t ON nt.tag_id = t.id
    WHERE 1=1
  `;
  const params = [];

  if (search) {
    sql += ' AND (n.title LIKE ? OR n.content LIKE ?)';
    const pattern = `%${search}%`;
    params.push(pattern, pattern);
  }

  if (tagId) {
    sql += ' AND nt.tag_id = ?';
    params.push(Number(tagId));
  }

  sql += ' GROUP BY n.id ORDER BY n.updated_at DESC';

  const stmt = db.prepare(sql);
  const rows = stmt.all(...params);
  return rows.map(row => ({
    ...row,
    tags: parseTags(row.tags_raw)
  }));
}

module.exports = {
  db,
  getNoteById,
  insertNote,
  updateNote,
  deleteNote,
  getTags,
  insertTag,
  getTagByName,
  addTagToNote,
  removeTagFromNote,
  deleteTag,
  cleanupOrphanedTags,
  searchNotes,
  parseTags
};
