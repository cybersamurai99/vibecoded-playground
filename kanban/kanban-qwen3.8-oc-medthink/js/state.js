export const STORAGE_KEY = "kanban-board-state-v1";
export const THEME_KEY = "kanban-board-theme";
export const DONE_COLUMN_TITLE = "done";

export const DEFAULT_LABELS = [
  { id: "label-bug", name: "Bug", color: "#e05252" },
  { id: "label-feature", name: "Feature", color: "#4f7cf6" },
  { id: "label-task", name: "Task", color: "#8b5cf6" },
  { id: "label-idea", name: "Idea", color: "#d97706" },
  { id: "label-urgent", name: "Urgent", color: "#0ea5e9" },
];

let counter = 0;

export function uid(prefix) {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}_${rand}`;
}

export function createInitialState() {
  const column = (title) => ({ id: uid("col"), title, cardIds: [] });
  return {
    columns: [column("To Do"), column("In Progress"), column("Done")],
    cards: {},
    labels: DEFAULT_LABELS.map((label) => ({ ...label })),
    archive: { cards: [], columns: [] },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.columns) || typeof parsed.cards !== "object" || parsed.cards === null) {
      return createInitialState();
    }
    if (!parsed.archive || !Array.isArray(parsed.archive.cards) || !Array.isArray(parsed.archive.columns)) {
      parsed.archive = { cards: [], columns: [] };
    }
    if (!Array.isArray(parsed.labels) || parsed.labels.length === 0) {
      parsed.labels = DEFAULT_LABELS.map((label) => ({ ...label }));
    }
    return parsed;
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable (private mode / quota); app keeps working in memory.
  }
}
