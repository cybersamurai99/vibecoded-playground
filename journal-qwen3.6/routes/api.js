const express = require('express');
const router = express.Router();
const entries = require('../db/entries');

router.get('/entries', (req, res) => {
  const { entry_type, tags, search } = req.query;
  const tagsArray = tags ? JSON.parse(tags) : null;
  const result = entries.getEntries({ entry_type, tags: tagsArray, search });
  res.json(result);
});

router.get('/entries/:id', (req, res) => {
  const entry = entries.getEntryById(req.params.id);
  if (!entry) {
    return res.status(404).json({ error: 'Entry not found' });
  }
  res.json(entry);
});

router.post('/entries', (req, res) => {
  const { title, content, entry_type, tags } = req.body;
  const entry = entries.createEntry({ title, content, entry_type, tags });
  res.status(201).json(entry);
});

router.put('/entries/:id', (req, res) => {
  const { title, content, entry_type, tags } = req.body;
  const entry = entries.updateEntry(req.params.id, { title, content, entry_type, tags });
  if (!entry) {
    return res.status(404).json({ error: 'Entry not found' });
  }
  res.json(entry);
});

router.delete('/entries/:id', (req, res) => {
  entries.deleteEntry(req.params.id);
  res.status(204).send();
});

router.get('/tags', (req, res) => {
  const tags = entries.getAllTags();
  res.json(tags);
});

router.get('/search', (req, res) => {
  const { query, entry_type } = req.query;
  const result = entries.searchEntries({ query, entry_type });
  res.json(result);
});

module.exports = router;
