const LABELS = [
  { id: "bug", name: "Bug", color: "#ef4444" },
  { id: "feature", name: "Feature", color: "#3b82f6" },
  { id: "improvement", name: "Improvement", color: "#22c55e" },
  { id: "urgent", name: "Urgent", color: "#f97316" },
  { id: "design", name: "Design", color: "#a855f7" },
  { id: "docs", name: "Docs", color: "#6b7280" }
];

const DEFAULT_COLUMNS = [
  { id: "col-todo", title: "To Do" },
  { id: "col-progress", title: "In Progress" },
  { id: "col-done", title: "Done" }
];

const STORAGE_KEYS = {
  BOARD: "kanban-board-data",
  THEME: "kanban-theme",
  ARCHIVE: "kanban-archive"
};

const DONE_COLUMN_ID = "col-done";
