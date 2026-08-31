function showToast(message) {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    if (toast.parentNode) {
      toast.parentNode.removeChild(toast);
    }
  }, 3000);
}

document.addEventListener("DOMContentLoaded", () => {
  Theme.init();
  Filters.init();
  DragDrop.init();
  Archive.init();
  Render.render();

  // Card form submission
  document.getElementById("card-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    formData.set("cardId", document.getElementById("card-id-input").value);
    formData.set("columnId", document.getElementById("card-column-id-input").value);
    formData.set("title", document.getElementById("card-title-input").value);
    formData.set("description", document.getElementById("card-desc-input").value);
    formData.set("assignee", document.getElementById("card-assignee-input").value);

    if (Render.saveCard(formData)) {
      return;
    }
  });

  // Card cancel
  document.getElementById("card-cancel-btn").addEventListener("click", () => {
    Render.closeModal();
  });

  // Card archive
  document.getElementById("card-archive-btn").addEventListener("click", () => {
    const cardId = document.getElementById("card-id-input").value;
    if (cardId) {
      Archive.archiveCurrentCard(cardId);
    }
  });

  // Card modal overlay close
  document.getElementById("card-modal").querySelector(".modal-overlay").addEventListener("click", () => {
    Render.closeModal();
  });

  // Column form submission
  document.getElementById("column-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    formData.set("editId", document.getElementById("column-edit-id-input").value);
    formData.set("name", document.getElementById("column-name-input").value);

    if (Render.saveColumn(formData)) {
      return;
    }
  });

  // Column cancel
  document.getElementById("column-cancel-btn").addEventListener("click", () => {
    Render.closeColumnModal();
  });

  // Column delete
  document.getElementById("column-delete-btn").addEventListener("click", () => {
    const columnId = document.getElementById("column-delete-btn").dataset.columnId;
    if (columnId) {
      Render.deleteColumn(columnId);
    }
  });

  // Column modal overlay close
  document.getElementById("column-modal").querySelector(".modal-overlay").addEventListener("click", () => {
    Render.closeColumnModal();
  });

  // Add column FAB
  document.getElementById("add-column-btn").addEventListener("click", () => {
    Render.openColumnModal();
  });

  // Keyboard support
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      Render.closeModal();
      Render.closeColumnModal();
      document.getElementById("archive-modal").classList.add("hidden");
    }
  });
});
