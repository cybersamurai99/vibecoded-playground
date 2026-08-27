import { addLabel, deleteLabel } from "./store.js";

export function openCardModal({ state, card, onClose, onSaved, notify }) {
  const root = document.getElementById("modal-root");
  root.innerHTML = "";

  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";

  const modal = document.createElement("div");
  modal.className = "modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.innerHTML = `
    <h2>${card ? "Edit card" : "New card"}</h2>
    <div class="field">
      <label for="card-title-input">Title *</label>
      <input id="card-title-input" type="text" placeholder="Card title" />
      <div class="error" id="title-error" hidden>Title is required</div>
    </div>
    <div class="field">
      <label for="card-desc-input">Description</label>
      <textarea id="card-desc-input" rows="4" placeholder="Optional description…"></textarea>
    </div>
    <div class="field">
      <label>Labels</label>
      <div class="label-palette" id="label-palette"></div>
    </div>
    <div class="field">
      <label for="card-assignee-input">Assignee (optional)</label>
      <input id="card-assignee-input" type="text" placeholder="e.g. Nico" list="assignee-list" />
      <datalist id="assignee-list"></datalist>
    </div>
    <div class="modal-actions">
      <button class="btn" id="modal-cancel" type="button">Cancel</button>
      <button class="btn primary" id="modal-save" type="button">Save</button>
    </div>
  `;

  backdrop.appendChild(modal);
  root.appendChild(backdrop);

  const titleInput = modal.querySelector("#card-title-input");
  const descInput = modal.querySelector("#card-desc-input");
  const assigneeInput = modal.querySelector("#card-assignee-input");
  const assigneeList = modal.querySelector("#assignee-list");
  const titleError = modal.querySelector("#title-error");
  const palette = modal.querySelector("#label-palette");

  if (card) {
    titleInput.value = card.title || "";
    descInput.value = card.description || "";
    assigneeInput.value = card.assignee || "";
  }

  // Datalist of known assignees
  const known = new Set();
  for (const c of Object.values(state.cards)) {
    if (c.assignee && c.assignee.trim()) known.add(c.assignee.trim());
  }
  for (const entry of state.archive.cards) {
    if (entry.card.assignee && entry.card.assignee.trim()) known.add(entry.card.assignee.trim());
  }
  if (card && card.assignee) known.add(card.assignee.trim());
  for (const name of known) {
    const opt = document.createElement("option");
    opt.value = name;
    assigneeList.appendChild(opt);
  }

  const selected = new Set(card ? card.labelIds : []);

  function buildPalette() {
    palette.innerHTML = "";
    for (const label of state.labels) {
      const swatch = document.createElement("button");
      swatch.className = "swatch" + (selected.has(label.id) ? " selected" : "");
      swatch.type = "button";
      swatch.style.background = label.color;
      swatch.title = label.name;
      swatch.setAttribute("aria-label", `Label: ${label.name}`);
      swatch.addEventListener("click", () => {
        if (selected.has(label.id)) selected.delete(label.id);
        else selected.add(label.id);
        swatch.classList.toggle("selected");
      });
      palette.appendChild(swatch);
    }
    const custom = document.createElement("button");
    custom.className = "swatch";
    custom.type = "button";
    custom.style.background = "transparent";
    custom.style.border = "2px dashed var(--border)";
    custom.textContent = "+";
    custom.title = "Add a new label";
    custom.addEventListener("click", () => {
      const name = prompt("Label name:", "New label");
      if (!name || !name.trim()) return;
      const color = prompt("Label colour (hex):", "#22c1a3") || "#8a94a6";
      const label = addLabel(state, name, color);
      selected.add(label.id);
      buildPalette();
      notify(`Label "${label.name}" created`, "success");
    });
    palette.appendChild(custom);
  }
  buildPalette();

  titleInput.addEventListener("input", () => titleError.hidden = true);

  function close() {
    backdrop.remove();
    document.removeEventListener("keydown", onKey);
  }

  function onKey(e) {
    if (e.key === "Escape") {
      close();
      onClose();
    }
  }
  document.addEventListener("keydown", onKey);

  backdrop.addEventListener("mousedown", (e) => {
    if (e.target === backdrop) {
      close();
      onClose();
    }
  });

  modal.querySelector("#modal-cancel").addEventListener("click", () => {
    close();
    onClose();
  });

  modal.querySelector("#modal-save").addEventListener("click", () => {
    const title = titleInput.value.trim();
    if (!title) {
      titleError.hidden = false;
      titleInput.focus();
      return;
    }
    onSaved({
      title,
      description: descInput.value.trim(),
      assignee: assigneeInput.value.trim(),
      labelIds: [...selected],
    });
    close();
  });

  titleInput.focus();
}
