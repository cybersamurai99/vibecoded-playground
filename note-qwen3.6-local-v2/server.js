const express = require("express");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(path.join(dataDir, "notes.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS note_tags (
    note_id INTEGER NOT NULL,
    tag_id INTEGER NOT NULL,
    PRIMARY KEY (note_id, tag_id),
    FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
  );
`);

const getNoteWithTags = (stmt, id) => {
  const note = stmt.get(id);
  if (!note) return null;
  const tagsStmt = db.prepare(
    `SELECT t.id, t.name FROM tags t
     JOIN note_tags nt ON nt.tag_id = t.id
     WHERE nt.note_id = ?`
  );
  note.tags = tagsStmt.all(id);
  return note;
};

app.get("/api/notes", (req, res) => {
  const tagId = req.query.tagId ? Number(req.query.tagId) : null;
  let notes;
  if (tagId) {
    const stmt = db.prepare(`
      SELECT n.*,
        GROUP_CONCAT(t.id || ':' || t.name) as tag_list
      FROM notes n
      JOIN note_tags nt ON nt.note_id = n.id
      JOIN tags t ON t.id = nt.tag_id
      WHERE nt.tag_id = ?
      GROUP BY n.id
      ORDER BY n.updated_at DESC
    `);
    notes = stmt.all(tagId).map((n) => ({
      ...n,
      tags: n.tag_list
        ? n.tag_list.split(",").map((x) => {
            const [id, name] = x.split(":");
            return { id: Number(id), name };
          })
        : [],
    }));
  } else {
    const stmt = db.prepare(`
      SELECT n.*,
        GROUP_CONCAT(t.id || ':' || t.name) as tag_list
      FROM notes n
      LEFT JOIN note_tags nt ON nt.note_id = n.id
      LEFT JOIN tags t ON t.id = nt.tag_id
      GROUP BY n.id
      ORDER BY n.updated_at DESC
    `);
    notes = stmt.all().map((n) => ({
      ...n,
      tags: n.tag_list
        ? n.tag_list.split(",").map((x) => {
            const [id, name] = x.split(":");
            return { id: Number(id), name };
          })
        : [],
    }));
  }
  res.json(notes);
});

app.post("/api/notes", (req, res) => {
  const { title, content } = req.body;
  const stmt = db.prepare(
    "INSERT INTO notes (title, content) VALUES (?, ?)"
  );
  const info = stmt.run(title || "", content || "");
  const note = getNoteWithTags(
    db.prepare("SELECT * FROM notes WHERE id = ?"),
    Number(info.lastInsertRowid)
  );
  res.status(201).json(note);
});

app.get("/api/notes/:id", (req, res) => {
  const note = getNoteWithTags(
    db.prepare("SELECT * FROM notes WHERE id = ?"),
    Number(req.params.id)
  );
  if (!note) return res.status(404).json({ error: "Not found" });
  res.json(note);
});

app.put("/api/notes/:id", (req, res) => {
  const { title, content } = req.body;
  const existing = db.prepare("SELECT * FROM notes WHERE id = ?").get(
    req.params.id
  );
  if (!existing) return res.status(404).json({ error: "Not found" });
  db.prepare(
    "UPDATE notes SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(title, content, req.params.id);
  const note = getNoteWithTags(
    db.prepare("SELECT * FROM notes WHERE id = ?"),
    Number(req.params.id)
  );
  res.json(note);
});

app.delete("/api/notes/:id", (req, res) => {
  const existing = db.prepare("SELECT * FROM notes WHERE id = ?").get(
    req.params.id
  );
  if (!existing) return res.status(404).json({ error: "Not found" });
  db.prepare("DELETE FROM notes WHERE id = ?").run(req.params.id);
  res.status(204).send();
});

app.get("/api/tags", (req, res) => {
  const tags = db.prepare(
    `SELECT t.id, t.name, COUNT(nt.note_id) as note_count
     FROM tags t
     LEFT JOIN note_tags nt ON nt.tag_id = t.id
     GROUP BY t.id
     ORDER BY t.name`
  ).all();
  res.json(tags);
});

app.post("/api/tags", (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: "Name required" });
  const stmt = db.prepare(
    "INSERT OR IGNORE INTO tags (name) VALUES (?)"
  );
  stmt.run(name.trim().toLowerCase());
  const tag = db.prepare("SELECT * FROM tags WHERE name = ?").get(
    name.trim().toLowerCase()
  );
  res.status(201).json(tag);
});

app.delete("/api/tags/:id", (req, res) => {
  db.prepare("DELETE FROM note_tags WHERE tag_id = ?").run(req.params.id);
  db.prepare("DELETE FROM tags WHERE id = ?").run(req.params.id);
  const cleanup = db.prepare(
    "DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags)"
  );
  cleanup.run();
  res.status(204).send();
});

app.post("/api/notes/:id/tags", (req, res) => {
  const { tagName } = req.body;
  const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(
    req.params.id
  );
  if (!note) return res.status(404).json({ error: "Note not found" });
  const name = tagName.trim().toLowerCase();
  if (!name) return res.status(400).json({ error: "Tag name required" });

  let tag = db.prepare("SELECT * FROM tags WHERE name = ?").get(name);
  if (!tag) {
    const info = db.prepare("INSERT INTO tags (name) VALUES (?)").run(name);
    tag = db.prepare("SELECT * FROM tags WHERE id = ?").get(
      Number(info.lastInsertRowid)
    );
  }

  db.prepare(
    "INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)"
  ).run(req.params.id, tag.id);

  const updatedNote = getNoteWithTags(
    db.prepare("SELECT * FROM notes WHERE id = ?"),
    Number(req.params.id)
  );
  res.json(updatedNote);
});

app.delete("/api/notes/:id/tags/:tagId", (req, res) => {
  const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(
    req.params.id
  );
  if (!note) return res.status(404).json({ error: "Note not found" });

  db.prepare(
    "DELETE FROM note_tags WHERE note_id = ? AND tag_id = ?"
  ).run(req.params.id, req.params.tagId);

  db.prepare(
    "DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags)"
  ).run();

  const updatedNote = getNoteWithTags(
    db.prepare("SELECT * FROM notes WHERE id = ?"),
    Number(req.params.id)
  );
  res.json(updatedNote);
});

app.get("/api/search", (req, res) => {
  const q = req.query.q || "";
  if (!q) return res.json([]);
  const stmt = db.prepare(`
    SELECT n.*,
      GROUP_CONCAT(t.id || ':' || t.name) as tag_list
    FROM notes n
    LEFT JOIN note_tags nt ON nt.note_id = n.id
    LEFT JOIN tags t ON t.id = nt.tag_id
    WHERE n.title LIKE '%' || ? || '%'
       OR n.content LIKE '%' || ? || '%'
    GROUP BY n.id
    ORDER BY n.updated_at DESC
  `);
  const notes = stmt.all(q, q).map((n) => ({
    ...n,
    tags: n.tag_list
      ? n.tag_list.split(",").map((x) => {
          const [id, name] = x.split(":");
          return { id: Number(id), name };
        })
      : [],
  }));
  res.json(notes);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
