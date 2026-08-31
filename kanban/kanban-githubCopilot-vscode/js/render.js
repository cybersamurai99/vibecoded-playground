import { LABEL_OPTIONS } from './state.js';

export function getLabelMap() {
  return Object.fromEntries(LABEL_OPTIONS.map((label) => [label.id, label]));
}

export function buildBoardMarkup(columns, filters) {
  const searchTerm = (filters.search || '').trim().toLowerCase();

  return columns
    .map((column) => {
      const cards = column.cards
        .filter((card) => {
          const matchesSearch =
            !searchTerm ||
            `${card.title} ${card.description}`.toLowerCase().includes(searchTerm);
          const matchesLabel =
            filters.label === 'all' || (card.labels || []).includes(filters.label);
          const matchesAssignee =
            filters.assignee === 'all' ||
            (card.assignee || '').toLowerCase() === filters.assignee.toLowerCase();

          return matchesSearch && matchesLabel && matchesAssignee;
        })
        .map((card) => buildCardMarkup(card, column.id))
        .join('');

      const cardCount = column.cards.length;

      return `
        <section class="column" data-column-id="${column.id}" draggable="true">
          <div class="column-header" data-column-id="${column.id}" draggable="true">
            <div class="column-title-group">
              <span class="column-title">${escapeHtml(column.title)}</span>
              <span class="column-meta">${cardCount} card${cardCount === 1 ? '' : 's'}</span>
            </div>
            <div class="column-actions">
              <button class="icon-btn add-card-btn" type="button" data-column-id="${column.id}" aria-label="Add card to ${escapeHtml(column.title)}">＋</button>
              <button class="icon-btn rename-column-btn" type="button" data-column-id="${column.id}" aria-label="Rename ${escapeHtml(column.title)}">✎</button>
              <button class="icon-btn delete-column-btn" type="button" data-column-id="${column.id}" aria-label="Delete ${escapeHtml(column.title)}">🗑</button>
            </div>
          </div>
          <div class="column-body" data-column-id="${column.id}">
            ${cards || '<div class="empty-state">No matching cards in this column.</div>'}
            <button class="small-btn add-card-bottom-btn" type="button" data-column-id="${column.id}">+ Add card</button>
          </div>
        </section>
      `;
    })
    .join('');
}

export function buildArchiveMarkup(archiveItems) {
  if (!archiveItems.length) {
    return '<div class="empty-state">Your archive is empty.</div>';
  }

  return archiveItems
    .map((item) => {
      const title = item.title || 'Untitled item';
      const description = item.description ? `<p class="card-description">${escapeHtml(item.description)}</p>` : '';
      const assignee = item.assignee ? `<span class="assignee-pill">👤 ${escapeHtml(item.assignee)}</span>` : '';
      const meta = `<span class="archive-kicker">${item.type === 'column' ? 'Column' : 'Card'}</span>`;

      return `
        <div class="archive-item">
          <div class="archive-item-header">
            ${meta}
            <span class="column-meta">${item.type === 'column' ? `${item.cards?.length || 0} cards` : 'Archived card'}</span>
          </div>
          <h3>${escapeHtml(title)}</h3>
          ${description}
          <div class="card-footer" style="margin-top: 10px; justify-content: flex-start;">
            ${assignee}
          </div>
          <div class="archive-item-actions">
            <button class="small-btn restore-item-btn" type="button" data-item-id="${item.id}">Restore</button>
            <button class="small-btn danger-btn remove-item-btn" type="button" data-item-id="${item.id}">Delete</button>
          </div>
        </div>
      `;
    })
    .join('');
}

export function buildCardMarkup(card, columnId) {
  const labelMarkup = (card.labels || [])
    .map((labelId) => {
      const label = getLabelMap()[labelId];
      if (!label) return '';

      return `
        <span class="label-chip">
          <span class="label-dot" style="background: ${label.color};"></span>
          ${label.name}
        </span>
      `;
    })
    .join('');

  const assigneeMarkup = card.assignee
    ? `<span class="assignee-pill">👤 ${escapeHtml(card.assignee)}</span>`
    : '<span></span>';
  const doneMarkup = card.done
    ? '<span class="card-done-badge" aria-label="Completed">✓</span>'
    : '';

  return `
    <article class="card" data-card-id="${card.id}" data-column-id="${columnId}" draggable="true">
      <div class="card-header">
        <div class="card-title">${escapeHtml(card.title)}</div>
        ${doneMarkup}
      </div>
      <div class="card-description">${escapeHtml(card.description || 'No description given.')}</div>
      <div class="card-labels">${labelMarkup || '<span class="column-meta">No labels</span>'}</div>
      <div class="card-footer">
        ${assigneeMarkup}
        <div class="card-actions">
          <button class="small-btn edit-card-btn" type="button" data-card-id="${card.id}" data-column-id="${columnId}">Edit</button>
          <button class="small-btn danger-btn archive-card-btn" type="button" data-card-id="${card.id}" data-column-id="${columnId}">Archive</button>
        </div>
      </div>
    </article>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
