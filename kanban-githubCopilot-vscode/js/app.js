import { LABEL_OPTIONS, makeId } from './state.js';
import { loadBoard, saveBoard, loadTheme, saveTheme } from './storage.js';
import { buildArchiveMarkup, buildBoardMarkup } from './render.js';

const boardEl = document.getElementById('board');
const archivePanel = document.getElementById('archive-panel');
const archiveList = document.getElementById('archive-list');
const themeToggle = document.getElementById('theme-toggle');
const themeText = themeToggle.querySelector('.theme-text');
const themeIcon = themeToggle.querySelector('.theme-icon');
const addColumnBtn = document.getElementById('add-column-btn');
const archiveToggleBtn = document.getElementById('archive-toggle-btn');
const closeArchiveBtn = document.getElementById('close-archive-btn');
const searchInput = document.getElementById('search-input');
const labelFilter = document.getElementById('label-filter');
const assigneeFilter = document.getElementById('assignee-filter');
const modalRoot = document.getElementById('modal-root');

let board = loadBoard();
let filters = { search: '', label: 'all', assignee: 'all' };
let dragPayload = null;

initialize();

function initialize() {
  buildInitialTheme();
  bindGlobalEvents();
  renderAll();
}

function buildInitialTheme() {
  const theme = loadTheme();
  applyTheme(theme);
}

function bindGlobalEvents() {
  themeToggle.addEventListener('click', toggleTheme);
  addColumnBtn.addEventListener('click', () => openColumnModal());
  archiveToggleBtn.addEventListener('click', () => {
    archivePanel.classList.toggle('hidden');
  });
  closeArchiveBtn.addEventListener('click', () => archivePanel.classList.add('hidden'));

  searchInput.addEventListener('input', (event) => {
    filters.search = event.target.value.trim();
    renderBoard();
  });

  labelFilter.addEventListener('change', (event) => {
    filters.label = event.target.value;
    renderBoard();
  });

  assigneeFilter.addEventListener('change', (event) => {
    filters.assignee = event.target.value;
    renderBoard();
  });

  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('dragstart', handleDragStart);
  document.addEventListener('dragover', handleDragOver);
  document.addEventListener('drop', handleDrop);
  document.addEventListener('dragend', () => {
    dragPayload = null;
    document.querySelectorAll('.column-body').forEach((node) => node.classList.remove('drag-over'));
  });
}

function handleDocumentClick(event) {
  const addCardButton = event.target.closest('.add-card-btn');
  if (addCardButton) {
    openCardModal(null, addCardButton.dataset.columnId);
    return;
  }

  const addCardBottomButton = event.target.closest('.add-card-bottom-btn');
  if (addCardBottomButton) {
    openCardModal(null, addCardBottomButton.dataset.columnId);
    return;
  }

  const editCardButton = event.target.closest('.edit-card-btn');
  if (editCardButton) {
    const columnId = editCardButton.dataset.columnId;
    const cardId = editCardButton.dataset.cardId;
    const column = board.columns.find((entry) => entry.id === columnId);
    const card = column?.cards.find((entry) => entry.id === cardId);
    if (card) {
      openCardModal(card, columnId, cardId);
    }
    return;
  }

  const archiveCardButton = event.target.closest('.archive-card-btn');
  if (archiveCardButton) {
    archiveCard(archiveCardButton.dataset.cardId, archiveCardButton.dataset.columnId);
    return;
  }

  const renameColumnButton = event.target.closest('.rename-column-btn');
  if (renameColumnButton) {
    openColumnModal(renameColumnButton.dataset.columnId);
    return;
  }

  const deleteColumnButton = event.target.closest('.delete-column-btn');
  if (deleteColumnButton) {
    archiveColumn(deleteColumnButton.dataset.columnId);
    return;
  }

  const restoreItemButton = event.target.closest('.restore-item-btn');
  if (restoreItemButton) {
    restoreArchivedItem(restoreItemButton.dataset.itemId);
    return;
  }

  const removeItemButton = event.target.closest('.remove-item-btn');
  if (removeItemButton) {
    removeArchivedItem(removeItemButton.dataset.itemId);
    return;
  }

  const closeModalButton = event.target.closest('[data-close-modal="true"]');
  if (closeModalButton) {
    closeModal();
  }
}

function renderAll() {
  renderTheme();
  renderBoard();
  renderArchive();
  populateFilterOptions();
}

function renderTheme() {
  const theme = loadTheme();
  document.body.dataset.theme = theme;
  const isDark = theme === 'dark';
  themeText.textContent = isDark ? 'Light' : 'Dark';
  themeIcon.textContent = isDark ? '☀️' : '🌙';
}

function applyTheme(theme) {
  const nextTheme = theme === 'dark' ? 'dark' : 'light';
  document.body.dataset.theme = nextTheme;
  saveTheme(nextTheme);
  renderTheme();
}

function toggleTheme() {
  const current = loadTheme();
  const nextTheme = current === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
}

function populateFilterOptions() {
  const assigneeNames = Array.from(
    new Set(
      board.columns.flatMap((column) =>
        column.cards.map((card) => card.assignee).filter(Boolean)
      )
    )
  ).sort((left, right) => left.localeCompare(right));

  const labelOptions = LABEL_OPTIONS.map(
    (label) => `<option value="${label.id}">${label.name}</option>`
  ).join('');

  const assigneeOptions = ['<option value="all">All assignees</option>']
    .concat(
      assigneeNames.map(
        (assignee) => `<option value="${assignee}">${assignee}</option>`
      )
    )
    .join('');

  labelFilter.innerHTML = `<option value="all">All labels</option>${labelOptions}`;
  assigneeFilter.innerHTML = assigneeOptions;

  labelFilter.value = filters.label;
  assigneeFilter.value = filters.assignee;
}

function renderBoard() {
  const visibleColumns = board.columns.map((column) => ({
    ...column,
    cards: column.cards.filter((card) => {
      const searchValue = (filters.search || '').trim().toLowerCase();
      const matchesSearch =
        !searchValue ||
        `${card.title} ${card.description}`.toLowerCase().includes(searchValue);
      const matchesLabel = filters.label === 'all' || card.labels.includes(filters.label);
      const matchesAssignee =
        filters.assignee === 'all' ||
        (card.assignee || '').toLowerCase() === filters.assignee.toLowerCase();

      return matchesSearch && matchesLabel && matchesAssignee;
    })
  }));

  boardEl.innerHTML = buildBoardMarkup(visibleColumns, filters);

  if (!board.columns.length) {
    archivePanel.classList.add('hidden');
  }
}

function renderArchive() {
  archiveList.innerHTML = buildArchiveMarkup(board.archive);
}

function openColumnModal(columnId = null) {
  const existingColumn = columnId ? board.columns.find((column) => column.id === columnId) : null;
  const title = existingColumn ? existingColumn.title : 'New column';

  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="column-modal-title">
        <div class="modal-header">
          <h2 id="column-modal-title">${existingColumn ? 'Rename column' : 'Add column'}</h2>
          <button type="button" class="icon-btn" data-close-modal="true" aria-label="Close modal">✕</button>
        </div>
        <form id="column-form" class="modal-body">
          <label class="modal-field">
            <span>Column name</span>
            <input id="column-title-input" name="columnTitle" value="${escapeHtml(title)}" required maxlength="40" />
          </label>
          <div class="modal-footer">
            <button type="button" class="ghost-btn" data-close-modal="true">Cancel</button>
            <button type="submit" class="primary-btn">${existingColumn ? 'Save' : 'Add'}</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const form = document.getElementById('column-form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const nextTitle = form.elements.columnTitle.value.trim();
    if (!nextTitle) return;

    if (existingColumn) {
      existingColumn.title = nextTitle;
    } else {
      board.columns.push({ id: makeId('column'), title: nextTitle, cards: [] });
    }

    saveBoard(board);
    closeModal();
    renderAll();
  });
}

function openCardModal(card, columnId, cardId = null) {
  const isEditing = Boolean(card);
  const modalTitle = isEditing ? 'Edit task' : 'Add task';
  const selectedLabels = isEditing ? card.labels : [];
  const draftTitle = isEditing ? card.title : '';
  const draftDescription = isEditing ? card.description : '';
  const draftAssignee = isEditing ? card.assignee : '';
  const doneValue = isEditing ? Boolean(card.done) : false;

  const labelCheckboxes = LABEL_OPTIONS.map((label) => {
    const checked = selectedLabels.includes(label.id) ? 'checked' : '';
    return `
      <label class="label-toggle">
        <input type="checkbox" name="labels" value="${label.id}" ${checked} />
        <span class="label-dot" style="background: ${label.color};"></span>
        ${label.name}
      </label>
    `;
  }).join('');

  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="card-modal-title">
        <div class="modal-header">
          <h2 id="card-modal-title">${modalTitle}</h2>
          <button type="button" class="icon-btn" data-close-modal="true" aria-label="Close modal">✕</button>
        </div>
        <form id="card-form" class="modal-body">
          <label class="modal-field">
            <span>Title</span>
            <input name="title" type="text" value="${escapeHtml(draftTitle)}" required maxlength="80" />
          </label>

          <label class="modal-field">
            <span>Description</span>
            <textarea name="description" maxlength="800">${escapeHtml(draftDescription)}</textarea>
          </label>

          <div class="modal-field">
            <span>Labels</span>
            <div class="label-list">${labelCheckboxes}</div>
          </div>

          <label class="modal-field">
            <span>Assignee</span>
            <input name="assignee" type="text" value="${escapeHtml(draftAssignee)}" maxlength="40" placeholder="Optional" />
          </label>

          <label class="modal-field" style="display: flex; flex-direction: row; align-items: center; justify-content: space-between; border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px;">
            <span>Completed</span>
            <input name="done" type="checkbox" ${doneValue ? 'checked' : ''} />
          </label>

          <div class="modal-footer">
            <button type="button" class="ghost-btn" data-close-modal="true">Cancel</button>
            <button type="submit" class="primary-btn">${isEditing ? 'Save changes' : 'Create card'}</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const form = document.getElementById('card-form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const title = String(formData.get('title') || '').trim();
    if (!title) return;

    const description = String(formData.get('description') || '').trim();
    const labels = Array.from(formData.getAll('labels')).map(String);
    const assignee = String(formData.get('assignee') || '').trim();
    const done = Boolean(formData.get('done'));

    const targetColumn = board.columns.find((entry) => entry.id === columnId);
    if (!targetColumn) return;

    if (isEditing && cardId) {
      const cardEntry = targetColumn.cards.find((entry) => entry.id === cardId);
      if (cardEntry) {
        Object.assign(cardEntry, { title, description, labels, assignee, done });
      }
    } else {
      targetColumn.cards.push({
        id: makeId('card'),
        title,
        description,
        labels,
        assignee,
        done
      });
    }

    saveBoard(board);
    closeModal();
    renderAll();
  });
}

function closeModal() {
  modalRoot.innerHTML = '';
}

function archiveCard(cardId, columnId) {
  const column = board.columns.find((entry) => entry.id === columnId);
  if (!column) return;

  const cardIndex = column.cards.findIndex((entry) => entry.id === cardId);
  if (cardIndex === -1) return;

  const [card] = column.cards.splice(cardIndex, 1);
  board.archive.push({
    id: makeId('archive'),
    type: 'card',
    title: card.title,
    description: card.description,
    assignee: card.assignee,
    labels: card.labels,
    done: Boolean(card.done),
    sourceColumnId: columnId,
    sourceCardId: card.id
  });

  saveBoard(board);
  renderAll();
}

function archiveColumn(columnId) {
  const columnIndex = board.columns.findIndex((entry) => entry.id === columnId);
  if (columnIndex === -1) return;

  const [column] = board.columns.splice(columnIndex, 1);
  board.archive.push({
    id: makeId('archive'),
    type: 'column',
    title: column.title,
    description: 'Archived column with cards preserved for restore.',
    cards: column.cards,
    sourceColumnId: column.id
  });

  saveBoard(board);
  renderAll();
}

function restoreArchivedItem(archiveId) {
  const itemIndex = board.archive.findIndex((entry) => entry.id === archiveId);
  if (itemIndex === -1) return;

  const [item] = board.archive.splice(itemIndex, 1);

  if (item.type === 'card') {
    const targetColumn = board.columns.find((column) => column.id === item.sourceColumnId) || board.columns[0];
    const restoredCard = {
      id: item.sourceCardId || makeId('card'),
      title: item.title,
      description: item.description || '',
      labels: item.labels || [],
      assignee: item.assignee || '',
      done: Boolean(item.done)
    };

    if (!targetColumn) {
      board.columns.push({ id: makeId('column'), title: 'To Do', cards: [restoredCard] });
    } else {
      targetColumn.cards.push(restoredCard);
    }
  }

  if (item.type === 'column') {
    const restoredCards = Array.isArray(item.cards) ? item.cards : [];
    board.columns.push({
      id: item.sourceColumnId || makeId('column'),
      title: item.title,
      cards: restoredCards
    });
  }

  saveBoard(board);
  renderAll();
}

function removeArchivedItem(archiveId) {
  const itemIndex = board.archive.findIndex((entry) => entry.id === archiveId);
  if (itemIndex === -1) return;

  board.archive.splice(itemIndex, 1);
  saveBoard(board);
  renderArchive();
}

function handleDragStart(event) {
  const cardEl = event.target.closest('.card');
  if (cardEl) {
    dragPayload = {
      type: 'card',
      cardId: cardEl.dataset.cardId,
      sourceColumnId: cardEl.dataset.columnId
    };
    event.dataTransfer.setData('text/plain', JSON.stringify(dragPayload));
    event.dataTransfer.effectAllowed = 'move';
    return;
  }

  const columnHeader = event.target.closest('.column-header');
  if (columnHeader) {
    const columnEl = columnHeader.closest('.column');
    dragPayload = {
      type: 'column',
      columnId: columnEl.dataset.columnId
    };
    event.dataTransfer.setData('text/plain', JSON.stringify(dragPayload));
    event.dataTransfer.effectAllowed = 'move';
  }
}

function handleDragOver(event) {
  const columnBody = event.target.closest('.column-body');
  if (columnBody) {
    event.preventDefault();
    columnBody.classList.add('drag-over');
  }
}

function handleDrop(event) {
  const columnBody = event.target.closest('.column-body');
  if (!columnBody) {
    return;
  }

  event.preventDefault();
  columnBody.classList.remove('drag-over');

  if (!dragPayload) {
    try {
      const raw = event.dataTransfer.getData('text/plain');
      if (raw) {
        dragPayload = JSON.parse(raw);
      }
    } catch (error) {
      dragPayload = null;
    }
  }

  if (!dragPayload) return;

  const destinationColumnId = columnBody.dataset.columnId;

  if (dragPayload.type === 'card') {
    moveCard(dragPayload.sourceColumnId, destinationColumnId, dragPayload.cardId, event);
  }

  if (dragPayload.type === 'column') {
    reorderColumn(dragPayload.columnId, destinationColumnId);
  }

  saveBoard(board);
  renderAll();
}

function moveCard(sourceColumnId, destinationColumnId, cardId, event) {
  const sourceColumn = board.columns.find((column) => column.id === sourceColumnId);
  const targetColumn = board.columns.find((column) => column.id === destinationColumnId);
  if (!sourceColumn || !targetColumn || !cardId) return;

  const sourceIndex = sourceColumn.cards.findIndex((card) => card.id === cardId);
  if (sourceIndex === -1) return;

  const [card] = sourceColumn.cards.splice(sourceIndex, 1);

  const targetCard = event.target.closest('.card');
  let targetIndex = targetColumn.cards.length;

  if (targetCard && targetCard.dataset.cardId !== cardId) {
    const existingIndex = targetColumn.cards.findIndex((entry) => entry.id === targetCard.dataset.cardId);
    targetIndex = existingIndex !== -1 ? existingIndex : targetColumn.cards.length;

    const rect = targetCard.getBoundingClientRect();
    if (event.clientY > rect.top + rect.height / 2) {
      targetIndex += 1;
    }
  }

  targetColumn.cards.splice(targetIndex, 0, card);
}

function reorderColumn(sourceColumnId, destinationColumnId) {
  if (sourceColumnId === destinationColumnId) return;

  const sourceIndex = board.columns.findIndex((column) => column.id === sourceColumnId);
  const destinationIndex = board.columns.findIndex((column) => column.id === destinationColumnId);
  if (sourceIndex === -1 || destinationIndex === -1) return;

  const [column] = board.columns.splice(sourceIndex, 1);
  board.columns.splice(destinationIndex, 0, column);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
