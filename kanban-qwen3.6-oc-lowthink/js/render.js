const Render = (() => {
  const boardEl = document.getElementById("board");
  const emptyStateEl = document.getElementById("empty-state");

  function render() {
    const board = State.getBoard();
    const hasActiveFilters = Filters.hasActiveFilters();

    boardEl.innerHTML = "";
    let visibleCards = 0;

    board.columns.forEach(col => {
      const columnEl = createColumnElement(col);
      const cardCount = renderCards(columnEl, col);
      if (cardCount > 0 || !hasActiveFilters) {
        boardEl.appendChild(columnEl);
      }
      visibleCards += cardCount;
    });

    if (board.columns.length === 0) {
      emptyStateEl.querySelector("p").textContent = "No columns yet. Click + to add a column.";
      emptyStateEl.classList.remove("hidden");
    } else if (hasActiveFilters && visibleCards === 0) {
      emptyStateEl.querySelector("p").textContent = "No cards match your filters.";
      emptyStateEl.classList.remove("hidden");
    } else {
      emptyStateEl.classList.add("hidden");
    }

    Filters.populateFilters();
  }

  function createColumnElement(col) {
    const colEl = document.createElement("div");
    colEl.className = "column";
    colEl.dataset.columnId = col.id;

    const header = document.createElement("div");
    header.className = "column-header";
    header.draggable = true;
    header.dataset.columnId = col.id;

    const titleSpan = document.createElement("span");
    titleSpan.className = "column-title";
    titleSpan.textContent = col.title;

    const countSpan = document.createElement("span");
    countSpan.className = "column-count";
    countSpan.textContent = `(${col.cardIds.length})`;

    header.appendChild(titleSpan);
    header.appendChild(countSpan);

    const actions = document.createElement("div");
    actions.className = "column-actions";

    const renameBtn = document.createElement("button");
    renameBtn.textContent = "✏️";
    renameBtn.title = "Rename column";
    renameBtn.addEventListener("click", () => openColumnModal(col.id));

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "🗑️";
    deleteBtn.title = "Delete column";
    deleteBtn.addEventListener("click", () => deleteColumn(col.id));

    actions.appendChild(renameBtn);
    actions.appendChild(deleteBtn);
    header.appendChild(actions);
    colEl.appendChild(header);

    const cardsContainer = document.createElement("div");
    cardsContainer.className = "column-cards";
    cardsContainer.dataset.columnId = col.id;
    colEl.appendChild(cardsContainer);

    const addBtn = document.createElement("button");
    addBtn.className = "add-card-btn";
    addBtn.textContent = "+ Add card";
    addBtn.addEventListener("click", () => openCardModal(col.id));
    colEl.appendChild(addBtn);

    return colEl;
  }

  function renderCards(columnEl, col) {
    const cardsContainer = columnEl.querySelector(".column-cards");
    cardsContainer.innerHTML = "";
    let visibleCount = 0;

    col.cardIds.forEach(cardId => {
      const card = State.getCard(cardId);
      if (!card) return;

      if (!Filters.matchesFilters(card)) return;

      const cardEl = createCardElement(card, col.id);
      cardsContainer.appendChild(cardEl);
      visibleCount++;
    });

    if (col.cardIds.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-column";
      empty.textContent = "No cards";
      cardsContainer.appendChild(empty);
    } else if (visibleCount === 0 && Filters.hasActiveFilters()) {
      // No cards visible due to filters - show nothing
    }

    return visibleCount;
  }

  function createCardElement(card, columnId) {
    const cardEl = document.createElement("div");
    cardEl.className = "card";
    cardEl.dataset.cardId = card.id;
    cardEl.draggable = true;

    if (columnId === DONE_COLUMN_ID) {
      cardEl.classList.add("done-card");
    }

    const titleEl = document.createElement("div");
    titleEl.className = "card-title";
    titleEl.textContent = card.title;
    cardEl.appendChild(titleEl);

    if (card.description) {
      const descEl = document.createElement("div");
      descEl.className = "card-desc";
      descEl.textContent = card.description;
      cardEl.appendChild(descEl);
    }

    if (card.labels && card.labels.length > 0) {
      const labelsEl = document.createElement("div");
      labelsEl.className = "card-labels";
      card.labels.forEach(labelId => {
        const label = LABELS.find(l => l.id === labelId);
        if (label) {
          const labelEl = document.createElement("span");
          labelEl.className = "card-label";
          labelEl.style.backgroundColor = label.color;
          labelEl.textContent = label.name;
          labelsEl.appendChild(labelEl);
        }
      });
      cardEl.appendChild(labelsEl);
    }

    if (card.assignee && card.assignee.trim()) {
      const assigneeEl = document.createElement("div");
      assigneeEl.className = "card-assignee";
      assigneeEl.textContent = card.assignee;
      cardEl.appendChild(assigneeEl);
    }

    cardEl.addEventListener("click", () => openCardModal(null, card.id));

    return cardEl;
  }

  function openCardModal(columnId, cardId) {
    const modal = document.getElementById("card-modal");
    const form = document.getElementById("card-form");
    const titleInput = document.getElementById("card-title-input");
    const descInput = document.getElementById("card-desc-input");
    const assigneeInput = document.getElementById("card-assignee-input");
    const idInput = document.getElementById("card-id-input");
    const colInput = document.getElementById("card-column-id-input");
    const archiveBtn = document.getElementById("card-archive-btn");
    const modalTitle = document.getElementById("modal-title");

    form.reset();

    if (cardId) {
      const card = State.getCard(cardId);
      if (!card) return;

      modalTitle.textContent = "Edit Card";
      titleInput.value = card.title;
      descInput.value = card.description || "";
      assigneeInput.value = card.assignee || "";
      idInput.value = card.id;
      colInput.value = getColumnForCard(cardId);
      archiveBtn.classList.remove("hidden");
    } else {
      modalTitle.textContent = "New Card";
      idInput.value = "";
      colInput.value = columnId;
      archiveBtn.classList.add("hidden");
    }

    renderLabelSelector(cardId ? State.getCard(cardId).labels || [] : []);
    modal.classList.remove("hidden");
    titleInput.focus();
  }

  function getColumnForCard(cardId) {
    const board = State.getBoard();
    for (const col of board.columns) {
      if (col.cardIds.includes(cardId)) return col.id;
    }
    return null;
  }

  function renderLabelSelector(selectedLabels) {
    const container = document.getElementById("label-selector");
    container.innerHTML = "";

    LABELS.forEach(label => {
      const opt = document.createElement("label");
      opt.className = "label-option";
      if (selectedLabels.includes(label.id)) {
        opt.classList.add("selected");
      }

      const dot = document.createElement("span");
      dot.className = "label-dot";
      dot.style.backgroundColor = label.color;

      const name = document.createElement("span");
      name.textContent = label.name;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = label.id;
      checkbox.className = "label-checkbox";
      checkbox.style.display = "none";
      if (selectedLabels.includes(label.id)) checkbox.checked = true;

      opt.appendChild(dot);
      opt.appendChild(name);
      opt.appendChild(checkbox);

      opt.addEventListener("click", () => {
        checkbox.checked = !checkbox.checked;
        opt.classList.toggle("selected", checkbox.checked);
      });

      container.appendChild(opt);
    });
  }

  function saveCard(formData) {
    const id = formData.get("cardId");
    const columnId = formData.get("columnId");
    const title = formData.get("title").trim();
    const description = formData.get("description").trim();
    const assignee = formData.get("assignee").trim();

    const checkboxes = document.querySelectorAll(".label-checkbox:checked");
    const labels = Array.from(checkboxes).map(cb => cb.value);

    if (!title) {
      showToast("Title is required");
      return false;
    }

    if (id) {
      State.updateCard(id, { title, description, labels, assignee });
      showToast("Card updated");
    } else {
      State.addCard(columnId, { title, description, labels, assignee });
      showToast("Card created");
    }

    closeModal();
    render();
    return true;
  }

  function closeModal() {
    document.getElementById("card-modal").classList.add("hidden");
  }

  function openColumnModal(columnId) {
    const modal = document.getElementById("column-modal");
    const form = document.getElementById("column-form");
    const nameInput = document.getElementById("column-name-input");
    const idInput = document.getElementById("column-edit-id-input");
    const deleteBtn = document.getElementById("column-delete-btn");
    const modalTitle = document.getElementById("column-modal-title");

    form.reset();

    if (columnId) {
      const col = State.getColumn(columnId);
      modalTitle.textContent = "Edit Column";
      nameInput.value = col.title;
      idInput.value = col.id;
      deleteBtn.classList.remove("hidden");
      deleteBtn.dataset.columnId = col.id;
    } else {
      modalTitle.textContent = "Add Column";
      idInput.value = "";
      deleteBtn.classList.add("hidden");
    }

    modal.classList.remove("hidden");
    nameInput.focus();
  }

  function saveColumn(formData) {
    const id = formData.get("editId");
    const title = formData.get("name").trim();

    if (!title) {
      showToast("Column name is required");
      return false;
    }

    if (id) {
      State.updateColumn(id, { title });
      showToast("Column updated");
    } else {
      State.addColumn(title);
      showToast("Column added");
    }

    closeColumnModal();
    render();
    return true;
  }

  function closeColumnModal() {
    document.getElementById("column-modal").classList.add("hidden");
  }

  function deleteColumn(columnId) {
    const col = State.getColumn(columnId);
    if (!col) return;

    let message = `Delete column "${col.title}"?`;
    if (col.cardIds.length > 0) {
      message += `\n\nThis column has ${col.cardIds.length} card(s). They will be moved to the archive.`;
    }

    if (confirm(message)) {
      State.deleteColumn(columnId);
      showToast("Column deleted");
      render();
    }
  }

  return { render, openCardModal, saveCard, closeModal, openColumnModal, saveColumn, closeColumnModal, deleteColumn };
})();
