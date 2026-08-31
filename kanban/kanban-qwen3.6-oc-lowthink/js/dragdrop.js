const DragDrop = (() => {
  let draggedCardId = null;
  let draggedColumnId = null;
  let draggedCardEl = null;

  function init() {
    document.addEventListener("dragstart", onDragStart);
    document.addEventListener("dragend", onDragEnd);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("drop", onDrop);
    document.addEventListener("dragenter", onDragEnter);
    document.addEventListener("dragleave", onDragLeave);
  }

  function onDragStart(e) {
    const cardEl = e.target.closest(".card");
    const headerEl = e.target.closest(".column-header");

    if (cardEl) {
      draggedCardId = cardEl.dataset.cardId;
      draggedCardEl = cardEl;
      cardEl.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", draggedCardId);
    } else if (headerEl) {
      draggedColumnId = headerEl.dataset.columnId;
      const columnEl = headerEl.closest(".column");
      if (columnEl) {
        columnEl.classList.add("dragging-column");
      }
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", "column:" + draggedColumnId);
    } else {
      e.preventDefault();
    }
  }

  function onDragEnd(e) {
    if (draggedCardEl) {
      draggedCardEl.classList.remove("dragging");
      draggedCardEl = null;
      draggedCardId = null;
    }

    document.querySelectorAll(".dragging-column").forEach(el => {
      el.classList.remove("dragging-column");
    });
    document.querySelectorAll(".drag-over").forEach(el => {
      el.classList.remove("drag-over");
    });
    document.querySelectorAll(".drag-over-column").forEach(el => {
      el.classList.remove("drag-over-column");
    });

    draggedColumnId = null;
  }

  function onDragOver(e) {
    e.preventDefault();

    if (draggedCardId) {
      const cardsContainer = e.target.closest(".column-cards");
      if (cardsContainer) {
        e.dataTransfer.dropEffect = "move";

        const afterElement = getDragAfterElement(cardsContainer, e.clientY);
        const draggingEl = document.querySelector(".card.dragging");
        if (draggingEl) {
          if (afterElement == null) {
            cardsContainer.appendChild(draggingEl);
          } else {
            cardsContainer.insertBefore(draggingEl, afterElement);
          }
        }
      }
    }

    if (draggedColumnId) {
      e.dataTransfer.dropEffect = "move";
      const columnEl = e.target.closest(".column");
      if (columnEl && columnEl !== document.querySelector(".dragging-column")) {
        document.querySelectorAll(".drag-over-column").forEach(el => {
          el.classList.remove("drag-over-column");
        });
        columnEl.classList.add("drag-over-column");
      }
    }
  }

  function onDragEnter(e) {
    const cardsContainer = e.target.closest(".column-cards");
    if (cardsContainer && draggedCardId) {
      cardsContainer.classList.add("drag-over");
    }
  }

  function onDragLeave(e) {
    const cardsContainer = e.target.closest(".column-cards");
    if (cardsContainer && draggedCardId) {
      if (!cardsContainer.contains(e.relatedTarget)) {
        cardsContainer.classList.remove("drag-over");
      }
    }
  }

  function onDrop(e) {
    e.preventDefault();

    if (draggedCardId) {
      const cardsContainer = e.target.closest(".column-cards");
      if (cardsContainer) {
        const targetColumnId = cardsContainer.dataset.columnId;
        const afterElement = getDragAfterElement(cardsContainer, e.clientY);

        const cardIds = [];
        cardsContainer.querySelectorAll(".card:not(.dragging)").forEach(card => {
          cardIds.push(card.dataset.cardId);
        });

        let targetIndex = cardIds.length;
        if (afterElement) {
          const afterId = afterElement.dataset.cardId;
          const idx = cardIds.indexOf(afterId);
          if (idx !== -1) {
            targetIndex = idx;
          }
        }

        State.moveCard(draggedCardId, targetColumnId, targetIndex);
        Render.render();
      }
    }

    if (draggedColumnId) {
      const targetColumnEl = e.target.closest(".column");
      if (targetColumnEl) {
        const targetColumnId = targetColumnEl.dataset.columnId;
        if (targetColumnId !== draggedColumnId) {
          const board = State.getBoard();
          const columnOrder = board.columns.map(c => c.id);
          const fromIndex = columnOrder.indexOf(draggedColumnId);
          const toIndex = columnOrder.indexOf(targetColumnId);

          if (fromIndex !== -1 && toIndex !== -1) {
            const [movedCol] = columnOrder.splice(fromIndex, 1);
            columnOrder.splice(toIndex, 0, movedCol);
            State.reorderColumns(columnOrder);
            Render.render();
          }
        }
      }
    }
  }

  function getDragAfterElement(container, y) {
    const cards = [...container.querySelectorAll(".card:not(.dragging)")];

    let closest = null;
    let closestOffset = Number.NEGATIVE_INFINITY;

    cards.forEach(card => {
      const box = card.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;

      if (offset < 0 && offset > closestOffset) {
        closestOffset = offset;
        closest = card;
      }
    });

    return closest;
  }

  return { init };
})();
