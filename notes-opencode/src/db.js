const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new Database(path.join(DATA_DIR, 'notes.db'));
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

  CREATE INDEX IF NOT EXISTS idx_notes_updated ON notes(updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_notes_title ON notes(title);
`);

const stmts = {
  getNotes: db.prepare(`
    SELECT n.id, n.title, n.content, n.created_at, n.updated_at,
      GROUP_CONCAT(DISTINCT t.id || ':' || t.name) as tags
    FROM notes n
    LEFT JOIN note_tags nt ON n.id = nt.note_id
    LEFT JOIN tags t ON nt.tag_id = t.id
    GROUP BY n.id
    ORDER BY n.updated_at DESC
  `),

  searchNotes: db.prepare(`
    SELECT n.id, n.title, n.content, n.created_at, n.updated_at,
      GROUP_CONCAT(DISTINCT t.id || ':' || t.name) as tags
    FROM notes n
    LEFT JOIN note_tags nt ON n.id = nt.note_id
    LEFT JOIN tags t ON nt.tag_id = t.id
    WHERE n.title LIKE ? OR n.content LIKE ?
    GROUP BY n.id
    ORDER BY n.updated_at DESC
  `),

  getNotesByTag: db.prepare(`
    SELECT n.id, n.title, n.content, n.created_at, n.updated_at,
      GROUP_CONCAT(DISTINCT t2.id || ':' || t2.name) as tags
    FROM notes n
    JOIN note_tags nt ON n.id = nt.note_id
    JOIN tags t ON nt.tag_id = t.id
    LEFT JOIN note_tags nt2 ON n.id = nt2.note_id
    LEFT JOIN tags t2 ON nt2.tag_id = t2.id
    WHERE t.name = ?
    GROUP BY n.id
    ORDER BY n.updated_at DESC
  `),

  searchNotesByTag: db.prepare(`
    SELECT n.id, n.title, n.content, n.created_at, n.updated_at,
      GROUP_CONCAT(DISTINCT t2.id || ':' || t2.name) as tags
    FROM notes n
    JOIN note_tags nt ON n.id = nt.note_id
    JOIN tags t ON nt.tag_id = t.id
    LEFT JOIN note_tags nt2 ON n.id = nt2.note_id
    LEFT JOIN tags t2 ON nt2.tag_id = t2.id
    WHERE t.name = ? AND (n.title LIKE ? OR n.content LIKE ?)
    GROUP BY n.id
    ORDER BY n.updated_at DESC
  `),

  getNote: db.prepare(`
    SELECT n.id, n.title, n.content, n.created_at, n.updated_at,
      GROUP_CONCAT(DISTINCT t.id || ':' || t.name) as tags
    FROM notes n
    LEFT JOIN note_tags nt ON n.id = nt.note_id
    LEFT JOIN tags t ON nt.tag_id = t.id
    WHERE n.id = ?
    GROUP BY n.id
  `),

  createNote: db.prepare(`
    INSERT INTO notes (title, content) VALUES (?, ?)
  `),

  updateNote: db.prepare(`
    UPDATE notes SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `),

  deleteNote: db.prepare(`DELETE FROM notes WHERE id = ?`),

  getTags: db.prepare(`
    SELECT t.id, t.name, COUNT(nt.note_id) as note_count
    FROM tags t
    LEFT JOIN note_tags nt ON t.id = nt.tag_id
    GROUP BY t.id
    ORDER BY t.name
  `),

  getTag: db.prepare(`SELECT id, name FROM tags WHERE name = ?`),

  createTag: db.prepare(`INSERT INTO tags (name) VALUES (?)`),

  deleteTag: db.prepare(`DELETE FROM tags WHERE id = ?`),

  addNoteTag: db.prepare(`
    INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)
  `),

  removeNoteTag: db.prepare(`
    DELETE FROM note_tags WHERE note_id = ? AND tag_id = ?
  `),

  removeNoteTags: db.prepare(`DELETE FROM note_tags WHERE note_id = ?`),

  deleteOrphanedTags: db.prepare(`
    DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags)
  `),
};

function parseTags(notes) {
  return notes.map(n => ({
    ...n,
    tags: n.tags ? n.tags.split(',').map(t => {
      const [id, ...rest] = t.split(':');
      return { id: parseInt(id), name: rest.join(':') };
    }) : []
  }));
}

function getNotes(search, tag) {
  const hasSearch = search && search.trim().length > 0;
  const hasTag = tag && tag.trim().length > 0;
  const s = `%${search}%`;

  if (hasSearch && hasTag) {
    return parseTags(stmts.searchNotesByTag.all(tag, s, s));
  } else if (hasSearch) {
    return parseTags(stmts.searchNotes.all(s, s));
  } else if (hasTag) {
    return parseTags(stmts.getNotesByTag.all(tag));
  }
  return parseTags(stmts.getNotes.all());
}

function getNote(id) {
  const rows = stmts.getNote.all(id);
  return parseTags(rows)[0] || null;
}

function createNote(title, content) {
  const result = stmts.createNote.run(title || '', content || '');
  return getNote(Number(result.lastInsertRowid));
}

function updateNote(id, title, content) {
  stmts.updateNote.run(title || '', content || '', id);
  return getNote(id);
}

function deleteNote(id) {
  stmts.deleteNote.run(id);
}

function getTags() {
  return stmts.getTags.all();
}

function addNoteTag(noteId, tagName) {
  let tag = stmts.getTag.get(tagName);
  if (!tag) {
    stmts.createTag.run(tagName);
    tag = stmts.getTag.get(tagName);
  }
  stmts.addNoteTag.run(noteId, tag.id);
  return getNote(noteId);
}

function removeNoteTag(noteId, tagId) {
  stmts.removeNoteTag.run(noteId, tagId);
  stmts.deleteOrphanedTags.run();
  return getNote(noteId);
}

function removeNoteTags(noteId) {
  stmts.removeNoteTags.run(noteId);
  stmts.deleteOrphanedTags.run();
}

function deleteTag(id) {
  stmts.deleteTag.run(id);
}

module.exports = {
  getNotes,
  getNote,
  createNote,
  updateNote,
  deleteNote,
  getTags,
  addNoteTag,
  removeNoteTag,
  removeNoteTags,
  deleteTag,
};
