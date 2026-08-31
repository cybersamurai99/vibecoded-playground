const express = require('express');
const path = require('path');
const {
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
} = require('./db');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/notes', (req, res) => {
  try {
    const { search, tag } = req.query;
    const notes = searchNotes(search, tag);
    res.json(notes);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/notes/:id', (req, res) => {
  try {
    const note = getNoteById.get(Number(req.params.id));
    if (!note) return res.status(404).json({ error: 'Not found' });
    note.tags = parseTags(note.tags_raw);
    delete note.tags_raw;
    res.json(note);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/notes', (req, res) => {
  try {
    const { title, content } = req.body;
    const result = insertNote.run(title || '', content || '');
    const note = getNoteById.get(Number(result.lastInsertRowid));
    note.tags = [];
    delete note.tags_raw;
    res.status(201).json(note);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/notes/:id', (req, res) => {
  try {
    const { title, content } = req.body;
    updateNote.run(title, content, Number(req.params.id));
    const note = getNoteById.get(Number(req.params.id));
    if (!note) return res.status(404).json({ error: 'Not found' });
    note.tags = parseTags(note.tags_raw);
    delete note.tags_raw;
    res.json(note);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/notes/:id', (req, res) => {
  try {
    deleteNote.run(Number(req.params.id));
    res.status(204).send();
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/tags', (req, res) => {
  try {
    const tags = getTags.all();
    res.json(tags);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/notes/:id/tags', (req, res) => {
  try {
    const { tag } = req.body;
    const noteId = Number(req.params.id);
    const existingTag = getTagByName.get(tag);
    let tagId;
    if (existingTag) {
      tagId = existingTag.id;
    } else {
      insertTag.run(tag);
      tagId = getTagByName.get(tag).id;
    }
    addTagToNote.run(noteId, tagId);
    const note = getNoteById.get(noteId);
    note.tags = parseTags(note.tags_raw);
    delete note.tags_raw;
    res.json(note);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/notes/:id/tags/:tagId', (req, res) => {
  try {
    removeTagFromNote.run(Number(req.params.id), Number(req.params.tagId));
    cleanupOrphanedTags.run();
    const note = getNoteById.get(Number(req.params.id));
    note.tags = parseTags(note.tags_raw);
    delete note.tags_raw;
    res.json(note);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/tags/:id', (req, res) => {
  try {
    deleteTag.run(Number(req.params.id));
    res.status(204).send();
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
