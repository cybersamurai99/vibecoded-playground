/**
 * Board rendering. Rebuilds the visible board (columns + cards) from state
 * and applies the active filter. Click handling uses event delegation.
 *
 * The `app` object passed in provides:
 *   state, matcher(), isDoneColumn(id), filterSnapshot()
 *   onCardDrop(cardId, toColId, toIndex), onColumnDrop(from, to)
 *   openCardEditor(cardId, columnId), openAddColumnDialog()
 *   openColumnMenu(anchorEl, columnId), toastCardMoved(cardId, toColId)
 */
import { el, clear } from './ui.js';
import { LABELS, getLabel } from './labels.js';
import { attachDnd } from './dnd.js';
import { hasActiveFilters } from './filters.js';

let boardEl = null;
let dndController = null;

export function initBoard(container, app) {
  boardEl = container;
  boardEl.addEventListener('click', (e) => handleClick(e, app));
  dndController = attachDnd(boardEl, {
    getCardId: (node) => node.dataset.cardId,
    getColumnId: (node) => node.dataset.columnId,
    getColumnIndex: (headerNode) => {
      const col = headerNode.closest('.column');
      if (!col) return null;
      return [...boardEl.querySelectorAll('.column')].indexOf(col);
    },
    onCardDrop: (cardId, toColumnId, toIndex) => {
      const moved = app.onCardDrop(cardId, toColumnId, toIndex);
      if (moved) {
        app.render();
        app.toastCardMoved(cardId, toColumnId);
      }
    },
    onColumnDrop: (fromIndex, toIndex) => {
      app.onColumnDrop(fromIndex, toIndex);
      app.render();
    },
  });
}

function labelChip(labelId) {
  const label = getLabel(labelId);
  if (!label) return null;
  const chip = el('span', { class: 'label-chip', title: label.name },
    el('span', { class: 'label-dot', style: `background:${label.fg}` }),
    label.name
  );
  chip.style.color = label.fg;
  chip.style.background = label.bg;
  chip.style.borderColor = `${label.fg}55`;
  return chip;
}

function assigneeBadge(name) {
  if (!name) return null;
  const initials = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return el('span', { class: 'assignee-badge', title: `Assignee: ${name}` },
    el('span', { class: 'assignee-avatar' }, initials),
    name
  );
}

function cardNode(card, isDone) {
  const node = el('div', { class: `card${isDone ? ' done' : ''}`, 'data-card-id': card.id });

  if (isDone) node.append(el('span', { class: 'card-check', 'aria-label': 'Completed' }, '✓'));
  node.append(el('p', { class: 'card-title' }, card.title));
  if (card.description) node.append(el('p', { class: 'card-desc' }, card.description));

  const meta = el('div', { class: 'card-meta' });
  for (const id of card.labelIds) {
    const chip = labelChip(id);
    if (chip) meta.append(chip);
  }
  const badge = assigneeBadge(card.assignee);
  if (badge) meta.append(badge);
  if (meta.childNodes.length) node.append(meta);

  return node;
}

function renderColumn(column, state, app, filtered) {
  const isDone = app.isDoneColumn(column.id);
  const matcher = app.matcher();

  const visibleCards = column.cardIds
    .map((id) => state.cards[id])
    .filter((card) => card && (!matcher || matcher(card)));

  const list = el('div', { class: 'card-list' });
  if (visibleCards.length === 0) {
    list.append(el('div', { class: 'empty-col-hint' },
      filtered ? 'No cards match the filters' : 'No cards yet — add one below'
    ));
  } else {
    for (const card of visibleCards) list.append(cardNode(card, isDone));
  }

  const addBtn = el('button', { class: 'add-card-btn', 'data-action': 'add-card' }, '+ Add card');

  const header = el('div', { class: 'column-header' },
    el('span', { class: 'drag-handle', 'aria-hidden': 'true', title: 'Drag to reorder column' }, '⠿'),
    el('h3', { class: 'column-title' }, column.title),
    el('span', { class: 'column-count' }, String(visibleCards.length)),
    el('div', { class: 'column-menu' },
      el('button', {
        class: 'icon-btn',
        'data-action': 'column-menu',
        title: 'Column actions',
        'aria-label': `Actions for column ${column.title}`,
      }, '⋮')
    )
  );

  return el('section', {
    class: 'column',
    'data-column-id': column.id,
    'aria-label': `Column: ${column.title}`,
  }, header, list, addBtn);
}

export function render(state, app) {
  if (!boardEl) return;
  clear(boardEl);

  const filtered = hasActiveFilters(app.filterSnapshot());

  if (state.columns.length === 0) {
    boardEl.append(
      el('div', { class: 'board-empty' },
        el('div', { class: 'big' }, '🗂'),
        el('div', { style: 'font-weight:600; margin-bottom:6px' }, 'Your board is empty'),
        el('div', { style: 'margin-bottom:16px' }, 'Add a column to get started'),
        el('button', { class: 'btn primary', onclick: () => app.openAddColumnDialog() }, '+ Add column')
      )
    );
  } else {
    for (const col of state.columns) {
      boardEl.append(renderColumn(col, state, app, filtered));
    }
    boardEl.append(
      el('div', { class: 'add-column-row' },
        el('button', { class: 'add-column', 'data-action': 'add-column' }, '+ Add column')
      )
    );
  }

  dndController?.rewire();
}

function handleClick(e, app) {
  const actionEl = e.target.closest('[data-action]');
  const column = e.target.closest('.column');
  const card = e.target.closest('.card');
  const columnId = column?.dataset.columnId;

  if (actionEl) {
    const action = actionEl.dataset.action;
    if (action === 'add-card') {
      e.stopPropagation();
      app.openCardEditor(null, columnId);
      return;
    }
    if (action === 'add-column') {
      app.openAddColumnDialog();
      return;
    }
    if (action === 'column-menu') {
      e.stopPropagation();
      app.openColumnMenu(actionEl, columnId);
      return;
    }
  }

  if (card?.dataset.cardId) {
    app.openCardEditor(card.dataset.cardId, columnId);
  }
}

/** Refresh the label + assignee filter dropdowns to reflect current state. */
export function renderFilterOptions(state, { labelSelect, assigneeSelect }) {
  const usedLabels = new Set();
  for (const card of Object.values(state.cards)) {
    for (const id of card.labelIds) usedLabels.add(id);
  }

  const usedAssignees = new Set();
  for (const card of Object.values(state.cards)) {
    if (card.assignee) usedAssignees.add(card.assignee);
  }

  const keepLabel = labelSelect.value;
  const keepAssignee = assigneeSelect.value;

  clear(labelSelect);
  labelSelect.append(el('option', { value: '' }, 'All labels'));
  for (const label of LABELS) {
    if (usedLabels.has(label.id) || label.id === keepLabel) {
      labelSelect.append(el('option', { value: label.id }, label.name));
    }
  }
  labelSelect.value = keepLabel;

  clear(assigneeSelect);
  assigneeSelect.append(el('option', { value: '' }, 'All assignees'));
  const sortedAssignees = [...usedAssignees].sort((a, b) => a.localeCompare(b));
  for (const name of sortedAssignees) {
    if (name === keepAssignee || usedAssignees.has(name)) {
      assigneeSelect.append(el('option', { value: name }, name));
    }
  }
  assigneeSelect.value = keepAssignee;
}
