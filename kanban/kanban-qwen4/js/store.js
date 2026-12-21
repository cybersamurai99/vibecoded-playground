/**
 * Central state container ("store").
 *
 * Holds the board state, exposes mutation actions, persists every change
 * via the storage module and notifies subscribers after each mutation.
 * Rendering, drag & drop and UI modules all talk to the store through
 * these actions - they never mutate state directly.
 */

import { loadBoard, saveBoard } from './storage.js';
import { uid } from './util.js';

/** Columns whose (case-insensitive) title matches this are "done" columns
 *  and get a completion indicator on their cards. */
export const DONE_COLUMN_TITLE = 'done';

let state = null;
const listeners = new Set();

/** Create the initial board shown on first run. */
export function createDefaultBoard() {
  const labels = [
    { id: 'label-bug', name: 'Bug', color: '#ef4444' },
    { id: 'label-feature', name: 'Feature', color: '#3b82f6' },
    { id: 'label-improvement', name: 'Improvement', color: '#22c55e' },
    { id: 'label-urgent', name: 'Urgent', color: '#f59e0b' },
    { id: 'label-design', name: 'Design', color: '#a855f7' },
  ];

  const todo = { id: uid('col'), title: 'To Do', cards: [] };
  const inProgress = { id: uid('col'), title: 'In Progress', cards: [] };
  const done = { id: uid('col'), title: 'Done', cards: [] };

  todo.cards.push({
    id: uid('card'),
    title: 'Welcome to your Kanban board',
    description:
      'Click a card to edit it (title, description, labels, assignee). ' +
      'Drag cards between columns, or drag a column header to reorder columns. ' +
      'Use the archive button in the header to recover deleted items. ' +
      'Everything is stored in your browser - refresh away!',
    labels: ['label-feature', 'label-urgent'],
    assignee: 'You',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  return {
    version: 1,
    labels,
    columns: [todo, inProgress, done],
    archive: { cards: [], columns: [] },
  };
}

/** Initialise the store: load persisted state or fall back to the default board. */
export function initStore() {
  state = loadBoard() ?? createDefaultBoard();
  persist();
}

export function getState() {
  return state;
}

/** Subscribe to state changes. Returns an unsubscribe function. */
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function persist() {
  saveBoard(state);
}

function emit() {
  persist();
  for (const listener of listeners) listener(state);
}

// ---------------------------------------------------------------------------
// Column actions
// ---------------------------------------------------------------------------

export function addColumn(title) {
  const column = { id: uid('col'), title: title.trim(), cards: [] };
  state.columns.push(column);
  emit();
  return column;
}

export function renameColumn(columnId, title) {
  const column = findColumn(columnId);
  if (!column || !title.trim()) return null;
  column.title = title.trim();
  emit();
  return column;
}

/**
 * Delete a column by archiving it *together with its cards* so nothing is
 * silently destroyed. Returns the archived column or null.
 */
export function archiveColumn(columnId) {
  const index = state.columns.findIndex((col) => col.id === columnId);
  if (index === -1) return null;

  const [column] = state.columns.splice(index, 1);
  state.archive.columns.unshift({
    id: uid('arch'),
    column,
    archivedAt: Date.now(),
  });
  emit();
  return column;
}

/** Move a column relative to another one ('before' or 'after'). */
export function moveColumnRelative(columnId, targetColumnId, position) {
  if (columnId === targetColumnId) return;
  const fromIndex = state.columns.findIndex((col) => col.id === columnId);
  if (fromIndex === -1) return;

  const [column] = state.columns.splice(fromIndex, 1);
  let targetIndex = state.columns.findIndex((col) => col.id === targetColumnId);
  if (targetIndex === -1) {
    state.columns.push(column);
  } else {
    if (position === 'after') targetIndex += 1;
    state.columns.splice(targetIndex, 0, column);
  }
  emit();
}

/** Keyboard-friendly nudge: move a column one step left/right. */
export function moveColumn(columnId, direction) {
  const index = state.columns.findIndex((col) => col.id === columnId);
  const target = index + direction;
  if (index === -1 || target < 0 || target >= state.columns.length) return;
  const [column] = state.columns.splice(index, 1);
  state.columns.splice(target, 0, column);
  emit();
}

// ---------------------------------------------------------------------------
// Card actions
// ---------------------------------------------------------------------------

export function addCard(columnId, { title, description = '', labels = [], assignee = '' }) {
  const column = findColumn(columnId);
  if (!column || !title.trim()) return null;

  const card = {
    id: uid('card'),
    title: title.trim(),
    description: description.trim(),
    labels: [...labels],
    assignee: assignee.trim(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  column.cards.push(card);
  emit();
  return card;
}

export function updateCard(cardId, patch) {
  const card = findCard(cardId);
  if (!card) return null;
  if (patch.title !== undefined) card.title = patch.title.trim();
  if (patch.description !== undefined) card.description = patch.description.trim();
  if (patch.labels !== undefined) card.labels = [...patch.labels];
  if (patch.assignee !== undefined) card.assignee = patch.assignee.trim();
  card.updatedAt = Date.now();
  emit();
  return card;
}

/**
 * Soft-delete a card into the archive, remembering the column it came from.
 */
export function archiveCard(columnId, cardId) {
  const column = findColumn(columnId);
  if (!column) return null;
  const cardIndex = column.cards.findIndex((card) => card.id === cardId);
  if (cardIndex === -1) return null;

  const [card] = column.cards.splice(cardIndex, 1);
  state.archive.cards.unshift({
    id: uid('arch'),
    card,
    fromColumnTitle: column.title,
    archivedAt: Date.now(),
  });
  emit();
  return card;
}

/**
 * Move a card to another column (or reorder within one).
 * `beforeCardId` is the id of the card the moved card should be placed
 * before; null/undefined appends to the end of the target column.
 */
export function moveCard(cardId, toColumnId, beforeCardId = null) {
  if (cardId === beforeCardId) return;

  const sourceColumn = state.columns.find((col) =>
    col.cards.some((card) => card.id === cardId)
  );
  const targetColumn = findColumn(toColumnId);
  if (!sourceColumn || !targetColumn) return;

  const cardIndex = sourceColumn.cards.findIndex((card) => card.id === cardId);
  const [card] = sourceColumn.cards.splice(cardIndex, 1);

  let insertIndex = targetColumn.cards.length;
  if (beforeCardId) {
    const beforeIndex = targetColumn.cards.findIndex((card) => card.id === beforeCardId);
    if (beforeIndex !== -1) insertIndex = beforeIndex;
  }
  targetColumn.cards.splice(insertIndex, 0, card);
  card.updatedAt = Date.now();
  emit();
}

// ---------------------------------------------------------------------------
// Label actions
// ---------------------------------------------------------------------------

export function createLabel({ name, color }) {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const label = { id: uid('label'), name: trimmed, color };
  state.labels.push(label);
  emit();
  return label;
}

export function getLabel(labelId) {
  return state.labels.find((label) => label.id === labelId) ?? null;
}

/** All labels currently used by any card (board or archive), in catalog order. */
export function getUsedLabels() {
  const usedIds = new Set();
  for (const column of state.columns) {
    for (const card of column.cards) {
      for (const labelId of card.labels) usedIds.add(labelId);
    }
  }
  return state.labels.filter((label) => usedIds.has(label.id));
}

// ---------------------------------------------------------------------------
// Archive actions
// ---------------------------------------------------------------------------

/**
 * Restore an archived card. It goes back to the column it was archived from
 * when that column still exists, otherwise to the first column.
 * Returns { card, columnName } or null.
 */
export function restoreArchivedCard(archiveEntryId) {
  const index = state.archive.cards.findIndex((entry) => entry.id === archiveEntryId);
  if (index === -1) return null;

  const [entry] = state.archive.cards.splice(index, 1);
  const target =
    state.columns.find((col) => col.title === entry.fromColumnTitle) ?? state.columns[0];
  if (!target) {
    // Board has no columns at all - put the card back into the archive.
    state.archive.cards.unshift(entry);
    emit();
    return null;
  }
  target.cards.push(entry.card);
  emit();
  return { card: entry.card, columnName: target.title };
}

/** Restore an archived column (with its cards) to the end of the board. */
export function restoreArchivedColumn(archiveEntryId) {
  const index = state.archive.columns.findIndex((entry) => entry.id === archiveEntryId);
  if (index === -1) return null;

  const [entry] = state.archive.columns.splice(index, 1);
  state.columns.push(entry.column);
  emit();
  return entry.column;
}

export function purgeArchivedCard(archiveEntryId) {
  const index = state.archive.cards.findIndex((entry) => entry.id === archiveEntryId);
  if (index === -1) return null;
  const [entry] = state.archive.cards.splice(index, 1);
  emit();
  return entry.card;
}

export function purgeArchivedColumn(archiveEntryId) {
  const index = state.archive.columns.findIndex((entry) => entry.id === archiveEntryId);
  if (index === -1) return null;
  const [entry] = state.archive.columns.splice(index, 1);
  emit();
  return entry.column;
}

export function getArchiveCounts() {
  return {
    cards: state.archive.cards.length,
    columns: state.archive.columns.length,
    total: state.archive.cards.length + state.archive.columns.length,
  };
}

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

function findColumn(columnId) {
  return state.columns.find((col) => col.id === columnId) ?? null;
}

function findCard(cardId) {
  for (const column of state.columns) {
    const card = column.cards.find((c) => c.id === cardId);
    if (card) return card;
  }
  return null;
}

export function isDoneColumn(column) {
  return column.title.trim().toLowerCase() === DONE_COLUMN_TITLE;
}
