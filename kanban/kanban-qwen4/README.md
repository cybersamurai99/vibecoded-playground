# Kanban Board

A local-first Kanban board for personal task management, built with vanilla
HTML, CSS and JavaScript (ES modules). No backend, no build step: all board
data lives in your browser's `localStorage`.

## Features

### Board & columns
- Default columns **To Do**, **In Progress** and **Done** on first run.
- **Add** columns with the "+ Add column" button.
- **Rename** columns by clicking (or focusing + `Enter` on) the column title
  and typing a new name; `Enter` saves, `Esc` cancels.
- **Reorder** columns by dragging a column **header** onto the left or right
  side of another column, or with the ← / → buttons in each header
  (keyboard-friendly).
- **Delete** a column with the ✕ button. Deleting never destroys data: the
  column *and all of its cards* are moved to the archive (you are asked to
  confirm first). Restore them anytime from the archive panel.

### Cards
- Create cards with the **+** button in a column header.
- Edit a card by clicking it (or focusing it and pressing `Enter`):
  title (required), plain-text description, colour-coded labels, assignee.
- **Labels**: toggle existing labels on a card, or create new ones inline
  (name + colour swatch). New labels become available in the label filter.
- **Assignee**: free-text name; shown as an avatar chip on the card and
  available in the assignee filter.
- **Delete** a card from the edit modal — it is soft-deleted to the archive.
- Cards in a column named **Done** (case-insensitive) show a ✓ completion
  indicator. Renaming a column away from "Done" removes the indicator.
- **Drag & drop** cards between columns and reorder them within a column
  (a blue line shows the drop position). `Ctrl/Cmd+Enter` saves the editor.
- The edit modal also has a **column selector** so cards can be moved
  without dragging (keyboard-accessible).

### Archiving
- Cards and columns are **soft-deleted to an archive** (slide-over panel
  opened from the header button, with a count badge).
- Archived **cards** can be restored to the column they came from (or the
  first column if that column no longer exists).
- Archived **columns** are restored to the end of the board together with
  their cards.
- **Permanent delete** is available per item in the archive (with
  confirmation).

### Search & filtering
- The search bar filters cards by **title and description** (case-insensitive).
- Filter by **label** and by **assignee** via the header dropdowns.
- All filters **combine with AND** logic (search + label + assignee).
- A "Clear filters" button appears while any filter is active; when no card
  matches, a banner offers the same.

### Theme
- Dark/light toggle in the header (☀️/🌙).
- First visit follows your OS preference (`prefers-color-scheme`).
- The choice is persisted in `localStorage`.

### Empty states & feedback
- Empty board, empty column and "no search results" states are shown.
- Toast notifications confirm adds, saves, archives, restores and deletes.

## Running with Docker

The image is a small `nginx:alpine` container serving the static app on
**port 8080**.

### Build and run

```bash
docker build -t kanban-board .
docker run -d --name kanban -p 8080:8080 kanban-board
```

Open <http://localhost:8080>.

### Stop and remove

```bash
docker stop kanban
docker rm kanban
```

### Docker Compose

`compose.yaml` defines a single `kanban` service (no top-level `version`
field — current Compose spec).

```bash
docker compose up -d --build   # build (if needed) and start in background
docker compose ps              # check status
docker compose down            # stop and remove containers/network
```

The app is again available at <http://localhost:8080> (`8080:8080` mapping).

## Running without Docker (development)

Any static file server works, e.g.:

```bash
python3 -m http.server 8080
```

Opening `index.html` directly from disk does **not** work reliably because
the app uses ES modules, which require HTTP.

## Code structure

```
index.html          Page shell: header controls, board mount point,
                    archive panel, modal/toast roots.
css/styles.css      All styling. Theme colours are CSS custom properties;
                    [data-theme="dark"] on <html> swaps the palette.
js/util.js          Tiny DOM helper (el()) and id/date utilities.
js/storage.js       localStorage persistence (board + theme) with validation.
js/store.js         State container: all mutations (columns, cards, labels,
                    archive), persistence and change notification.
js/filters.js       Filter state (search/label/assignee) and match logic.
js/render.js        Renders board, columns, cards, filter options, badges.
js/dnd.js           Native HTML5 drag & drop (cards + column reorder) via
                    event delegation on the board.
js/modal.js         <dialog>-based modal system (open/confirm/prompt).
js/card-editor.js   Card create/edit modal: fields, label picker, creator.
js/archive.js       Archive slide-over: list, restore, permanent delete.
js/toast.js         Transient feedback notifications.
js/main.js          Entry point: boots modules, wires header/board controls.
Dockerfile          nginx:alpine serving the static files on port 8080.
nginx.conf          nginx server config for the app.
compose.yaml        Compose spec for the local `kanban` service.
```

Data flow: UI events call **store** actions → the store mutates state,
persists it and notifies subscribers → **main.js** re-renders via
**render.js**. Filters live outside the persisted board state and are read
during rendering.

## Notes

- Board data is stored under the `kanban.board.v1` localStorage key; the
  theme under `kanban.theme`. Clearing site data resets the app to the
  default board.
- No accounts, no server, no sync — by design.
