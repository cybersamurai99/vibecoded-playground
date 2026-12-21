/**
 * Drag & drop, implemented with the native HTML5 drag-and-drop API and
 * event delegation on the board container (so it survives re-renders).
 *
 * Two drag types are supported:
 *  - cards:    move between columns and reorder within a column
 *  - columns:  reorder via the column header (drop left/right of another column)
 *
 * The "what is being dragged" is tracked in a module variable because
 * dataTransfer.getData() is not readable during dragover.
 */

import * as store from './store.js';
import { showToast } from './toast.js';

const board = () => document.getElementById('board');

let drag = null; // { type: 'card'|'column', id }
let dropTarget = null; // { columnId, beforeCardId } | { columnId, position }

const indicator = document.createElement('div');
indicator.className = 'drop-indicator';
indicator.setAttribute('aria-hidden', 'true');

export function initDragAndDrop() {
  const boardEl = board();

  boardEl.addEventListener('dragstart', onDragStart);
  boardEl.addEventListener('dragover', onDragOver);
  boardEl.addEventListener('dragleave', onDragLeave);
  boardEl.addEventListener('drop', onDrop);
  boardEl.addEventListener('dragend', onDragEnd);
}

// ---------------------------------------------------------------------------
// Drag start
// ---------------------------------------------------------------------------

function onDragStart(event) {
  const cardEl = event.target.closest?.('.card');
  const headerEl = event.target.closest?.('.column__header');

  if (cardEl) {
    drag = { type: 'card', id: cardEl.dataset.cardId };
    cardEl.classList.add('card--dragging');
  } else if (headerEl) {
    const columnEl = headerEl.closest('.column');
    drag = { type: 'column', id: columnEl.dataset.columnId };
    columnEl.classList.add('column--dragging');
  } else {
    return;
  }

  event.dataTransfer.effectAllowed = 'move';
  // Firefox refuses to start a drag unless data is set.
  event.dataTransfer.setData('text/plain', drag.id);
}

// ---------------------------------------------------------------------------
// Drag over: show where the item will land
// ---------------------------------------------------------------------------

function onDragOver(event) {
  if (!drag) return;
  event.preventDefault(); // needed to allow dropping

  if (drag.type === 'card') {
    handleCardDragOver(event);
  } else if (drag.type === 'column') {
    handleColumnDragOver(event);
  }
}

function handleCardDragOver(event) {
  const columnEl = event.target.closest?.('.column');
  if (!columnEl) {
    // Pointer is outside any column (e.g. board background): cancel the drop.
    removeIndicator();
    dropTarget = null;
    return;
  }

  const { beforeEl, beforeCardId } = computeInsertPosition(
    columnEl,
    event.clientY,
    drag.id
  );

  const cardsList = columnEl.querySelector('.column__cards');
  if (beforeEl) cardsList.insertBefore(indicator, beforeEl);
  else cardsList.append(indicator);

  dropTarget = { columnId: columnEl.dataset.columnId, beforeCardId };
}

function computeInsertPosition(columnEl, clientY, draggedCardId) {
  const cardEls = [...columnEl.querySelectorAll('.card')].filter(
    (cardEl) => cardEl.dataset.cardId !== draggedCardId
  );

  for (const cardEl of cardEls) {
    const rect = cardEl.getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) {
      return { beforeEl: cardEl, beforeCardId: cardEl.dataset.cardId };
    }
  }
  return { beforeEl: null, beforeCardId: null };
}

function handleColumnDragOver(event) {
  const columnEl = event.target.closest?.('.column');
  clearColumnIndicators();
  if (!columnEl || columnEl.dataset.columnId === drag.id) {
    dropTarget = null;
    return;
  }

  const rect = columnEl.getBoundingClientRect();
  const position = event.clientX < rect.left + rect.width / 2 ? 'before' : 'after';
  columnEl.classList.add(position === 'before' ? 'drop-before' : 'drop-after');
  dropTarget = { columnId: columnEl.dataset.columnId, position };
}

// ---------------------------------------------------------------------------
// Drop: apply the move
// ---------------------------------------------------------------------------

function onDrop(event) {
  if (!drag) return;
  event.preventDefault();

  if (drag.type === 'card' && dropTarget?.columnId) {
    const { columnId, beforeCardId } = dropTarget;
    store.moveCard(drag.id, columnId, beforeCardId);
    showToast('Card moved.', 'info');
  } else if (drag.type === 'column' && dropTarget?.columnId) {
    const { columnId, position } = dropTarget;
    store.moveColumnRelative(drag.id, columnId, position);
  }

  cleanup();
}

// ---------------------------------------------------------------------------
// Cleanup
// ---------------------------------------------------------------------------

function onDragLeave(event) {
  // Only react when the pointer truly leaves the board.
  if (event.relatedTarget && board().contains(event.relatedTarget)) return;
  removeIndicator();
  clearColumnIndicators();
  dropTarget = null;
}

function onDragEnd() {
  cleanup();
}

function cleanup() {
  removeIndicator();
  clearColumnIndicators();
  document.querySelectorAll('.card--dragging, .column--dragging').forEach((node) => {
    node.classList.remove('card--dragging', 'column--dragging');
  });
  drag = null;
  dropTarget = null;
}

function removeIndicator() {
  indicator.remove();
}

function clearColumnIndicators() {
  document.querySelectorAll('.drop-before, .drop-after').forEach((node) => {
    node.classList.remove('drop-before', 'drop-after');
  });
}
