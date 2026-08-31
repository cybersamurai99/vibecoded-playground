# FlowBoard

FlowBoard is a lightweight Kanban app built with vanilla HTML, CSS, and JavaScript. It keeps tasks organized in columns, supports labels and assignees, lets users archive and restore work, and persists board state with localStorage.

## Features

- Default board columns: To Do, In Progress, Done
- Add, rename, reorder, and delete columns
- Create, edit, archive, and restore tasks
- Drag and drop cards between and within columns
- Search by title and description
- Filter by label and assignee
- Dark and light mode toggle
- localStorage persistence across reloads
- Archive panel for soft-deleted cards and columns

## Docker build and run

Build the Docker image:

```bash
docker build -t flowboard .
```

Run the app on port 8080:

```bash
docker run --rm -p 8080:80 flowboard
```

Stop the container with `Ctrl+C` in the terminal where it is running.

## Docker Compose

Start the app with Docker Compose:

```bash
docker compose up --build -d
```

Stop it:

```bash
docker compose down
```

The app is served on `http://localhost:8080`.

## Code structure

- `index.html` — app shell and board layout
- `styles.css` — theme, layout, and component styling
- `js/state.js` — default board state and label metadata
- `js/storage.js` — localStorage lifecycle helpers
- `js/render.js` — board and archive rendering logic
- `js/app.js` — app state, interaction handlers, and drag-and-drop management
- `Dockerfile` — static web server packaging
- `compose.yaml` — local Docker Compose configuration

## Archive behavior

Deleting a column moves its cards into the archive panel instead of destroying them. Cards can be restored from the archive back to their original column. Archived items can also be permanently deleted from the archive list.

## Notes

- The app is intentionally simple and runs locally without a backend.
- All board state is kept in the browser using localStorage so refreshing the page keeps your work intact.
