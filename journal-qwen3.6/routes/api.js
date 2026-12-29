const express = require('express');
const router = express.Router();
const entries = require('../db/entries');

const VALID_ENTRY_TYPES = ['journal', 'dream'];

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function parseTagsParam(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw badRequest('tags query parameter must be a JSON array');
  }
  if (!Array.isArray(parsed) || parsed.some((t) => typeof t !== 'string')) {
    throw badRequest('tags query parameter must be a JSON array of strings');
  }
  return parsed;
}

function validateEntryBody(body) {
  const { title, content, entry_type, tags } = body || {};
  if (entry_type !== undefined && !VALID_ENTRY_TYPES.includes(entry_type)) {
    throw badRequest(`entry_type must be one of: ${VALID_ENTRY_TYPES.join(', ')}`);
  }
  if (tags !== undefined && (!Array.isArray(tags) || tags.some((t) => typeof t !== 'string'))) {
    throw badRequest('tags must be an array of strings');
  }
  if (title !== undefined && title !== null && typeof title !== 'string') {
    throw badRequest('title must be a string');
  }
  if (content !== undefined && typeof content !== 'string') {
    throw badRequest('content must be a string');
  }
  return { title, content, entry_type, tags };
}

// Wrap sync handlers so thrown errors reach the central error handler
function h(fn) {
  return (req, res, next) => {
    try {
      fn(req, res, next);
    } catch (err) {
      next(err);
    }
  };
}

router.get('/entries', h((req, res) => {
  const { entry_type, search } = req.query;
  const tagsArray = parseTagsParam(req.query.tags);
  const result = entries.getEntries({ entry_type, tags: tagsArray, search });
  res.json(result);
}));

router.get('/entries/:id', h((req, res) => {
  const entry = entries.getEntryById(req.params.id);
  if (!entry) {
    return res.status(404).json({ error: 'Entry not found' });
  }
  res.json(entry);
}));

router.post('/entries', h((req, res) => {
  const { title, content, entry_type, tags } = validateEntryBody(req.body);
  const entry = entries.createEntry({ title, content, entry_type, tags });
  res.status(201).json(entry);
}));

router.put('/entries/:id', h((req, res) => {
  const { title, content, entry_type, tags } = validateEntryBody(req.body);
  const entry = entries.updateEntry(req.params.id, { title, content, entry_type, tags });
  if (!entry) {
    return res.status(404).json({ error: 'Entry not found' });
  }
  res.json(entry);
}));

router.delete('/entries/:id', h((req, res) => {
  entries.deleteEntry(req.params.id);
  res.status(204).send();
}));

router.get('/tags', h((req, res) => {
  const tags = entries.getAllTags();
  res.json(tags);
}));

router.get('/search', h((req, res) => {
  const { query, entry_type } = req.query;
  const result = entries.searchEntries({ query, entry_type });
  res.json(result);
}));

module.exports = router;