import { moveCard, moveColumn } from "./store.js";

const CARD = "card";
const COLUMN = "column";

export function initDragAndDrop(boardEl, state, onDrop) {
  let dragData = null; // { type, id }

  boardEl.addEventListener("dragstart", (e) => {
    const target = e.target.closest("[data-dnd-type]");
    if (!target) return;
    const type = target.dataset.dndType;
    if (type === "card" || type === "column") {
      dragData = { type, id: target.dataset.cardId || target.dataset.columnId };
      e.dataTransfer.effectAllowed = "move";
      try {
        e.dataTransfer.setData("text/plain", dragData.id);
      } catch {
        // some browsers restrict this
      }
      requestAnimationFrame(() => target.classList.add("dragging"));
    }
  });

  boardEl.addEventListener("dragend", (e) => {
    const target = e.target.closest("[data-dnd-type]");
    if (target) target.classList.remove("dragging");
    clearDropHighlights();
    dragData = null;
  });

  boardEl.addEventListener("dragover", (e) => {
    if (!dragData) return;
    const list = e.target.closest(".card-list");
    if (!list) {
      const column = e.target.closest(".column");
      if (column && dragData.type === COLUMN) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        column.classList.add("drag-over");
      }
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    highlightList(list);
  });

  boardEl.addEventListener("dragleave", (e) => {
    const list = e.target.closest(".card-list");
    if (list && !list.contains(e.relatedTarget)) {
      list.classList.remove("drop-target");
    }
    const column = e.target.closest(".column");
    if (column && !column.contains(e.relatedTarget)) {
      column.classList.remove("drag-over");
    }
  });

  boardEl.addEventListener("drop", (e) => {
    e.preventDefault();
    clearDropHighlights();
    if (!dragData) return;

    if (dragData.type === CARD) {
      const list = e.target.closest(".card-list");
      const column = e.target.closest(".column");
      const targetColumnId = list ? list.dataset.columnId : column ? column.dataset.columnId : null;
      if (!targetColumnId) return;
      const index = list ? getInsertIndex(list, e.clientY) : state.columns.find((c) => c.id === targetColumnId).cardIds.length;
      moveCard(state, dragData.id, targetColumnId, index);
      onDrop("Card moved");
    } else if (dragData.type === COLUMN) {
      const overColumn = e.target.closest(".column");
      if (!overColumn || overColumn.dataset.columnId === dragData.id) return;
      const overId = overColumn.dataset.columnId;
      const fromIndex = state.columns.findIndex((c) => c.id === dragData.id);
      let toIndex = state.columns.findIndex((c) => c.id === overId);
      const rect = overColumn.getBoundingClientRect();
      if (e.clientX > rect.left + rect.width / 2) toIndex += 1;
      if (fromIndex === -1) return;
      const adjusted = toIndex > fromIndex ? toIndex - 1 : toIndex;
      moveColumn(state, dragData.id, adjusted);
      onDrop("Columns reordered");
    }
  });

  function getInsertIndex(list, y) {
    const cards = [...list.querySelectorAll(".card:not(.dragging)")];
    for (let i = 0; i < cards.length; i++) {
      const rect = cards[i].getBoundingClientRect();
      if (y < rect.top + rect.height / 2) return i;
    }
    return cards.length;
  }

  function highlightList(list) {
    clearDropHighlights();
    list.classList.add("drop-target");
  }

  function clearDropHighlights() {
    boardEl.querySelectorAll(".card-list.drop-target, .column.drag-over").forEach((el) => {
      el.classList.remove("drop-target", "drag-over");
    });
  }
}
