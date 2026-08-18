/**
 * App entry point: state ownership, wiring, and all action handlers.
 */
import * as S from './state.js';
import { makeFilter } from './filters.js';
import { toast, el } from './ui.js';
import { initBoard, render, renderFilterOptions } from './board.js';
import { initModals, openCardEditor, openColumnMenu, openConfirm } from './modals.js';
import { initArchive, renderArchive } from './archive.js';

// ---------- State ----------
let state = S.loadState();

const $ = (id) => document.getElementById(id);
const boardEl = $('board');
const archiveViewEl = $('archive-view');
const searchInput = $('search-input');
const searchClear = $('search-clear');
const labelFilter = $('label-filter');
const assigneeFilter = $('assignee-filter');
const archiveToggle = $('archive-toggle');
const themeToggle = $('theme-toggle');

let inArchiveView = false;

// ---------- Filter snapshot ----------
function filterSnapshot() {
  return {
    search: searchInput.value,
    labelId: labelFilter.value,
    assignee: assigneeFilter.value,
  };
}

function matcher() {
  return makeFilter(filterSnapshot());
}

// ---------- Theme ----------
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
  themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
}

function initTheme() {
  applyTheme(S.loadTheme());
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    S.saveTheme(next);
  });
}

// ---------- Persistence ----------
function commit() {
  S.saveState(state);
  renderAll();
}

function renderAll() {
  if (inArchiveView) {
    renderArchive(state, app);
  } else {
    render(state, app);
  }
  renderFilterOptions(state, { labelSelect: labelFilter, assigneeSelect: assigneeFilter });
}

// ---------- Done column detection ----------
function isDoneColumn(columnId) {
  const col = state.columns.find((c) => c.id === columnId);
  return col ? col.title.trim().toLowerCase() === 'done' : false;
}

// ---------- App actions ----------
const app = {
  state: () => state,
  matcher,
  filterSnapshot,
  isDoneColumn,

  render: () => renderAll(),

  onCardDrop(cardId, toColumnId, toIndex) {
    const ok = S.moveCard(state, cardId, toColumnId, toIndex);
    if (ok) commit();
    return ok;
  },

  onColumnDrop(fromIndex, toIndex) {
    S.moveColumn(state, fromIndex, toIndex);
    commit();
    toast('Column reordered', { type: 'success' });
  },

  toastCardMoved(cardId, toColumnId) {
    if (isDoneColumn(toColumnId)) {
      const card = state.cards[cardId];
      toast(`✓ “${card?.title || 'Card'}” marked done`, { type: 'success' });
    }
  },

  // ----- Cards -----
  openCardEditor(cardId, columnId) {
    const card = cardId ? state.cards[cardId] : null;
    openCardEditor({
      card,
      columnId,
      state,
      onSave: (data) => {
        if (card) {
          S.updateCard(state, card.id, data);
          commit();
          toast('Card updated', { type: 'success' });
        } else {
          S.createCard(state, columnId, data);
          commit();
          toast('Card added', { type: 'success' });
        }
      },
      onDelete: () => {
        openConfirm({
          title: 'Delete card',
          message: `Permanently delete “${card.title}”? This cannot be undone. (Use Archive to keep it recoverable.)`,
          confirmLabel: 'Delete forever',
          danger: true,
          onConfirm: () => {
            S.deleteCardToArchive(state, card.id);
            // Bypass archive: remove entry we just created.
            const idx = state.archivedCards.length - 1;
            state.archivedCards.splice(idx, 1);
            commit();
            toast('Card deleted', { type: 'success' });
          },
        });
      },
      onArchive: (id) => {
        S.deleteCardToArchive(state, id);
        commit();
        toast('Card archived', {
          type: 'success',
          actionLabel: 'Undo',
          onAction: () => {
            const idx = state.archivedCards.length - 1;
            if (idx >= 0) {
              S.restoreArchivedCard(state, idx);
              commit();
            }
          },
        });
      },
    });
  },

  // ----- Columns -----
  openAddColumnDialog() {
    const input = el('input', { type: 'text', placeholder: 'Column name', maxlength: '60' });
    const body = el('div', {},
      el('div', { class: 'field' },
        el('label', {}, 'Column name'),
        input
      )
    );
    const { modal, okBtn, cancelBtn } = openModalShell('Add column', body, input);
    const submit = () => {
      const title = input.value.trim();
      if (!title) { input.focus(); return; }
      closeModalShell(modal);
      S.addColumn(state, title);
      commit();
      toast('Column added', { type: 'success' });
    };
    okBtn.addEventListener('click', submit);
    cancelBtn.addEventListener('click', () => closeModalShell(modal));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  },

  openColumnMenu(anchor, columnId) {
    const col = state.columns.find((c) => c.id === columnId);
    if (!col) return;
    openColumnMenu(anchor, {
      title: col.title,
      onRename: () => app.renameColumn(col),
      onArchive: () => app.archiveColumn(col),
    });
  },

  renameColumn(col) {
    const columnEl = boardEl.querySelector(`.column[data-column-id="${col.id}"]`);
    const h3 = columnEl?.querySelector('.column-title');
    if (!h3) return;
    const input = el('input', { class: 'column-title-input', value: col.title, maxlength: '60' });
    h3.replaceWith(input);
    input.focus();
    input.select();

    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      const title = input.value.trim() || col.title;
      if (save && title !== col.title) {
        S.renameColumn(state, col.id, title);
        commit();
        toast('Column renamed', { type: 'success' });
      } else {
        renderAll();
      }
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
  },

  archiveColumn(col) {
    const cardCount = col.cardIds.length;
    openConfirm({
      title: 'Archive column',
      message:
        cardCount > 0
          ? `Archive “${col.title}” and its ${cardCount} card${cardCount === 1 ? '' : 's'}? ` +
            'Everything is moved to the archive where you can restore it later.'
          : `Archive the empty column “${col.title}”? You can restore it from the archive.`,
      confirmLabel: 'Archive',
      danger: false,
      onConfirm: () => {
        S.deleteColumnToArchive(state, col.id);
        commit();
        toast(`Column “${col.title}” archived`, {
          type: 'success',
          actionLabel: 'Undo',
          onAction: () => {
            const idx = state.archivedColumns.length - 1;
            if (idx >= 0) {
              S.restoreArchivedColumn(state, idx);
              commit();
            }
          },
        });
      },
    });
  },

  // ----- Archive view -----
  showArchive(show) {
    inArchiveView = show;
    boardEl.hidden = show;
    archiveViewEl.hidden = !show;
    archiveToggle.classList.toggle('active', show);
    renderAll();
  },

  restoreCard(index) {
    const card = S.restoreArchivedCard(state, index);
    commit();
    toast(`Restored “${card?.title || 'card'}”`, { type: 'success' });
  },

  restoreColumn(index) {
    const col = S.restoreArchivedColumn(state, index);
    commit();
    toast(`Restored column “${col?.title || ''}”`, { type: 'success' });
  },

  purgeCard(index) {
    const card = state.archivedCards[index]?.card;
    openConfirm({
      title: 'Delete card forever',
      message: `Permanently delete “${card?.title || 'this card'}”? This cannot be undone.`,
      confirmLabel: 'Delete forever',
      danger: true,
      onConfirm: () => {
        S.purgeArchivedCard(state, index);
        commit();
        toast('Card permanently deleted', { type: 'danger' });
      },
    });
  },

  purgeColumn(index) {
    const entry = state.archivedColumns[index];
    openConfirm({
      title: 'Delete column forever',
      message: `Permanently delete column “${entry?.title || ''}” and its ${entry?.cards.length ?? 0} card(s)? This cannot be undone.`,
      confirmLabel: 'Delete forever',
      danger: true,
      onConfirm: () => {
        S.purgeArchivedColumn(state, index);
        commit();
        toast('Column permanently deleted', { type: 'danger' });
      },
    });
  },
};

// ---------- Minimal modal shell for the add-column dialog ----------
function openModalShell(title, body, focusEl) {
  const modalRoot = document.getElementById('modal-root');
  const overlay = el('div', { class: 'modal-overlay' });
  const cancelBtn = el('button', { class: 'btn' }, 'Cancel');
  const okBtn = el('button', { class: 'btn primary' }, 'Add');
  const modal = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
    el('div', { class: 'modal-header' },
      el('h2', {}, title),
      el('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: () => closeModalShell(modal) }, '✕')
    ),
    el('div', { class: 'modal-body' }, body),
    el('div', { class: 'modal-footer' }, cancelBtn, okBtn)
  );
  overlay.append(modal);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) closeModalShell(modal); });
  modalRoot.append(overlay);
  if (focusEl) focusEl.focus();
  return { modal, okBtn, cancelBtn };
}

function closeModalShell(modal) {
  modal.closest('.modal-overlay')?.remove();
}

// ---------- Init ----------
function init() {
  initTheme();
  initModals();
  initBoard(boardEl, app);
  initArchive();

  // Search
  const onSearchInput = () => {
    searchClear.hidden = searchInput.value.length === 0;
    renderAll();
  };
  searchInput.addEventListener('input', onSearchInput);
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    searchInput.focus();
    onSearchInput();
  });

  // Filters
  labelFilter.addEventListener('change', () => renderAll());
  assigneeFilter.addEventListener('change', () => renderAll());

  // Archive toggle
  archiveToggle.addEventListener('click', () => app.showArchive(!inArchiveView));
  $('archive-back').addEventListener('click', () => app.showArchive(false));

  renderAll();
}

document.addEventListener('DOMContentLoaded', init);
