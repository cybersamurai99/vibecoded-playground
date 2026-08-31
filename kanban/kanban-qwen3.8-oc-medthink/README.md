# Kanban

A small, polished Kanban board for personal task management. Built with **vanilla HTML, CSS, and JavaScript** — no frameworks, no build step, no backend. All data is persisted in your browser's `localStorage`, so refreshing the page never loses your work.

## Features

- **Board & columns** — Three default columns (To Do, In Progress, Done). Add, rename, reorder (drag the column header), and delete columns.
- **Cards** — Create, edit, and delete cards. Each card has a required title, an optional plain-text description, one or more colour-coded labels, and an optional assignee. Cards in a column named "Done" get a green checkmark.
- **Drag & drop** — Move cards between columns, reorder cards within a column, and reorder columns by dragging their headers.
- **Archiving** — Cards and columns can be archived (soft-deleted) and later restored or permanently deleted from the Archive view. Deleting a column moves its cards to the archive rather than destroying them.
- **Search & filters** — A search box filters cards by title and description. Label and assignee filters are available from the top bar and combine with search.
- **Theme** — Dark/light toggle, persisted to `localStorage`.
- **Keyboard** — Cards are focusable; `Enter`/`Space` opens the editor, `Delete` archives the focused card, `Esc` closes menus and modals.

## Running with Docker

The app ships as a small production image (nginx on alpine) that serves the static files over HTTP.

### Build and run

```bash
docker build -t kanban-app .
docker run -d --name kanban -p 8080:8080 kanban-app
```

Open <http://localhost:8080> in your browser.

Stop and remove the container:

```bash
docker stop kanban && docker rm kanban
```

### Build and run with Docker Compose

```bash
docker compose up -d --build
```

Open <http://localhost:8080>.

Stop the service:

```bash
docker compose down
```

The service listens on port **8080** inside the container, mapped to `8080` on the host by default. Change the mapping in `compose.yaml` if you need a different host port.

> Note: `compose.yaml` uses the current Docker Compose spec and intentionally omits the deprecated top-level `version` field.

## Code structure

```
├── index.html          # App shell: top bar, board/archive views, modal root, toasts
├── css/
│   └── style.css       # Theme variables (light/dark), layout, components
├── js/
│   ├── app.js          # Entry point: wires state, events, theme, filters, archive
│   ├── state.js        # State shape, localStorage load/save, label defaults, id generator
│   ├── store.js        # All mutations (columns, cards, archive) — pure functions on state
│   ├── render.js       # Builds the board and archive DOM from state
│   ├── dnd.js          # HTML5 drag & drop for cards and column headers
│   ├── modal.js        # Card create/edit dialog with label palette and assignee datalist
│   ├── filters.js      # Search + label + assignee matching (combined with AND)
│   └── toast.js        # Lightweight action feedback
├── Dockerfile          # Two-stage: stage files → nginx:alpine serving on :8080
├── compose.yaml        # Local app service, no `version` field
└── nginx.conf          # Listens on 8080, serves the static app, long cache for assets
```

### Design notes

- **State is the single source of truth.** `state.js` defines the shape; `store.js` exposes small, pure mutation functions (`addColumn`, `moveCard`, `archiveColumn`, …) that mutate the in-memory state and call `saveState`. Rendering (`render.js`) is a pure function of `state + filters`.
- **No framework, no router.** The app is a single page. `app.js` keeps a reference to the state object, calls a mutation, then calls `refresh()` to re-render the visible view (board or archive).
- **Archiving is a soft delete.** `state.archive` holds `{ cards: [...], columns: [...] }`. Archiving a column moves each of its cards into `archive.cards` and tags them with `homeColumnId` so restoring the column brings its cards back. Restoring a card re-attaches it to its home column (or to a fresh default column if the board is empty).
- **Filters combine with AND.** A card is visible only if it matches the search query *and* (if any labels are selected) has at least one selected label *and* (if any assignees are selected) is assigned to one of them.
- **Theme persistence.** `js/state.js` exports `THEME_KEY`; `app.js` reads it on load and writes it back on toggle.
- **No build step.** `index.html` loads `js/app.js` as an ES module, and the browser fetches the rest from the same origin. The Docker image is just nginx serving the folder.

## Local development (no Docker)

Because there's no build step, you can also serve the directory directly:

```bash
python3 -m http.server 8080
# or: npx serve .
```

Then open <http://localhost:8080>.
