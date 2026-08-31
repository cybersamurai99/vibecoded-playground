import { cardMatchesFilters, hasActiveFilters } from "./filters.js";
import { addCard, archiveCard } from "./store.js";

export function renderBoard(container, state, filters, callbacks) {
  container.innerHTML = "";

  if (state.columns.length === 0) {
    container.appendChild(emptyBoard(callbacks));
    return;
  }

  for (const column of state.columns) {
    container.appendChild(renderColumn(column, state, filters, callbacks));
  }
}

function renderColumn(column, state, filters, callbacks) {
  const el = document.createElement("div");
  el.className = "column";
  el.dataset.columnId = column.id;

  const header = document.createElement("div");
  header.className = "column-header";
  header.draggable = true;
  header.dataset.dndType = "column";
  header.dataset.columnId = column.id;

  const title = document.createElement("h3");
  title.className = "column-title";
  title.textContent = column.title;
  title.title = column.title;

  const count = document.createElement("span");
  count.className = "column-count";
  const visibleCount = column.cardIds.filter((id) => cardMatchesFilters(state.cards[id], filters)).length;
  count.textContent = visibleCount;

  const menuBtn = document.createElement("button");
  menuBtn.className = "column-menu-btn";
  menuBtn.type = "button";
  menuBtn.textContent = "⋯";
  menuBtn.setAttribute("aria-label", `Actions for ${column.title}`);
  menuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleColumnMenu(el, menuBtn, column, state, callbacks);
  });

  header.appendChild(title);
  header.appendChild(count);
  header.appendChild(menuBtn);
  el.appendChild(header);

  const list = document.createElement("div");
  list.className = "card-list";
  list.dataset.dndType = "card-list";
  list.dataset.columnId = column.id;

  const visibleCards = column.cardIds
    .map((id) => state.cards[id])
    .filter((card) => card && cardMatchesFilters(card, filters));

  if (column.cardIds.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = hasActiveFilters(filters) ? "No cards match the filters" : "No cards yet";
    list.appendChild(empty);
  } else if (visibleCards.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No cards match the filters";
    list.appendChild(empty);
  } else {
    for (const card of visibleCards) {
      list.appendChild(renderCard(card, state, callbacks));
    }
  }

  el.appendChild(list);

  const footer = document.createElement("div");
  footer.className = "column-footer";
  const addBtn = document.createElement("button");
  addBtn.className = "btn add-card-btn";
  addBtn.type = "button";
  addBtn.textContent = "+ Add card";
  addBtn.addEventListener("click", () => {
    const card = addCard(state, column.id, {});
    callbacks.onCardCreated(card.id, column.id);
  });
  footer.appendChild(addBtn);
  el.appendChild(footer);

  return el;
}

function renderCard(card, state, callbacks) {
  const el = document.createElement("article");
  el.className = "card";
  el.dataset.cardId = card.id;
  el.draggable = true;
  el.dataset.dndType = "card";
  el.tabIndex = 0;

  if (isDoneColumn(card, state)) el.classList.add("done-card");

  const titleEl = document.createElement("h4");
  titleEl.className = "card-title";
  titleEl.textContent = card.title;
  el.appendChild(titleEl);

  if (card.description && card.description.trim()) {
    const desc = document.createElement("p");
    desc.className = "card-desc-preview";
    desc.textContent = card.description;
    el.appendChild(desc);
  }

  const meta = document.createElement("div");
  meta.className = "card-meta";

  for (const labelId of card.labelIds) {
    const label = state.labels.find((l) => l.id === labelId);
    if (!label) continue;
    const chip = document.createElement("span");
    chip.className = "label-chip";
    const dot = document.createElement("span");
    dot.className = "label-dot";
    dot.style.background = label.color;
    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(label.name));
    meta.appendChild(chip);
  }

  if (card.assignee && card.assignee.trim()) {
    const chip = document.createElement("span");
    chip.className = "assignee-chip";
    const avatar = document.createElement("span");
    avatar.className = "assignee-avatar";
    avatar.textContent = card.assignee.trim().charAt(0).toUpperCase();
    chip.appendChild(avatar);
    chip.appendChild(document.createTextNode(card.assignee.trim()));
    meta.appendChild(chip);
  }

  if (card.labelIds.length > 0 || card.assignee) el.appendChild(meta);

  el.addEventListener("click", (e) => {
    window.clearTimeout(el._clickTimer);
    el._clickTimer = window.setTimeout(() => callbacks.onCardClick(card.id), 250);
  });
  el.addEventListener("dblclick", (e) => {
    window.clearTimeout(el._clickTimer);
    callbacks.onCardClick(card.id);
  });
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      callbacks.onCardClick(card.id);
    }
    if (e.key === "Delete") {
      e.preventDefault();
      if (confirm("Move this card to the archive?")) {
        archiveCard(state, card.id);
        callbacks.onStateChange("Card archived");
      }
    }
  });
  return el;
}

function isDoneColumn(card, state) {
  const column = state.columns.find((c) => c.id === card.homeColumnId) ||
    state.columns.find((c) => c.cardIds.includes(card.id));
  return column ? column.title.toLowerCase() === "done" : false;
}

function toggleColumnMenu(columnEl, btn, column, state, callbacks) {
  const existing = columnEl.querySelector(".column-menu");
  if (existing) {
    existing.remove();
    return;
  }
  const menu = document.createElement("div");
  menu.className = "column-menu";
  columnEl.style.position = "relative";

  const mkBtn = (text, cls, fn) => {
    const b = document.createElement("button");
    b.className = `btn ${cls || ""}`;
    b.type = "button";
    b.textContent = text;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      menu.remove();
      fn();
    });
    return b;
  };

  menu.appendChild(mkBtn("Rename", "", () => callbacks.onRenameColumn(column.id)));
  menu.appendChild(
    mkBtn(`Archive (${column.cardIds.length} card${column.cardIds.length === 1 ? "" : "s"})`, "danger", () => {
      if (column.cardIds.length > 0) {
        const ok = confirm(
          `This column has ${column.cardIds.length} card(s). Archiving the column will move its cards to the archive, where they can be restored. Continue?`
        );
        if (!ok) return;
      } else if (!confirm("Archive this column?")) {
        return;
      }
      callbacks.onArchiveColumn(column.id);
    })
  );

  columnEl.appendChild(menu);
  const close = (e) => {
    if (!menu.contains(e.target)) {
      menu.remove();
      document.removeEventListener("click", close);
    }
  };
  setTimeout(() => document.addEventListener("click", close), 0);
}

function emptyBoard(callbacks) {
  const wrap = document.createElement("div");
  wrap.className = "board-empty";
  wrap.innerHTML = "<p>Your board is empty.</p>";
  const btn = document.createElement("button");
  btn.className = "btn primary";
  btn.type = "button";
  btn.textContent = "+ Add your first column";
  btn.addEventListener("click", () => callbacks.onAddColumn());
  wrap.appendChild(btn);
  return wrap;
}

export function renderArchive(container, state, callbacks) {
  container.innerHTML = "";

  const cardsSection = document.createElement("div");
  cardsSection.className = "archive-section";
  cardsSection.innerHTML = "<h3>Archived cards</h3>";
  if (state.archive.cards.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-note";
    empty.textContent = "Nothing archived yet. Archive a card or column to see it here.";
    cardsSection.appendChild(empty);
  } else {
    state.archive.cards.forEach((entry, index) => {
      cardsSection.appendChild(renderArchiveCardItem(entry, index, state, callbacks));
    });
  }
  container.appendChild(cardsSection);

  const columnsSection = document.createElement("div");
  columnsSection.className = "archive-section";
  columnsSection.innerHTML = "<h3>Archived columns</h3>";
  if (state.archive.columns.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-note";
    empty.textContent = "No archived columns.";
    columnsSection.appendChild(empty);
  } else {
    for (const entry of state.archive.columns) {
      const item = document.createElement("div");
      item.className = "archive-item";
      const info = document.createElement("div");
      info.className = "info";
      info.innerHTML = `<div class="title"></div><div class="sub"></div>`;
      info.querySelector(".title").textContent = entry.title;
      info.querySelector(".sub").textContent = `Archived ${formatDate(entry.archivedAt)}`;
      const actions = document.createElement("div");
      actions.className = "actions";
      const restore = document.createElement("button");
      restore.className = "btn";
      restore.type = "button";
      restore.textContent = "Restore";
      restore.addEventListener("click", () => callbacks.onRestoreColumn(entry.id));
      const del = document.createElement("button");
      del.className = "btn danger";
      del.type = "button";
      del.textContent = "Delete forever";
      del.addEventListener("click", () => {
        if (confirm(`Permanently delete the column "${entry.title}"? This cannot be undone.`)) {
          callbacks.onDeleteColumn(entry.id);
        }
      });
      actions.appendChild(restore);
      actions.appendChild(del);
      item.appendChild(info);
      item.appendChild(actions);
      columnsSection.appendChild(item);
    }
  }
  container.appendChild(columnsSection);
}

function renderArchiveCardItem(entry, index, state, callbacks) {
  const item = document.createElement("div");
  item.className = "archive-item archived-card";
  const info = document.createElement("div");
  info.className = "info";
  const titleEl = document.createElement("div");
  titleEl.className = "title";
  titleEl.textContent = entry.card.title;
  const sub = document.createElement("div");
  sub.className = "sub";
  const home = state.columns.find((c) => c.id === entry.homeColumnId);
  sub.textContent = `Originally in ${home ? home.title : "an archived column"} · Archived ${formatDate(entry.archivedAt)}`;
  info.appendChild(titleEl);
  info.appendChild(sub);

  const actions = document.createElement("div");
  actions.className = "actions";
  const edit = document.createElement("button");
  edit.className = "btn";
  edit.type = "button";
  edit.textContent = "Edit";
  edit.addEventListener("click", () => callbacks.onEditArchivedCard(entry));
  const restore = document.createElement("button");
  restore.className = "btn";
  restore.type = "button";
  restore.textContent = "Restore";
  restore.addEventListener("click", () => callbacks.onRestoreCard(entry));
  const del = document.createElement("button");
  del.className = "btn danger";
  del.type = "button";
  del.textContent = "Delete";
  del.addEventListener("click", () => {
    if (confirm(`Permanently delete the card "${entry.card.title}"? This cannot be undone.`)) {
      callbacks.onDeleteCard(index);
    }
  });
  actions.appendChild(edit);
  actions.appendChild(restore);
  actions.appendChild(del);

  item.appendChild(info);
  item.appendChild(actions);
  return item;
}

function formatDate(ts) {
  if (!ts) return "unknown date";
  return new Date(ts).toLocaleDateString();
}
