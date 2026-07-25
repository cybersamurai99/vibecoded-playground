# Note-Taking Web App

Build a note-taking web application that runs in Docker with a single container.

## Tech Stack
- **Backend**: Node.js + Express
- **Database**: SQLite via better-sqlite3 (file-based, stored in container)
- **Frontend**: Vanilla HTML/CSS/JS (Plain text input)
- **Container**: Docker with Node 20 Alpine

## Features

### Plain Text Editor
- A clean, high-performance text area for note content.
- **Title**: A dedicated input field for the note title, displayed in **bold** in the UI.
- **Manual Save**: A dedicated "Save" button in the editor footer. 
- **Save Logic**: Clicking the "Save" button triggers an API request to persist changes.
- **Keyboard Shortcut**: Support `Ctrl+S` / `Cmd+S` to trigger the save action.
- **Save Status**: A status indicator (Saved/Saving/Error) shown in the editor footer that updates based on the current state of the save request.

### Notes
- Create, edit, delete notes with confirmation dialog.
- Note list sidebar with title (bold), text preview, timestamp, and tag badges.
- Preview extracts a snippet of the plain text content for the sidebar.
- Timestamps show relative time (e.g. "5m ago", "2d ago").

### Tags
- Add tags to notes via input in editor footer.
- Remove tags from notes with × button on each tag.
- Filter notes by clicking tags in sidebar.
- "All Notes" filter to show everything.
- Delete tags directly from sidebar (× button on hover).
- Orphaned tags (0 notes) are auto-deleted when removed from notes.

### Search
- Full-text search across note titles and content.
- Debounced 300ms after typing stops.

## UI/UX

#### Theme System
- Dark theme (default) and light theme.
- Detect system preference via `prefers-color-scheme` on first visit.
- Manual toggle button (sun/moon icon).
- Persist choice in localStorage.
- CSS custom properties for all colors with `[data-theme="light"]` overrides.
- Smooth transitions on theme switch.

#### Responsive Layout
- Desktop: sidebar (280px) + editor side by side.
- Tablet (< 768px): sidebar slides in as overlay with backdrop.
- Mobile (< 480px): sidebar takes 85vw, compact toolbar.
- Sidebar collapsible on all screen sizes via hamburger toggle button.

#### Design
- Modern, minimal design with subtle shadows and rounded corners.
- System font stack.
- CSS custom properties for theming.
- No external CSS framework.

## Docker
- Multi-stage not needed (simple app).
- create docker compose file
- `npm install --omit=dev` in Dockerfile.
- Volume mount `./data:/app/data` for persistence.
- Exposed port: 3000

## Important Implementation Notes

1. **BigInt handling**: better-sqlite3 v9+ returns `lastInsertRowid` as BigInt. Wrap with `Number()` before passing to queries or JSON serialization will fail silently.

2. **API defaults**: The `api()` fetch helper must default `opts` to `{}` since it's called without a second argument from list/load functions.

3. **Tag data model**: Tags in API responses must include both `id` and `name`. Use `GROUP_CONCAT(t.id || ':' || t.name)` in SQL and parse into `{id, name}` objects on the backend.

4. **Orphaned tag cleanup**: After removing a tag from a note, delete any tags with 0 remaining note associations: `DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags)`

5. **Tag highlight**: When switching between "All Notes" and a specific tag, clear `.active` class from both `.tag-filter` and `.tag-item` elements to prevent stale highlights.