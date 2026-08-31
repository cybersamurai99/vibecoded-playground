# 📋 Kanban Board

A polished, local-first Kanban board built with **vanilla HTML, CSS, and JavaScript** — no frameworks, no build step. All data persists in your browser's `localStorage`, so refreshing never loses work.

![columns](https://img.shields.io/badge/columns-drag%20%26%20drop-blue) ![cards](https://img.shields.io/badge/cards-labels%2C%20assignees-green) ![theme](https://img.shields.io/badge/theme-dark%2Flight-purple)

## Features

- **Board & columns** — default `To Do`, `In Progress`, `Done` columns. Add, rename, reorder (drag the header), and archive columns.
- **Cards** — title, plain-text description, multiple colour-coded labels, optional assignee. Drag cards between columns and reorder within a column.
- **Done indicator** — cards in a column literally named `Done` show a ✓ badge and a strikethrough title.
- **Archive** — soft-delete cards or entire columns to an archive area. View, restore, or permanently delete archived items. Archive actions show an **Undo** toast for a few seconds.
- **Search & filters** — search by title/description, filter by label, filter by assignee. Filters combine (AND).
- **Themes** — dark/light toggle, persisted across reloads, defaults to your OS preference.
- **Local persistence** — everything saved to `localStorage`; survives refreshes and browser restarts.

## Running with Docker Compose (recommended)

The app is served on port **8080**.

```bash
# Start (builds the image on first run)
docker compose up -d --build

# Check it's healthy
docker compose ps
# → kanban   running   healthy

# Stop and remove the container (image + data in the browser are kept)
docker compose down

# Stop AND remove the built image too
docker compose down --rmi local
```

Then open <http://localhost:8080> in your browser.

## Running a plain Docker image

```bash
# Build
docker build -t kanban .

# Run (host port 8080 → container port 8080)
docker run -d --name kanban -p 8080:8080 kanban

# Stop
docker stop kanban && docker rm kanban

# Remove the image
docker rmi kanban
```

Open <http://localhost:8080>.

> If port 8080 is taken, change the *host* port only: `docker run -p 8090:8080 kanban`, then open `http://localhost:8090`.

## Smoke-testing the container

```bash
# 1. Page loads
curl -s http://localhost:8080/ | head -5
# → <!DOCTYPE html> ...

# 2. Static assets are served
curl -sI http://localhost:8080/js/main.js | head -3
# → HTTP/1.1 200 OK ...

# 3. Container reports healthy
docker inspect --format '{{.State.Health.Status}}' kanban
# → healthy
```

## Code structure

```
.
├── index.html          # Page shell: header, board container, modal roots
├── css/
│   └── styles.css      # Design tokens (light/dark) + all component styles
├── js/
│   ├── main.js         # Entry point: state ownership + action wiring
│   ├── state.js        # Board model, seed data, all mutations, localStorage
│   ├── board.js        # Board rendering (columns/cards) + filter dropdowns
│   ├── dnd.js          # Native HTML5 drag-and-drop for cards & column headers
│   ├── modals.js       # Card editor, column menu, confirm dialogs
│   ├── archive.js      # Archive view rendering (restore / permanent delete)
│   ├── filters.js      # Combined search + label + assignee matching
│   ├── labels.js       # Built-in label definitions (id, name, colours)
│   └── ui.js           # el()/clear() DOM helpers + toast notifications
├── Dockerfile          # nginx:1.27-alpine serving the static app on :8080
├── nginx.conf          # Serves on 8080, gzip, 7-day asset cache
└── compose.yaml        # Local service: port 8080, healthcheck, restart policy
```

**How it works** — `main.js` owns the single state object. Every user action (add/rename/move/archive/restore) mutates state, then calls `commit()`, which persists to `localStorage` and re-renders. Rendering is a full re-build of the board from state, which keeps the DOM and state in lockstep and makes drag-and-drop re-wiring trivial after each mutation.

## Notes on behaviour

- **Deleting a column never loses its cards.** The "Archive column" action moves the column and all its cards into the archive, where you can restore them (cards return to the same column) or delete them permanently.
- **Done detection** is based on the column title being exactly `Done` (case-insensitive). Rename a column to `Done` and its cards instantly get the completion indicator.
- **Assignee filtering** only lists assignees that actually exist on live cards, so the dropdown stays tidy.
- **Label set** is fixed to seven built-in labels (priorities, bug, feature, idea, waiting). Colours are chosen for readability in both themes.

## Privacy

There is no backend and no network traffic beyond serving the static files. Everything lives in your browser's `localStorage` under the keys `kanban.board.v1` (board data) and `kanban.theme` (theme preference).
