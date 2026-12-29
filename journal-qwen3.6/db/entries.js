const db = require('./init');

const createEntry = ({ title, content, entry_type, tags }) => {
  const stmt = db.prepare(
    `INSERT INTO entries (title, content, entry_type, tags, created_at)
     VALUES (?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`
  );
  const result = stmt.run(title || null, content || '', entry_type || 'journal', JSON.stringify(tags || []));
  return getEntryById(result.lastInsertRowid);
};

const getEntryById = (id) => {
  const stmt = db.prepare('SELECT * FROM entries WHERE id = ?');
  const entry = stmt.get(id);
  if (entry) {
    entry.tags = JSON.parse(entry.tags || '[]');
  }
  return entry;
};

const getEntries = ({ entry_type = null, tags = null, search = null } = {}) => {
  let query = 'SELECT * FROM entries';
  const conditions = [];
  const params = [];

  if (entry_type) {
    conditions.push('entry_type = ?');
    params.push(entry_type);
  }

  if (tags && tags.length > 0) {
    tags.forEach((tag) => {
      conditions.push("tags LIKE ?");
      params.push(`%"${tag}"%`);
    });
  }

  if (search) {
    if (search.startsWith('#')) {
      const tag = search.substring(1);
      conditions.push('tags LIKE ?');
      params.push(`%"${tag}"%`);
    } else {
      const words = search.split(/\s+/).filter(Boolean);
      words.forEach((word) => {
        const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = `(?i)\\b${escaped}\\b`;
        conditions.push('regexp(?, content) = 1 OR (title IS NOT NULL AND regexp(?, title) = 1)');
        params.push(pattern, pattern);
      });
    }
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY created_at DESC';

  const stmt = db.prepare(query);
  const entries = stmt.all(...params);
  return entries.map((entry) => ({
    ...entry,
    tags: JSON.parse(entry.tags || '[]'),
  }));
};

const updateEntry = (id, { title, content, entry_type, tags }) => {
  const stmt = db.prepare(
    'UPDATE entries SET title = ?, content = ?, entry_type = ?, tags = ? WHERE id = ?'
  );
  stmt.run(title, content, entry_type, JSON.stringify(tags), id);
  return getEntryById(id);
};

const deleteEntry = (id) => {
  const stmt = db.prepare('DELETE FROM entries WHERE id = ?');
  stmt.run(id);
};

const getAllTags = () => {
  const stmt = db.prepare("SELECT tags FROM entries WHERE tags != '[]'");
  const rows = stmt.all();
  const tagSet = new Set();
  rows.forEach((row) => {
    const tags = JSON.parse(row.tags);
    tags.forEach((tag) => tagSet.add(tag));
  });
  return Array.from(tagSet).sort();
};

const searchEntries = ({ query, entry_type = null } = {}) => {
  return getEntries({ entry_type, search: query });
};

module.exports = {
  createEntry,
  getEntryById,
  getEntries,
  updateEntry,
  deleteEntry,
  getAllTags,
  searchEntries,
};
