/**
 * Central board state plus all mutations.
 *
 * Shape:
 * {
 *   columns: [{ id, title, cardIds: [string] }],
 *   cards:   { [id]: { id, title, description, labelIds: [string], assignee, createdAt } },
 *   archivedCards:   [{ card: {...}, originalColumnId, archivedAt }],
 *   archivedColumns: [{ title, cards: [...], archivedAt }],
 * }
 *
 * Archived card entries are removed from `cards`; archived column entries
 * keep their cards inline so the data is fully self-contained.
 */
const STORAGE_KEY = 'kanban.board.v1';
const THEME_KEY = 'kanban.theme';

const uid = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export const DEFAULT_COLUMNS = ['To Do', 'In Progress', 'Done'];

function seedState() {
  const todo = { id: uid(), title: DEFAULT_COLUMNS[0], cardIds: [] };
  const progress = { id: uid(), title: DEFAULT_COLUMNS[1], cardIds: [] };
  const done = { id: uid(), title: DEFAULT_COLUMNS[2], cardIds: [] };

  const welcome = {
    id: uid(),
    title: 'Welcome to your Kanban board 👋',
    description:
      'Drag cards between columns, or click a card to edit it.\n\n' +
      'Try these:\n• Add a column with "+ Add column"\n• Create a card with "+ Add card"\n• Search or filter from the top bar\n• Toggle dark mode with the moon button\n\nEverything is saved in your browser.',
    labelIds: ['feature'],
    assignee: '',
    createdAt: Date.now(),
  };
  todo.cardIds.push(welcome.id);

  const firstTask = {
    id: uid(),
    title: 'Plan your first task',
    description: 'Click this card to edit the description, add labels or an assignee.',
    labelIds: ['priority-medium'],
    assignee: '',
    createdAt: Date.now(),
  };
  todo.cardIds.push(firstTask.id);

  const shipped = {
    id: uid(),
    title: 'Set up the board',
    description: 'This one is already done — notice the checkmark and strikethrough.',
    labelIds: ['feature'],
    assignee: '',
    createdAt: Date.now(),
  };
  done.cardIds.push(shipped.id);

  return {
    columns: [todo, progress, done],
    cards: { [welcome.id]: welcome, [firstTask.id]: firstTask, [shipped.id]: shipped },
    archivedCards: [],
    archivedColumns: [],
  };
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.columns) || typeof parsed.cards !== 'object') {
      return null;
    }
    // Basic integrity: every cardId must exist.
    for (const col of parsed.columns) {
      for (const id of col.cardIds) {
        if (!parsed.cards[id]) return null;
      }
    }
    parsed.archivedCards ??= [];
    parsed.archivedColumns ??= [];
    return parsed;
  } catch {
    return null;
  }
}

export function loadState() {
  return loadFromStorage() ?? seedState();
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to persist board state', err);
  }
}

// ---------- Theme ----------
export function loadTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
}

// ---------- Column ops ----------
export function addColumn(state, title, index = null) {
  const col = { id: uid(), title, cardIds: [] };
  if (index == null || index >= state.columns.length) {
    state.columns.push(col);
  } else {
    state.columns.splice(index, 0, col);
  }
  return col;
}

export function renameColumn(state, columnId, title) {
  const col = state.columns.find((c) => c.id === columnId);
  if (col) col.title = title;
}

export function moveColumn(state, fromIndex, toIndex) {
  const [col] = state.columns.splice(fromIndex, 1);
  state.columns.splice(toIndex, 0, col);
}

export function deleteColumnToArchive(state, columnId) {
  const index = state.columns.findIndex((c) => c.id === columnId);
  if (index === -1) return null;
  const [col] = state.columns.splice(index, 1);
  const cards = col.cardIds.map((id) => state.cards[id]).filter(Boolean);
  for (const id of col.cardIds) delete state.cards[id];
  const entry = { title: col.title, cards, archivedAt: Date.now() };
  state.archivedColumns.push(entry);
  return { column: col, cards };
}

export function findColumnOfCard(state, cardId) {
  return state.columns.find((c) => c.cardIds.includes(cardId)) ?? null;
}

// ---------- Card ops ----------
export function createCard(state, columnId, data = {}) {
  const col = state.columns.find((c) => c.id === columnId);
  if (!col) return null;
  const card = {
    id: uid(),
    title: (data.title || '').trim(),
    description: data.description || '',
    labelIds: data.labelIds || [],
    assignee: (data.assignee || '').trim(),
    createdAt: Date.now(),
  };
  state.cards[card.id] = card;
  if (data.index == null) col.cardIds.push(card.id);
  else col.cardIds.splice(data.index, 0, card.id);
  return card;
}

export function updateCard(state, cardId, data) {
  const card = state.cards[cardId];
  if (!card) return null;
  if (data.title !== undefined) card.title = data.title;
  if (data.description !== undefined) card.description = data.description;
  if (data.labelIds !== undefined) card.labelIds = data.labelIds;
  if (data.assignee !== undefined) card.assignee = data.assignee;
  return card;
}

export function deleteCardToArchive(state, cardId) {
  const col = findColumnOfCard(state, cardId);
  if (!col) return null;
  const card = state.cards[cardId];
  col.cardIds = col.cardIds.filter((id) => id !== cardId);
  delete state.cards[cardId];
  const entry = { card, originalColumnId: col.id, archivedAt: Date.now() };
  state.archivedCards.push(entry);
  return entry;
}

export function moveCard(state, cardId, toColumnId, toIndex) {
  const fromCol = findColumnOfCard(state, cardId);
  if (!fromCol || !state.cards[cardId]) return false;
  const toCol = state.columns.find((c) => c.id === toColumnId);
  if (!toCol) return false;

  const fromIndex = fromCol.cardIds.indexOf(cardId);
  if (fromIndex === -1) return false;
  fromCol.cardIds.splice(fromIndex, 1);

  let insertAt = toIndex;
  if (fromCol.id === toCol.id && fromIndex < toIndex) insertAt -= 1;
  insertAt = Math.max(0, Math.min(insertAt, toCol.cardIds.length));
  toCol.cardIds.splice(insertAt, 0, cardId);
  return true;
}

// ---------- Archive ops ----------
export function restoreArchivedCard(state, entryIndex) {
  const entry = state.archivedCards[entryIndex];
  if (!entry) return null;
  state.archivedCards.splice(entryIndex, 1);

  let col = state.columns.find((c) => c.id === entry.originalColumnId);
  if (!col) {
    col = state.columns[state.columns.length - 1];
    if (!col) {
      // Board is empty — recreate default columns.
      const fresh = seedState();
      state.columns = fresh.columns;
      state.cards = { ...state.cards, ...fresh.cards };
      col = state.columns[0];
    }
  }
  state.cards[entry.card.id] = entry.card;
  col.cardIds.push(entry.card.id);
  return entry.card;
}

export function restoreArchivedColumn(state, entryIndex) {
  const entry = state.archivedColumns[entryIndex];
  if (!entry) return null;
  state.archivedColumns.splice(entryIndex, 1);

  const col = { id: uid(), title: entry.title, cardIds: [] };
  for (const card of entry.cards) {
    state.cards[card.id] = card;
    col.cardIds.push(card.id);
  }
  state.columns.push(col);
  return col;
}

export function purgeArchivedCard(state, entryIndex) {
  const entry = state.archivedCards[entryIndex];
  if (!entry) return null;
  state.archivedCards.splice(entryIndex, 1);
  return entry.card;
}

export function purgeArchivedColumn(state, entryIndex) {
  const entry = state.archivedColumns[entryIndex];
  if (!entry) return null;
  state.archivedColumns.splice(entryIndex, 1);
  return entry;
}

/** Distinct assignee names across all live cards, sorted. */
export function allAssignees(state) {
  const set = new Set();
  for (const card of Object.values(state.cards)) {
    if (card.assignee) set.add(card.assignee);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

/** Label ids actually in use across live cards (keeps filter list tidy). */
export function usedLabelIds(state) {
  const set = new Set();
  for (const card of Object.values(state.cards)) {
    for (const id of card.labelIds) set.add(id);
  }
  return set;
}
