/**
 * Toast notifications: small, transient messages that give visible feedback
 * for actions (save, archive, restore, delete, ...).
 */

import { el } from './util.js';

const AUTO_DISMISS_MS = 2600;
let container = null;

export function initToasts() {
  container = document.getElementById('toast-container');
}

/**
 * @param {string} message
 * @param {'info'|'success'|'danger'} [type]
 */
export function showToast(message, type = 'info') {
  if (!container) initToasts();

  const icons = { info: 'ℹ️', success: '✓', danger: '🗑' };
  const toast = el(
    'div',
    { class: `toast toast--${type}`, role: 'status' },
    el('span', { class: 'toast__icon', 'aria-hidden': 'true' }, icons[type] ?? icons.info),
    el('span', {}, message)
  );

  container.append(toast);

  // Trigger the enter animation on the next frame.
  requestAnimationFrame(() => toast.classList.add('toast--visible'));

  const timer = setTimeout(() => dismiss(toast), AUTO_DISMISS_MS);
  toast.addEventListener('click', () => {
    clearTimeout(timer);
    dismiss(toast);
  });
}

function dismiss(toast) {
  toast.classList.remove('toast--visible');
  toast.addEventListener('transitionend', () => toast.remove(), { once: true });
  // Fallback in case transitionend never fires.
  setTimeout(() => toast.remove(), 400);
}
