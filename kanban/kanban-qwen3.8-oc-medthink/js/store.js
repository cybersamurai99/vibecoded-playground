import { uid } from "./state.js";
import { saveState } from "./state.js";

export function addColumn(state, title, index = null) {
  const column = { id: uid("col"), title: title.trim() || "New Column", cardIds: [] };
  if (index === null) state.columns.push(column);
  else state.columns.splice(index, 0, column);
  saveState(state);
  return column;
}

export function renameColumn(state, columnId, title) {
  const column = state.columns.find((c) => c.id === columnId);
  if (column) {
    column.title = title.trim() || column.title;
    saveState(state);
  }
}

export function moveColumn(state, fromId, toIndex) {
  const fromIndex = state.columns.findIndex((c) => c.id === fromId);
  if (fromIndex === -1) return;
  const [column] = state.columns.splice(fromIndex, 1);
  const target = toIndex > fromIndex ? toIndex - 1 : toIndex;
  state.columns.splice(target, 0, column);
  saveState(state);
}

export function archiveColumn(state, columnId) {
  const index = state.columns.findIndex((c) => c.id === columnId);
  if (index === -1) return;
  const [column] = state.columns.splice(index, 1);
  for (const cardId of column.cardIds) {
    const card = state.cards[cardId];
    if (card) {
      card.homeColumnId = columnId;
      state.archive.cards.push({ cardId, homeColumnId: columnId, archivedAt: Date.now() });
    }
    delete state.cards[cardId];
  }
  state.archive.columns.push({ id: column.id, title: column.title, archivedAt: Date.now() });
  saveState(state);
}

export function restoreColumn(state, entryId) {
  const index = state.archive.columns.findIndex((e) => e.id === entryId);
  if (index === -1) return;
  const entry = state.archive.columns[index];
  const restored = { id: uid("col"), title: entry.title, cardIds: [] };
  state.archive.columns.splice(index, 1);
  state.columns.push(restored);
  const matchingCards = state.archive.cards.filter((c) => c.homeColumnId === entry.id);
  for (const archivedCard of matchingCards) {
    restoreArchivedCardEntry(state, archivedCard, restored.id);
  }
  saveState(state);
}

function restoreArchivedCardEntry(state, entry, columnId) {
  const index = state.archive.cards.indexOf(entry);
  if (index === -1) return;
  state.archive.cards.splice(index, 1);
  const raw = entry.card;
  const card = {
    id: raw.id,
    title: raw.title,
    description: raw.description || "",
    labelIds: raw.labelIds || [],
    assignee: raw.assignee || "",
    homeColumnId: columnId,
  };
  state.cards[card.id] = card;
  const column = state.columns.find((c) => c.id === columnId);
  if (column) column.cardIds.push(card.id);
  else if (state.columns.length > 0) state.columns[0].cardIds.push(card.id);
}

export function deleteColumnPermanently(state, entryId) {
  const index = state.archive.columns.findIndex((e) => e.id === entryId);
  if (index === -1) return;
  state.archive.columns.splice(index, 1);
  saveState(state);
}

export function addCard(state, columnId, data = {}) {
  const card = {
    id: uid("card"),
    title: data.title || "New Card",
    description: data.description || "",
    labelIds: Array.isArray(data.labelIds) ? data.labelIds : [],
    assignee: data.assignee || "",
    homeColumnId: columnId,
  };
  state.cards[card.id] = card;
  const column = state.columns.find((c) => c.id === columnId);
  if (column) column.cardIds.push(card.id);
  saveState(state);
  return card;
}

export function moveCard(state, cardId, toColumnId, toIndex) {
  const fromColumn = state.columns.find((c) => c.cardIds.includes(cardId));
  const fromIndex = fromColumn ? fromColumn.cardIds.indexOf(cardId) : -1;
  if (fromColumn) fromColumn.cardIds.splice(fromIndex, 1);
  const toColumn = state.columns.find((c) => c.id === toColumnId);
  if (!toColumn) return;
  toColumn.cardIds.splice(toIndex, 0, cardId);
  const card = state.cards[cardId];
  if (card) card.homeColumnId = toColumnId;
  saveState(state);
}

export function updateCard(state, cardId, data) {
  const card = state.cards[cardId];
  if (!card) return;
  Object.assign(card, data);
  saveState(state);
}

export function archiveCard(state, cardId) {
  const card = state.cards[cardId];
  if (!card) return;
  const column = state.columns.find((c) => c.cardIds.includes(cardId));
  if (column) {
    const i = column.cardIds.indexOf(cardId);
    column.cardIds.splice(i, 1);
  }
  state.archive.cards.push({
    cardId,
    card: { ...card, labelIds: [...card.labelIds] },
    homeColumnId: column ? column.id : card.homeColumnId || null,
    archivedAt: Date.now(),
  });
  delete state.cards[cardId];
  saveState(state);
}

export function restoreCard(state, entry) {
  restoreArchivedCardEntry(state, entry, entry.homeColumnId);
  const card = state.cards[entry.cardId];
  if (!state.columns.some((c) => c.id === entry.homeColumnId) && card) {
    card.homeColumnId = state.columns[0] ? state.columns[0].id : null;
  }
  saveState(state);
}

export function deleteCardPermanently(state, entryIndex) {
  state.archive.cards.splice(entryIndex, 1);
  saveState(state);
}

export function addLabel(state, name, color) {
  const label = { id: uid("label"), name: name.trim() || "Label", color: color || "#8a94a6" };
  state.labels.push(label);
  saveState(state);
  return label;
}

export function deleteLabel(state, labelId) {
  state.labels = state.labels.filter((l) => l.id !== labelId);
  for (const card of Object.values(state.cards)) {
    card.labelIds = card.labelIds.filter((id) => id !== labelId);
  }
  saveState(state);
}
