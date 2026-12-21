/**
 * Archive panel: a slide-over listing archived cards and columns.
 *
 * Archived items can be restored (cards return to their original column
 * when it still exists, otherwise to the first column; columns return to
 * the end of the board) or permanently deleted.
 */

import { el, formatDate } from './util.js';
import * as store from './store.js';
import { confirmDialog } from './modal.js';
import { showToast } from './toast.js';

const panel = () => document.getElementById('archive-panel');
const backdrop = () => document.getElementById('archive-backdrop');
let hideTimer = null;

export function initArchivePanel() {
  document.getElementById('archive-backdrop').addEventListener('click', closeArchive);
  document.getElementById('archive-close').addEventListener('click', closeArchive);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) closeArchive();
  });
}

export function toggleArchive() {
  if (isOpen()) closeArchive();
  else openArchive();
}

export function isOpen() {
  return !panel().hidden;
}

export function openArchive() {
  clearTimeout(hideTimer);
  renderArchive();
  panel().hidden = false;
  backdrop().hidden = false;
  requestAnimationFrame(() => {
    panel().classList.add('archive-panel--open');
    backdrop().classList.add('archive-backdrop--visible');
  });
}

export function closeArchive() {
  panel().classList.remove('archive-panel--open');
  backdrop().classList.remove('archive-backdrop--visible');
  // Wait for the slide-out transition before hiding.
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    panel().hidden = true;
    backdrop().hidden = true;
  }, 200);
}

/** Re-render the list (called on open and after every store change). */
export function renderArchive() {
  const state = store.getState();
  const list = document.getElementById('archive-list');
  list.replaceChildren();

  const { cards, columns } = state.archive;

  if (cards.length === 0 && columns.length === 0) {
    list.append(
      el(
        'div',
        { class: 'archive-empty' },
        el('p', { class: 'archive-empty__title' }, 'Nothing archived'),
        el('p', { class: 'muted' }, 'Deleted cards and columns show up here.')
      )
    );
    return;
  }

  if (columns.length > 0) {
    list.append(
      el('h3', { class: 'archive__section-title' }, `Columns (${columns.length})`),
      ...columns.map(renderArchivedColumn)
    );
  }

  if (cards.length > 0) {
    list.append(
      el('h3', { class: 'archive__section-title' }, `Cards (${cards.length})`),
      ...cards.map(renderArchivedCard)
    );
  }
}

function renderArchivedColumn(entry) {
  const cardCount = entry.column.cards.length;
  return el(
    'div',
    { class: 'archive-item' },
    el(
      'div',
      { class: 'archive-item__info' },
      el('strong', {}, entry.column.title),
      el(
        'span',
        { class: 'muted small' },
        `${cardCount} card${cardCount === 1 ? '' : 's'} · archived ${formatDate(entry.archivedAt)}`
      )
    ),
    el(
      'div',
      { class: 'archive-item__actions' },
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn--ghost btn--small',
          onclick: () => {
            store.restoreArchivedColumn(entry.id);
            showToast(`Column "${entry.column.title}" restored.`, 'success');
          },
        },
        'Restore'
      ),
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn--danger-ghost btn--small',
          onclick: () => purgeColumn(entry),
        },
        'Delete'
      )
    )
  );
}

function renderArchivedCard(entry) {
  return el(
    'div',
    { class: 'archive-item' },
    el(
      'div',
      { class: 'archive-item__info' },
      el('strong', {}, entry.card.title),
      el(
        'span',
        { class: 'muted small' },
        `from "${entry.fromColumnTitle}" · archived ${formatDate(entry.archivedAt)}`
      )
    ),
    el(
      'div',
      { class: 'archive-item__actions' },
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn--ghost btn--small',
          onclick: () => {
            const result = store.restoreArchivedCard(entry.id);
            if (result) {
              showToast(`Card restored to "${result.columnName}".`, 'success');
            }
          },
        },
        'Restore'
      ),
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn--danger-ghost btn--small',
          onclick: () => purgeCard(entry),
        },
        'Delete'
      )
    )
  );
}

async function purgeCard(entry) {
  const confirmed = await confirmDialog({
    title: 'Delete permanently?',
    message: `"${entry.card.title}" will be removed for good. This cannot be undone.`,
    confirmLabel: 'Delete forever',
    danger: true,
  });
  if (!confirmed) return;
  store.purgeArchivedCard(entry.id);
  showToast('Card permanently deleted.', 'info');
}

async function purgeColumn(entry) {
  const cardCount = entry.column.cards.length;
  const confirmed = await confirmDialog({
    title: 'Delete permanently?',
    message:
      `Column "${entry.column.title}"` +
      (cardCount > 0 ? ` and its ${cardCount} card${cardCount === 1 ? '' : 's'}` : '') +
      ' will be removed for good. This cannot be undone.',
    confirmLabel: 'Delete forever',
    danger: true,
  });
  if (!confirmed) return;
  store.purgeArchivedColumn(entry.id);
  showToast('Column permanently deleted.', 'info');
}
