import { createDefaultBoard, normalizeBoard } from './state.js';

const BOARD_STORAGE_KEY = 'flowboard.board.v1';
const THEME_STORAGE_KEY = 'flowboard.theme.v1';

export function loadBoard() {
  try {
    const raw = localStorage.getItem(BOARD_STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultBoard();
      localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }

    return normalizeBoard(JSON.parse(raw));
  } catch (error) {
    console.warn('Unable to parse saved board, using default board.', error);
    const fallback = createDefaultBoard();
    localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(fallback));
    return fallback;
  }
}

export function saveBoard(board) {
  localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(board));
}

export function loadTheme() {
  return localStorage.getItem(THEME_STORAGE_KEY) || 'light';
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}
