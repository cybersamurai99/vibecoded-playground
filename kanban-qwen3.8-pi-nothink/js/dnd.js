/**
 * Native HTML5 drag-and-drop for:
 *  - cards: between columns and reordering within a column
 *  - column headers: reordering columns
 *
 * The module exposes `attachDnd(app)` where `app` provides:
 *   onCardDrop(cardId, toColumnId, toIndex)
 *   onColumnDrop(fromIndex, toIndex)
 *   getCardId(element)  /  getColumnIndex(element)
 */

const CARD_TYPE = 'application/x-kanban-card';
const COLUMN_TYPE = 'application/x-kanban-column';

function isCardDrag(e) {
  return e.dataTransfer?.types?.includes(CARD_TYPE);
}

function isColumnDrag(e) {
  return e.dataTransfer?.types?.includes(COLUMN_TYPE);
}

/** Compute 0-based insertion index from cursor Y over the card list. */
function indexFromPoint(cardList, clientY) {
  const cards = [...cardList.querySelectorAll('.card:not(.drag-ghost)')];
  let index = cards.length;
  for (let i = 0; i < cards.length; i++) {
    const rect = cards[i].getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) {
      index = i;
      break;
    }
  }
  return index;
}

function addDragListenersForCard(card, app) {
  card.draggable = true;

  card.addEventListener('dragstart', (e) => {
    const cardId = app.getCardId(card);
    if (!cardId) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(CARD_TYPE, cardId);
    e.dataTransfer.effectAllowed = 'move';
    // Delay so the browser captures the drag image before we dim it.
    requestAnimationFrame(() => card.classList.add('drag-ghost'));
  });

  card.addEventListener('dragend', () => {
    card.classList.remove('drag-ghost');
    document.querySelectorAll('.column.drag-over').forEach((c) => c.classList.remove('drag-over'));
  });
}

function addDropTargetForColumn(column, app) {
  const cardList = column.querySelector('.card-list');

  column.addEventListener('dragover', (e) => {
    if (isCardDrag(e)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      column.classList.add('drag-over');
    }
  });

  column.addEventListener('dragleave', (e) => {
    if (!column.contains(e.relatedTarget)) {
      column.classList.remove('drag-over');
    }
  });

  column.addEventListener('drop', (e) => {
    if (!isCardDrag(e)) return;
    e.preventDefault();
    column.classList.remove('drag-over');
    const cardId = e.dataTransfer.getData(CARD_TYPE);
    if (!cardId) return;
    const toColumnId = app.getColumnId(column);
    const toIndex = indexFromPoint(cardList, e.clientY);
    app.onCardDrop(cardId, toColumnId, toIndex);
  });
}

function addDragListenersForHeader(header, app) {
  header.draggable = true;

  header.addEventListener('dragstart', (e) => {
    // Ignore if the drag originates from an input (rename mode).
    if (e.target.closest('input')) {
      e.preventDefault();
      return;
    }
    const index = app.getColumnIndex(header);
    if (index == null) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(COLUMN_TYPE, String(index));
    e.dataTransfer.effectAllowed = 'move';
    requestAnimationFrame(() => {
      header.closest('.column')?.classList.add('drag-ghost');
    });
  });

  header.addEventListener('dragend', () => {
    document.querySelectorAll('.column.drag-ghost').forEach((c) => c.classList.remove('drag-ghost'));
    document.querySelectorAll('.column.drag-over').forEach((c) => c.classList.remove('drag-over'));
  });

  header.addEventListener('dragover', (e) => {
    if (isColumnDrag(e)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      header.closest('.column')?.classList.add('drag-over');
    }
  });

  header.addEventListener('dragleave', (e) => {
    const col = header.closest('.column');
    if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
  });

  header.addEventListener('drop', (e) => {
    if (!isColumnDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    header.closest('.column')?.classList.remove('drag-over');
    const from = Number(e.dataTransfer.getData(COLUMN_TYPE));
    const to = app.getColumnIndex(header);
    if (Number.isNaN(from) || to == null || from === to) return;
    app.onColumnDrop(from, to);
  });
}

export function attachDnd(boardEl, app) {
  const wire = () => {
    boardEl.querySelectorAll('.card').forEach((card) => addDragListenersForCard(card, app));
    boardEl.querySelectorAll('.column-header').forEach((header) => addDragListenersForHeader(header, app));
    boardEl.querySelectorAll('.column').forEach((column) => addDropTargetForColumn(column, app));
  };

  wire();
  // Call `rewire` after any board re-render so new nodes get listeners.
  return { wire, rewire: wire };
}
