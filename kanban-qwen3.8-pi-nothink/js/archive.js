/**
 * Archive view rendering (archived cards + archived columns with
 * restore and permanent-delete actions).
 */
import { el, clear } from './ui.js';
import { getLabel } from './labels.js';

let cardsListEl = null;
let columnsListEl = null;

export function initArchive() {
  cardsListEl = document.getElementById('archived-cards');
  columnsListEl = document.getElementById('archived-columns');
}

function fmtDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function labelSummary(labelIds) {
  const names = (labelIds || []).map((id) => getLabel(id)?.name).filter(Boolean);
  return names.join(', ');
}

export function renderArchive(state, app) {
  clear(cardsListEl);
  clear(columnsListEl);

  if (state.archivedCards.length === 0) {
    cardsListEl.append(el('div', { class: 'archive-empty' }, 'No archived cards.'));
  } else {
    state.archivedCards.forEach((entry, index) => {
      const card = entry.card;
      cardsListEl.append(
        el('div', { class: 'archive-item' },
          el('div', { class: 'archive-item-info' },
            el('div', { class: 'archive-item-title' }, card.title),
            el('div', { class: 'archive-item-sub' },
              [
                `Archived ${fmtDate(entry.archivedAt)}`,
                card.assignee ? `Assignee: ${card.assignee}` : '',
                labelSummary(card.labelIds) ? `Labels: ${labelSummary(card.labelIds)}` : '',
              ].filter(Boolean).join(' · ')
            )
          ),
          el('button', { class: 'btn primary', onclick: () => app.restoreCard(index) }, '↩ Restore'),
          el('button', { class: 'btn danger', onclick: () => app.purgeCard(index) }, 'Delete forever')
        )
      );
    });
  }

  if (state.archivedColumns.length === 0) {
    columnsListEl.append(el('div', { class: 'archive-empty' }, 'No archived columns.'));
  } else {
    state.archivedColumns.forEach((entry, index) => {
      columnsListEl.append(
        el('div', { class: 'archive-item' },
          el('div', { class: 'archive-item-info' },
            el('div', { class: 'archive-item-title' }, entry.title),
            el('div', { class: 'archive-item-sub' },
              `${entry.cards.length} card${entry.cards.length === 1 ? '' : 's'} · Archived ${fmtDate(entry.archivedAt)}`
            )
          ),
          el('button', { class: 'btn primary', onclick: () => app.restoreColumn(index) }, '↩ Restore'),
          el('button', { class: 'btn danger', onclick: () => app.purgeColumn(index) }, 'Delete forever')
        )
      );
    });
  }
}
