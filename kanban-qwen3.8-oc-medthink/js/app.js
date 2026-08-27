import { loadState, saveState, THEME_KEY } from "./state.js";
import {
  addColumn,
  renameColumn,
  archiveColumn,
  restoreColumn,
  deleteColumnPermanently,
  addCard,
  updateCard,
  archiveCard,
  restoreCard,
  deleteCardPermanently,
} from "./store.js";
import { renderBoard, renderArchive } from "./render.js";
import { initDragAndDrop } from "./dnd.js";
import { openCardModal } from "./modal.js";
import { notify } from "./toast.js";
import { createFilters } from "./filters.js";

const state = loadState();
const filters = createFilters();

const boardEl = document.getElementById("board");
const boardView = document.getElementById("board-view");
const archiveView = document.getElementById("archive-view");
const archiveContent = document.getElementById("archive-content");

let showingArchive = false;

// ---------- Theme ----------

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const btn = document.getElementById("theme-toggle");
  btn.textContent = theme === "dark" ? "☀" : "🌙";
  btn.title = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
}

function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch {
    // ignore
  }
  const preferred = saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyTheme(preferred);
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
    notify(`Switched to ${next} mode`, "success");
  });
}

// ---------- Rendering ----------

function refresh() {
  if (showingArchive) {
    renderArchive(archiveContent, state, archiveCallbacks);
  } else {
    renderBoard(boardEl, state, filters, boardCallbacks);
    renderFilterMenus();
  }
}

const boardCallbacks = {
  onAddColumn() {
    const title = prompt("Column name:", "New Column");
    if (title === null) return;
    addColumn(state, title);
    refresh();
    notify("Column added", "success");
  },
  onRenameColumn(id) {
    const column = state.columns.find((c) => c.id === id);
    if (!column) return;
    const title = prompt("Rename column:", column.title);
    if (title === null) return;
    renameColumn(state, id, title);
    refresh();
    notify("Column renamed", "success");
  },
  onArchiveColumn(id) {
    archiveColumn(state, id);
    refresh();
    notify("Column archived", "success");
  },
  onCardClick(cardId) {
    const card = state.cards[cardId];
    if (!card) return;
    const columnId = state.columns.find((c) => c.cardIds.includes(cardId)).id;
    openCardModal({
      state,
      card,
      onClose: () => {},
      onSaved: (data) => {
        updateCard(state, cardId, data);
        refresh();
        notify("Card saved", "success");
      },
      notify,
    });
  },
  onCardCreated(cardId, columnId) {
    refresh();
    openCardModal({
      state,
      card: state.cards[cardId],
      columnId,
      onClose: () => {},
      onSaved: (data) => {
        updateCard(state, cardId, data);
        refresh();
        notify("Card saved", "success");
      },
      notify,
    });
  },
  onStateChange(message, kind = "success") {
    refresh();
    notify(message, kind);
  },
};

const archiveCallbacks = {
  onEditArchivedCard(entry) {
    openCardModal({
      state,
      card: entry.card,
      onClose: () => {},
      onSaved: (data) => {
        Object.assign(entry.card, data);
        saveState(state);
        refresh();
        notify("Card updated", "success");
      },
      notify,
    });
  },
  onRestoreCard(entry) {
    const targetColumn = state.columns.find((c) => c.id === entry.homeColumnId);
    const column = targetColumn || state.columns[0];
    if (!column) {
      // Board is completely empty; create a default column first.
      const col = addColumn(state, "To Do");
      entry.homeColumnId = col.id;
      restoreCard(state, entry);
    } else {
      entry.homeColumnId = column.id;
      restoreCard(state, entry);
    }
    refresh();
    notify("Card restored", "success");
  },
  onDeleteCard(index) {
    deleteCardPermanently(state, index);
    refresh();
    notify("Card permanently deleted", "danger");
  },
  onRestoreColumn(entryId) {
    restoreColumn(state, entryId);
    refresh();
    notify("Column restored", "success");
  },
  onDeleteColumn(entryId) {
    deleteColumnPermanently(state, entryId);
    refresh();
    notify("Column permanently deleted", "danger");
  },
};

// ---------- Filters ----------

function renderFilterMenus() {
  const labelList = document.getElementById("label-filter-list");
  labelList.innerHTML = "";
  if (state.labels.length === 0) {
    labelList.innerHTML = '<div class="empty-note">No labels yet</div>';
  } else {
    for (const label of state.labels) {
      labelList.appendChild(filterOption(label.name, label.color, filters.labelIds.includes(label.id), (checked) => {
        if (checked) filters.labelIds.push(label.id);
        else filters.labelIds = filters.labelIds.filter((id) => id !== label.id);
        refresh();
      }));
    }
  }
  const labelCount = document.getElementById("label-filter-count");
  labelCount.hidden = filters.labelIds.length === 0;
  labelCount.textContent = filters.labelIds.length;

  const assigneeList = document.getElementById("assignee-filter-list");
  assigneeList.innerHTML = "";
  const assignees = collectAssignees();
  if (assignees.length === 0) {
    assigneeList.innerHTML = '<div class="empty-note">No assignees yet</div>';
  } else {
    for (const name of assignees) {
      assigneeList.appendChild(filterOption(name, null, filters.assignees.includes(name), (checked) => {
        if (checked) filters.assignees.push(name);
        else filters.assignees = filters.assignees.filter((a) => a !== name);
        refresh();
      }));
    }
  }
  const assigneeCount = document.getElementById("assignee-filter-count");
  assigneeCount.hidden = filters.assignees.length === 0;
  assigneeCount.textContent = filters.assignees.length;
}

function collectAssignees() {
  const set = new Set();
  for (const c of Object.values(state.cards)) {
    if (c.assignee && c.assignee.trim()) set.add(c.assignee.trim());
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

function filterOption(labelText, color, checked, onChange) {
  const wrap = document.createElement("label");
  wrap.className = "filter-option";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  wrap.appendChild(input);
  if (color) {
    const dot = document.createElement("span");
    dot.className = "label-dot";
    dot.style.background = color;
    wrap.appendChild(dot);
  }
  wrap.appendChild(document.createTextNode(labelText));
  return wrap;
}

function toggleMenu(panel, btn) {
  const wasHidden = panel.hidden;
  closeAllMenus();
  panel.hidden = !wasHidden;
  btn.classList.toggle("active", !panel.hidden);
}

function closeAllMenus() {
  document.querySelectorAll(".menu-panel").forEach((p) => {
    p.hidden = true;
  });
  document.querySelectorAll(".filter-toggle").forEach((b) => b.classList.remove("active"));
  document.querySelectorAll(".column-menu").forEach((m) => m.remove());
}

// ---------- Event wiring ----------

function initControls() {
  document.getElementById("search-input").addEventListener("input", (e) => {
    filters.query = e.target.value;
    refresh();
  });

  document.getElementById("label-filter-toggle").addEventListener("click", (e) => {
    e.stopPropagation();
    toggleMenu(document.getElementById("label-filter-panel"), e.currentTarget);
  });
  document.getElementById("assignee-filter-toggle").addEventListener("click", (e) => {
    e.stopPropagation();
    toggleMenu(document.getElementById("assignee-filter-panel"), e.currentTarget);
  });

  document.getElementById("label-filter-panel").addEventListener("click", (e) => {
    const clear = e.target.closest('[data-action="clear-label-filter"]');
    if (clear) {
      filters.labelIds = [];
      refresh();
      notify("Label filter cleared", "success");
    }
  });
  document.getElementById("assignee-filter-panel").addEventListener("click", (e) => {
    const clear = e.target.closest('[data-action="clear-assignee-filter"]');
    if (clear) {
      filters.assignees = [];
      refresh();
      notify("Assignee filter cleared", "success");
    }
  });

  document.getElementById("archive-toggle").addEventListener("click", (e) => {
    showingArchive = !showingArchive;
    boardView.hidden = showingArchive;
    archiveView.hidden = !showingArchive;
    e.currentTarget.classList.toggle("active", showingArchive);
    refresh();
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".filter-menu")) closeAllMenus();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllMenus();
      document.getElementById("modal-root").innerHTML = "";
    }
  });
}

function init() {
  initTheme();
  initControls();
  initDragAndDrop(boardEl, state, (msg) => {
    refresh();
    notify(msg, "success");
  });
  refresh();
  // Auto-save on unload as a safety net.
  window.addEventListener("beforeunload", () => saveState(state));
}

init();
