# Kanban Board

A polished, self-contained Kanban board for personal task management. Built with vanilla HTML, CSS, and JavaScript — no framework dependencies.

## Quick Start

### Docker Compose (Recommended)

```bash
# Build and start
docker compose up --build -d

# Stop
docker compose down
```

The app will be available at **http://localhost:8081**.

### Docker (Manual)

```bash
# Build the image
docker build -t kanban .

# Run the container
docker run -d -p 8081:80 --name kanban kanban

# Stop the container
docker stop kanban && docker rm kanban
```

The app will be available at **http://localhost:8081**.

## Features

### Board & Columns
- Default columns: **To Do**, **In Progress**, **Done**
- Add, rename, reorder (drag-and-drop headers), and delete columns
- When deleting a column with cards, all cards are moved to the **Archive** (not silently destroyed)

### Cards
- Create, edit, and delete cards within any column
- Each card includes:
  - **Title** (required)
  - **Description** (plain text)
  - **Colour-coded labels** (Bug, Feature, Improvement, Urgent, Design, Docs)
  - **Assignee** name (optional)
- Cards in the **Done** column show a green checkmark completion indicator
- Drag-and-drop cards between columns and reorder within a column

### Archiving
- Soft-delete cards to an archive area (via the card edit modal or column deletion)
- View, restore, or permanently delete archived items via the 📦 button

### Search & Filtering
- Real-time search by card title and description
- Filter by label (colour/category)
- Filter by assignee name
- All filters combine (AND logic)

### Theme
- Dark/light mode toggle (🌙 button)
- Theme preference persists across reloads

### Persistence
- All board data and theme preference are stored in **localStorage**
- Refreshing or reloading the page does not lose any work

## Code Structure

```
├── index.html          # Main HTML with modals and structure
├── css/
│   └── style.css       # All styles, CSS variables for theming
├── js/
│   ├── constants.js    # Shared constants (labels, default columns, storage keys)
│   ├── state.js        # State management, CRUD operations, localStorage persistence
│   ├── theme.js        # Dark/light theme toggle and persistence
│   ├── filters.js      # Search and filter logic
│   ├── render.js       # DOM rendering, modal management
│   ├── dragdrop.js     # Drag-and-drop handlers for cards and columns
│   ├── archive.js      # Archive view and restore logic
│   └── app.js          # Entry point, event wiring, toast notifications
├── Dockerfile          # Nginx-based production image
└── compose.yaml        # Docker Compose service definition
```

Each module is a self-contained IIFE (Immediately Invoked Function Expression) that separates concerns: state management, rendering, drag-and-drop, filtering, and persistence are all isolated.

## Notes

- **No backend required** — all data lives in the browser's localStorage.
- **Column deletion safety**: Deleting a column moves all its cards to the Archive. They can be restored later from the Archive view.
- **Keyboard support**: Press `Escape` to close any open modal.
