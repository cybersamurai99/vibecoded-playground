const Archive = (() => {
  const modal = document.getElementById("archive-modal");
  const archiveList = document.getElementById("archive-list");
  const archiveEmpty = document.getElementById("archive-empty");
  const archiveBtn = document.getElementById("archive-btn");
  const closeBtn = document.getElementById("archive-close-btn");

  function init() {
    archiveBtn.addEventListener("click", openArchive);
    closeBtn.addEventListener("click", closeArchive);
    modal.querySelector(".modal-overlay").addEventListener("click", closeArchive);
  }

  function openArchive() {
    renderArchive();
    modal.classList.remove("hidden");
  }

  function closeArchive() {
    modal.classList.add("hidden");
  }

  function renderArchive() {
    const items = State.getArchive();
    archiveList.innerHTML = "";

    if (items.length === 0) {
      archiveEmpty.classList.remove("hidden");
    } else {
      archiveEmpty.classList.add("hidden");

      items.forEach((item, index) => {
        const el = document.createElement("div");
        el.className = "archive-item";

        const info = document.createElement("div");
        info.className = "archive-item-info";

        const title = document.createElement("div");
        title.className = "archive-item-title";
        title.textContent = item.data.title;

        const meta = document.createElement("div");
        meta.className = "archive-item-meta";
        meta.textContent = `Archived: ${new Date(item.archivedAt).toLocaleDateString()}`;

        info.appendChild(title);
        info.appendChild(meta);

        const actions = document.createElement("div");
        actions.className = "archive-item-actions";

        const restoreBtn = document.createElement("button");
        restoreBtn.className = "btn btn-primary";
        restoreBtn.textContent = "Restore";
        restoreBtn.addEventListener("click", () => {
          State.restoreArchiveItem(index);
          showToast("Card restored");
          renderArchive();
          Render.render();
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.className = "btn btn-warning";
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", () => {
          if (confirm("Permanently delete this card?")) {
            State.permanentDeleteArchiveItem(index);
            showToast("Card permanently deleted");
            renderArchive();
          }
        });

        actions.appendChild(restoreBtn);
        actions.appendChild(deleteBtn);

        el.appendChild(info);
        el.appendChild(actions);
        archiveList.appendChild(el);
      });
    }
  }

  function archiveCurrentCard(cardId) {
    State.archiveCard(cardId);
    showToast("Card archived");
    Render.closeModal();
    Render.render();
  }

  return { init, archiveCurrentCard };
})();
