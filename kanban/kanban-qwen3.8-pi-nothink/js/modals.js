/**
 * Modals: card editor, column actions menu, generic confirm dialog.
 */
import { el, clear } from './ui.js';
import { LABELS } from './labels.js';

let overlayRoot = null;
let modalRoot = null;

export function initModals() {
  overlayRoot = document.getElementById('overlay-root');
  modalRoot = document.getElementById('modal-root');
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
  });
  document.addEventListener('click', (e) => {
    // Close open column menus when clicking outside them.
    const openMenu = document.querySelector('.menu[data-open="true"]');
    if (openMenu && !openMenu.contains(e.target) && e.target.closest('[data-action="column-menu"]') == null) {
      openMenu.closest('.column-menu')?.querySelectorAll('.menu').forEach((m) => m.remove());
    }
  });
}

function closeAll() {
  modalRoot?.querySelectorAll('.modal-overlay').forEach((n) => n.remove());
  document.querySelectorAll('.menu').forEach((m) => m.remove());
}

function openModal(title, bodyNode, footerNode, opts = {}) {
  const overlay = el('div', { class: 'modal-overlay' });
  const modal = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    el('div', { class: 'modal-header' },
      el('h2', {}, title),
      el('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: closeAll }, '✕')
    ),
    el('div', { class: 'modal-body' }, bodyNode),
    footerNode ? el('div', { class: 'modal-footer' }, footerNode) : null
  );
  overlay.append(modal);
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay && !opts.keepOpenOnBackdrop) closeAll();
  });
  modalRoot.append(overlay);
  return { overlay, modal, body: modal.querySelector('.modal-body') };
}

// ---------- Card editor ----------
export function openCardEditor({ card, columnId, state, onSave, onDelete, onArchive }) {
  const isEdit = Boolean(card);
  const selected = new Set(card?.labelIds ?? []);

  const titleField = el('div', { class: 'field' },
    el('label', { for: 'card-title' }, 'Title *'),
    el('input', {
      id: 'card-title', type: 'text', required: 'required',
      value: card?.title ?? '', placeholder: 'What needs to be done?', maxlength: '200',
    })
  );
  const titleError = el('div', { class: 'error-msg' }, 'Title is required');
  titleError.hidden = true;

  const descField = el('div', { class: 'field' },
    el('label', { for: 'card-desc' }, 'Description'),
    el('textarea', { id: 'card-desc', placeholder: 'Add more detail…', rows: '4' }, card?.description ?? '')
  );

  const labelOptions = LABELS.map((label) =>
    el('button', {
      type: 'button',
      class: `label-option${selected.has(label.id) ? ' selected' : ''}`,
      'data-label-id': label.id,
      title: label.name,
    },
      el('span', { class: 'label-dot', style: `background:${label.fg}` }),
      label.name,
      el('span', { class: 'check' }, '✓')
    )
  );
  const labelField = el('div', { class: 'field' },
    el('label', {}, 'Labels'),
    el('div', { class: 'label-picker' }, labelOptions)
  );

  const assigneeField = el('div', { class: 'field' },
    el('label', { for: 'card-assignee' }, 'Assignee'),
    el('input', { id: 'card-assignee', type: 'text', value: card?.assignee ?? '', placeholder: 'e.g. Nico', maxlength: '80' })
  );

  const body = el('div', { style: 'display:flex; flex-direction:column; gap:14px' },
    titleField, titleError, descField, labelField, assigneeField
  );

  const saveBtn = el('button', { class: 'btn primary' }, isEdit ? 'Save changes' : 'Add card');
  const cancelBtn = el('button', { class: 'btn' }, 'Cancel');

  let footer = el('div', { style: 'display:flex; gap:8px; justify-content:flex-end' }, cancelBtn, saveBtn);
  if (isEdit) {
    const archiveBtn = el('button', { class: 'btn' }, '🗄 Archive');
    const deleteBtn = el('button', { class: 'btn danger' }, 'Delete');
    footer = el('div', { style: 'display:flex; gap:8px; align-items:center' },
      el('div', { style: 'display:flex; gap:6px; margin-right:auto' }, archiveBtn, deleteBtn),
      cancelBtn, saveBtn
    );
  }

  const handleSave = () => {
    const title = titleField.querySelector('input').value.trim();
    if (!title) {
      titleError.hidden = false;
      titleField.classList.add('invalid');
      titleField.querySelector('input').focus();
      return;
    }
    titleError.hidden = true;
    titleField.classList.remove('invalid');

    const chosen = [...labelField.querySelectorAll('.label-option.selected')].map((n) => n.dataset.labelId);

    onSave({
      title,
      description: descField.querySelector('textarea').value,
      labelIds: chosen,
      assignee: assigneeField.querySelector('input').value.trim(),
      columnId,
    });
  };

  saveBtn.addEventListener('click', handleSave);
  titleField.querySelector('input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); handleSave(); }
  });
  cancelBtn.addEventListener('click', closeAll);

  if (isEdit) {
    archiveBtn.addEventListener('click', () => { closeAll(); onArchive(card.id); });
    deleteBtn.addEventListener('click', () => { closeAll(); onDelete(card.id); });
  }

  openModal(isEdit ? 'Edit card' : 'New card', body, footer);
  titleField.querySelector('input').focus();

  // Toggle label chips
  labelField.querySelectorAll('.label-option').forEach((opt) => {
    opt.addEventListener('click', () => opt.classList.toggle('selected'));
  });
}

// ---------- Column menu ----------
export function openColumnMenu(anchor, { onRename, onArchive }) {
  // Remove any existing menus
  document.querySelectorAll('.menu').forEach((m) => m.remove());

  const renameBtn = el('button', { type: 'button' }, '✏ Rename');
  const archiveBtn = el('button', { type: 'button', class: 'danger' }, '🗄 Archive column');
  const menu = el('div', { class: 'menu', 'data-open': 'true' }, renameBtn, archiveBtn);
  anchor.closest('.column-menu').append(menu);

  renameBtn.addEventListener('click', () => {
    menu.remove();
    onRename();
  });
  archiveBtn.addEventListener('click', () => {
    menu.remove();
    onArchive();
  });
}

// ---------- Confirm dialog ----------
export function openConfirm({ title, message, confirmLabel = 'Confirm', danger = false, onConfirm }) {
  const body = el('div', {},
    el('p', { class: 'confirm-text' }, message),
    el('div', { class: 'confirm-actions' },
      el('button', { class: 'btn', id: 'confirm-cancel' }, 'Cancel'),
      el('button', { class: `btn ${danger ? 'danger' : 'primary'}`, id: 'confirm-ok' }, confirmLabel)
    )
  );
  openModal(title, body, null);
  body.querySelector('#confirm-cancel').addEventListener('click', closeAll);
  body.querySelector('#confirm-ok').addEventListener('click', () => {
    closeAll();
    onConfirm();
  });
  body.querySelector('#confirm-cancel').focus();
}
