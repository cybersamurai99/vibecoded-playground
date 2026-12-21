/**
 * Persistence layer: reads/writes board data and theme preference
 * to localStorage. All knowledge about storage keys lives here.
 */

const BOARD_KEY = 'kanban.board.v1';
const THEME_KEY = 'kanban.theme';

/**
 * Load the board state from localStorage.
 * Returns a validated state object, or null when nothing usable is stored
 * (first run or corrupted data).
 */
export function loadBoard() {
  let raw;
  try {
    raw = localStorage.getItem(BOARD_KEY);
  } catch {
    return null; // storage unavailable (e.g. private mode) -> run in memory
  }
  if (!raw) return null;

  try {
    const data = JSON.parse(raw);
    if (!isValidBoard(data)) return null;
    return data;
  } catch {
    return null;
  }
}

/** Save the board state. Throws are swallowed: the app keeps working in memory. */
export function saveBoard(state) {
  try {
    localStorage.setItem(BOARD_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable; nothing else we can do.
  }
}

/** Load the stored theme ('light' | 'dark') or null. */
export function loadTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

/** Persist the theme preference. */
export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

/** Basic shape validation so corrupted data doesn't break the app. */
function isValidBoard(data) {
  return (
    data &&
    typeof data === 'object' &&
    Array.isArray(data.columns) &&
    Array.isArray(data.labels) &&
    data.archive &&
    typeof data.archive === 'object' &&
    Array.isArray(data.archive.cards) &&
    Array.isArray(data.archive.columns) &&
    data.columns.every((col) => col && typeof col.id === 'string' && Array.isArray(col.cards))
  );
}
