/**
 * A minimal modal system built on the <dialog> element.
 *
 * openModal({ title, content, actions }) renders a dialog with a header,
 * a body and footer buttons, and returns handles so callers can close it
 * or read form values.
 */

import { el } from './util.js';

let root = null;

export function initModals() {
  root = document.getElementById('modal-root');
}

/**
 * @param {object} options
 * @param {string} options.title
 * @param {Node} options.content        body content node
 * @param {Array<{label: string, kind?: 'primary'|'danger'|'ghost', onClick: (api) => void}>} options.actions
 * @param {Function} [options.onClose]  called when the dialog closes (Esc / backdrop)
 * @returns {{ dialog: HTMLDialogElement, close: () => void }}
 */
export function openModal({ title, content, actions = [], onClose }) {
  const dialog = el('dialog', { class: 'modal', 'aria-label': title });

  const header = el(
    'div',
    { class: 'modal__header' },
    el('h2', { class: 'modal__title' }, title),
    el(
      'button',
      {
        type: 'button',
        class: 'modal__close',
        'aria-label': 'Close',
        onclick: () => dialog.close(),
      },
      '×'
    )
  );

  const body = el('div', { class: 'modal__body' }, content);

  const footer = el('div', { class: 'modal__footer' });
  const api = { dialog, close: () => dialog.close() };

  for (const action of actions) {
    footer.append(
      el(
        'button',
        {
          type: 'button',
          class: `btn btn--${action.kind ?? 'ghost'}`,
          onclick: () => action.onClick(api),
        },
        action.label
      )
    );
  }

  dialog.append(header, body, footer);

  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose?.();
  });

  // Close when clicking the backdrop (outside the dialog box).
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  root.append(dialog);
  dialog.showModal();

  // Focus the first focusable field for keyboard users.
  const focusable = dialog.querySelector('input, textarea, select, button.btn--primary');
  focusable?.focus();

  return api;
}

/**
 * A small confirmation dialog. Resolves to true when confirmed.
 */
export function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    let confirmed = false;
    const content = el('p', { class: 'modal__message' }, message);

    openModal({
      title,
      content,
      actions: [
        {
          label: 'Cancel',
          kind: 'ghost',
          onClick: ({ close }) => close(),
        },
        {
          label: confirmLabel,
          kind: danger ? 'danger' : 'primary',
          onClick: ({ close }) => {
            confirmed = true;
            close();
          },
        },
      ],
      onClose: () => resolve(confirmed),
    });
  });
}

/**
 * A simple prompt dialog for a single text value.
 * Resolves to the entered string, or null when cancelled.
 */
export function promptDialog({ title, label, value = '', placeholder = '', confirmLabel = 'Save' }) {
  return new Promise((resolve) => {
    let result = null;
    const input = el('input', {
      type: 'text',
      class: 'input',
      value,
      placeholder,
      'aria-label': label,
    });

    const content = el(
      'div',
      { class: 'field' },
      el('label', { class: 'field__label' }, label),
      input
    );

    const submit = ({ close }) => {
      result = input.value.trim() || null;
      close();
    };

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        submit({ close: () => dialog.close() });
      }
    });

    const { dialog } = openModal({
      title,
      content,
      actions: [
        { label: 'Cancel', kind: 'ghost', onClick: ({ close }) => close() },
        { label: confirmLabel, kind: 'primary', onClick: submit },
      ],
      onClose: () => resolve(result),
    });
  });
}
