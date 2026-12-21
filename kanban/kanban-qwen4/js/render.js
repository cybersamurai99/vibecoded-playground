/**
 * Rendering: turns store state + filter state into DOM.
 *
 * The whole board is re-rendered on every change - simple and fast enough
 * for a personal board. Interaction wiring lives in dnd.js / main.js via
 * event delegation, so re-rendering never loses handlers.
 */

import { el } from './util.js';
import * as store from './store.js';
import * as filters from './filters.js';
import { confirmDialog } from './modal.js';
import { showToast } from './toast.js';
import { openCardEditor } from './card-editor.js';

const boardElement = () => document.getElementById('board');

/** Callbacks main.js registers so the editor can trigger re-render/toasts. */
let editorCallbacks = null;
export function setEditorCallbacks(callbacks) {
  editorCallbacks = callbacks;
}

/** Full render pass: board, filter controls, archive badge. */
export function render() {
  renderBoard();
  renderFilterOptions();
  renderArchiveBadge();
}

// ---------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------

function renderBoard() {
  const state = store.getState();
  const board = boardElement();
  board.replaceChildren();
  document.getElementById('no-results-banner')?.remove();

  if (state.columns.length === 0) {
    board.append(
      el(
        'div',
        { class: 'board-empty' },
        el('p', { class: 'board-empty__title' }, 'Your board is empty'),
        el('p', { class: 'muted' }, 'Add your first column to start organising tasks.'),
        el(
          'button',
          { type: 'button', class: 'btn btn--primary', id: 'add-first-column' },
          '+ Add column'
        )
      )
    );
    return;
  }

  const filtering = filters.isFilterActive();
  let visibleCardCount = 0;

  for (const column of state.columns) {
    const visibleCards = column.cards.filter(filters.matchesCard);
    visibleCardCount += visibleCards.length;
    board.append(renderColumn(column, visibleCards, filtering));
  }

  board.append(
    el(
      'button',
      { type: 'button', class: 'add-column-button', id: 'add-column' },
      '+ Add column'
    )
  );

  if (filtering && visibleCardCount === 0) {
    board.before(renderNoResultsBanner());
  }
}

function renderNoResultsBanner() {
  return el(
    'div',
    { class: 'no-results', id: 'no-results-banner', role: 'status' },
    el('span', {}, 'No cards match your filters.'),
    el(
      'button',
      { type: 'button', class: 'btn btn--ghost btn--small', id: 'clear-filters-banner' },
      'Clear filters'
    )
  );
}

function renderColumn(column, visibleCards, filtering) {
  const isDone = store.isDoneColumn(column);

  const title = el(
    'h2',
    {
      class: 'column__title',
      title: 'Click to rename',
      tabindex: 0,
      onclick: () => startColumnRename(column.id),
      onkeydown: (event) => {
        if (event.key === 'Enter') startColumnRename(column.id);
      },
    },
    column.title
  );

  const count = el(
    'span',
    { class: 'column__count', title: 'Number of cards' },
    filtering && visibleCards.length !== column.cards.length
      ? `${visibleCards.length}/${column.cards.length}`
      : String(column.cards.length)
  );

  const header = el(
    'div',
    {
      class: 'column__header',
      draggable: 'true',
      'aria-label': `${column.title} column header (drag to reorder)`,
    },
    title,
    el(
      'div',
      { class: 'column__header-actions' },
      count,
      iconButton('←', 'Move column left', () => store.moveColumn(column.id, -1)),
      iconButton('→', 'Move column right', () => store.moveColumn(column.id, 1)),
      iconButton('+', 'Add card to this column', () => openCreateCard(column.id)),
      iconButton('✕', 'Archive this column', () => deleteColumn(column.id), 'icon-button--danger')
    )
  );

  const cardsList = el(
    'div',
    {
      class: 'column__cards',
      dataset: { columnId: column.id },
      'aria-label': `Cards in ${column.title}`,
    },
    ...visibleCards.map((card) => renderCard(card, column, isDone))
  );

  if (visibleCards.length === 0) {
    cardsList.append(
      el(
        'div',
        { class: 'column__empty' },
        filtering
          ? column.cards.length === 0
            ? 'No cards yet.'
            : 'No cards match the filters.'
          : 'No cards yet. Drag one here or press +.'
      )
    );
  }

  return el(
    'section',
    {
      class: `column${isDone ? ' column--done' : ''}`,
      dataset: { columnId: column.id },
      'aria-label': `${column.title} column`,
    },
    header,
    cardsList
  );
}

function iconButton(symbol, ariaLabel, onClick, extraClass = '') {
  return el(
    'button',
    {
      type: 'button',
      class: `icon-button ${extraClass}`.trim(),
      'aria-label': ariaLabel,
      title: ariaLabel,
      onclick: (event) => {
        event.stopPropagation();
        onClick();
      },
    },
    symbol
  );
}

function renderCard(card, column, isDone) {
  const state = store.getState();

  const labelChips = card.labels
    .map((labelId) => state.labels.find((label) => label.id === labelId))
    .filter(Boolean)
    .map((label) =>
      el(
        'span',
        { class: 'label-chip', title: label.name },
        el('span', {
          class: 'label-chip__dot',
          style: { background: label.color },
          'aria-hidden': 'true',
        }),
        label.name
      )
    );

  const assignee = card.assignee?.trim()
    ? el(
        'span',
        { class: 'card__assignee', title: `Assignee: ${card.assignee}` },
        el('span', { class: 'card__avatar', 'aria-hidden': 'true' }, initials(card.assignee)),
        el('span', { class: 'card__assignee-name' }, card.assignee)
      )
    : null;

  return el(
    'article',
    {
      class: 'card',
      draggable: 'true',
      dataset: { cardId: card.id, columnId: column.id },
      tabindex: 0,
      'aria-label': `Card: ${card.title}`,
      onclick: () => openEditCard(card.id, column.id),
      onkeydown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openEditCard(card.id, column.id);
        }
      },
    },
    isDone
      ? el('span', { class: 'card__done', title: 'Done', 'aria-label': 'Completed' }, '✓')
      : null,
    el('h3', { class: 'card__title' }, card.title),
    card.description ? el('p', { class: 'card__description' }, card.description) : null,
    labelChips.length || assignee
      ? el('div', { class: 'card__meta' }, ...labelChips, ...(assignee ? [assignee] : []))
      : null
  );
}

function initials(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

// ---------------------------------------------------------------------------
// Column renaming (inline edit on the title)
// ---------------------------------------------------------------------------

function startColumnRename(columnId) {
  const column = store.getState().columns.find((col) => col.id === columnId);
  if (!column) return;

  const titleEl = document.querySelector(
    `.column[data-column-id="${columnId}"] .column__title`
  );
  if (!titleEl || titleEl.dataset.renaming === 'true') return;

  titleEl.dataset.renaming = 'true';
  const input = el('input', {
    type: 'text',
    class: 'column__rename-input',
    value: column.title,
    'aria-label': 'Column title',
    maxlength: 60,
  });

  let settled = false;
  const finish = (save) => {
    if (settled) return;
    settled = true;
    if (save) {
      const value = input.value.trim();
      if (value && value !== column.title) {
        store.renameColumn(columnId, value); // triggers re-render via subscription
        showToast(`Column renamed to "${value}".`, 'success');
        return;
      }
    }
    render(); // restore the title element
  };

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') finish(true);
    if (event.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));

  titleEl.replaceWith(input);
  input.focus();
  input.select();
}

// ---------------------------------------------------------------------------
// Column delete (archives the column together with its cards)
// ---------------------------------------------------------------------------

async function deleteColumn(columnId) {
  const column = store.getState().columns.find((col) => col.id === columnId);
  if (!column) return;

  const cardCount = column.cards.length;
  const confirmed = await confirmDialog({
    title: 'Archive column?',
    message:
      cardCount > 0
        ? `Column "${column.title}" and its ${cardCount} card${cardCount === 1 ? '' : 's'} ` +
          'will be moved to the archive. You can restore them from the archive panel.'
        : `Column "${column.title}" will be moved to the archive.`,
    confirmLabel: 'Archive column',
    danger: true,
  });

  if (!confirmed) return;
  store.archiveColumn(columnId);
  showToast(`Column "${column.title}" archived.`, 'info');
}

// ---------------------------------------------------------------------------
// Card create / edit entry points
// ---------------------------------------------------------------------------

function openCreateCard(columnId) {
  openCardEditor({
    card: null,
    columnId,
    onSaved: () => editorCallbacks?.onChanged(),
  });
}

function openEditCard(cardId, columnId) {
  const card = store
    .getState()
    .columns.find((col) => col.id === columnId)
    ?.cards.find((c) => c.id === cardId);
  if (!card) return;

  openCardEditor({
    card,
    columnId,
    onSaved: () => editorCallbacks?.onChanged(),
    onDeleted: () => editorCallbacks?.onChanged(),
  });
}

// ---------------------------------------------------------------------------
// Filter controls (label + assignee options) and archive badge
// ---------------------------------------------------------------------------

function renderFilterOptions() {
  const state = store.getState();
  const current = filters.getFilters();

  // Labels: used labels first, then the rest of the catalog.
  const labelSelect = document.getElementById('filter-label');
  if (labelSelect) {
    const usedIds = new Set(store.getUsedLabels().map((label) => label.id));
    const ordered = [
      ...state.labels.filter((label) => usedIds.has(label.id)),
      ...state.labels.filter((label) => !usedIds.has(label.id)),
    ];

    labelSelect.replaceChildren(
      el('option', { value: '' }, 'All labels'),
      ...ordered.map((label) =>
        el('option', { value: label.id, selected: label.id === current.labelId }, label.name)
      )
    );
    if (current.labelId && !state.labels.some((label) => label.id === current.labelId)) {
      filters.setFilter('labelId', '');
      labelSelect.value = '';
    }
  }

  // Assignees: only names that actually exist on board cards.
  const assigneeSelect = document.getElementById('filter-assignee');
  if (assigneeSelect) {
    const assignees = filters.getDistinctAssignees(state.columns);
    assigneeSelect.replaceChildren(
      el('option', { value: '' }, 'All assignees'),
      ...assignees.map((name) =>
        el('option', { value: name, selected: name === current.assignee }, name)
      )
    );
    if (current.assignee && !assignees.includes(current.assignee)) {
      filters.setFilter('assignee', '');
      assigneeSelect.value = '';
    }
  }

  const clearButton = document.getElementById('clear-filters');
  if (clearButton) {
    clearButton.hidden = !filters.isFilterActive();
  }
}

function renderArchiveBadge() {
  const badge = document.getElementById('archive-count');
  if (!badge) return;
  const { total } = store.getArchiveCounts();
  badge.textContent = String(total);
  badge.hidden = total === 0;
}
