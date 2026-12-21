/**
 * Application entry point: initialises modules, wires header controls
 * and subscribes the renderer to store changes.
 */

import { loadTheme, saveTheme } from './storage.js';
import * as store from './store.js';
import { render, setEditorCallbacks } from './render.js';
import { initDragAndDrop } from './dnd.js';
import { initToasts, showToast } from './toast.js';
import { initModals, promptDialog } from './modal.js';
import { initArchivePanel, toggleArchive, renderArchive, isOpen as isArchiveOpen } from './archive.js';
import * as filters from './filters.js';

boot();

function boot() {
  initTheme();
  initToasts();
  initModals();
  initArchivePanel();

  store.initStore();

  // Re-render (board + controls + archive panel) after every state change.
  store.subscribe(() => {
    render();
    if (isArchiveOpen()) renderArchive();
  });

  setEditorCallbacks({
    onChanged: () => render(),
  });

  initDragAndDrop();
  wireHeaderControls();
  wireBoardButtons();

  render();
}

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------

function initTheme() {
  const stored = loadTheme();
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  applyTheme(stored ?? (prefersDark ? 'dark' : 'light'));

  document.getElementById('theme-toggle').addEventListener('click', () => {
    const next =
      document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    showToast(`${next === 'dark' ? 'Dark' : 'Light'} mode enabled.`, 'info');
  });
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  saveTheme(theme);
  const button = document.getElementById('theme-toggle');
  if (button) {
    button.textContent = theme === 'dark' ? '☀️' : '🌙';
    button.setAttribute(
      'aria-label',
      theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
    );
    button.title = button.getAttribute('aria-label');
  }
}

// ---------------------------------------------------------------------------
// Header controls: search, filters, archive
// ---------------------------------------------------------------------------

function wireHeaderControls() {
  const searchInput = document.getElementById('search-input');
  searchInput.addEventListener('input', () => {
    filters.setFilter('search', searchInput.value);
    render();
  });

  document.getElementById('filter-label').addEventListener('change', (event) => {
    filters.setFilter('labelId', event.target.value);
    render();
  });

  document.getElementById('filter-assignee').addEventListener('change', (event) => {
    filters.setFilter('assignee', event.target.value);
    render();
  });

  document.getElementById('clear-filters').addEventListener('click', clearAllFilters);

  document.getElementById('archive-button').addEventListener('click', toggleArchive);
}

function clearAllFilters() {
  filters.clearFilters();
  document.getElementById('search-input').value = '';
  document.getElementById('filter-label').value = '';
  document.getElementById('filter-assignee').value = '';
  render();
}

// ---------------------------------------------------------------------------
// Board-level buttons (delegated: the board is re-rendered frequently)
// ---------------------------------------------------------------------------

function wireBoardButtons() {
  // Delegate on the main area: it contains both the board and the
  // no-results banner (which is rendered as a sibling of the board).
  const main = document.querySelector('.app-main');

  main.addEventListener('click', async (event) => {
    const target = event.target.closest('button');
    if (!target) return;

    if (target.id === 'add-column' || target.id === 'add-first-column') {
      await addColumnFlow();
    }

    if (target.id === 'clear-filters-banner') {
      clearAllFilters();
    }
  });
}

async function addColumnFlow() {
  const title = await promptDialog({
    title: 'New column',
    label: 'Column name',
    placeholder: 'e.g. Backlog',
    confirmLabel: 'Add column',
  });
  if (!title) return;

  store.addColumn(title);
  showToast(`Column "${title}" added.`, 'success');
}
