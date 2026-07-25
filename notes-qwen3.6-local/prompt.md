# Note-Taking Web App

Build a note-taking web application that runs in Docker with a single container.

## Tech Stack
- **Backend**: Node.js + Express
- **Database**: SQLite via better-sqlite3 (file-based, stored in container)
- **Frontend**: Vanilla HTML/CSS/JS with TipTap rich text editor (loaded via ES modules from esm.sh)
- **Container**: Docker with Node 20 Alpine

## Features

### Rich Text Editor (TipTap)
- Toolbar with: Bold, Italic, Strikethrough, Code, H1/H2/H3, Bullet list, Numbered list, Task list, Blockquote, Code block, Horizontal rule, Link
- Content stored as TipTap JSON
- Auto-save: debounced 1 second after user stops typing, plus Ctrl+S / Cmd+S for immediate save
- Save status indicator (Saved/Saving/Error) shown in editor footer

### Notes
- Create, edit, delete notes with confirmation dialog
- Note list sidebar with title, text preview, timestamp, and tag badges
- Preview extracts plain text from TipTap JSON (recursive text extraction)
- Timestamps show relative time (e.g. "5m ago", "2d ago")

### Tags
- Add tags to notes via input in editor footer
- Remove tags from notes with × button on each tag
- Filter notes by clicking tags in sidebar
- "All Notes" filter to show everything
- Delete tags directly from sidebar (× button on hover)
- Orphaned tags (0 notes) are auto-deleted when removed from notes

### Search
- Full-text search across note titles and content
- Debounced 300ms after typing stops

### UI/UX

#### Theme System
- Dark theme (default) and light theme
- Detect system preference via `prefers-color-scheme` on first visit
- Manual toggle button (sun/moon icon)
- Persist choice in localStorage
- CSS custom properties for all colors with `[data-theme="light"]` overrides
- Smooth transitions on theme switch

#### Responsive Layout
- Desktop: sidebar (280px) + editor side by side
- Tablet (< 768px): sidebar slides in as overlay with backdrop
- Mobile (< 480px): sidebar takes 85vw, compact toolbar
- Sidebar collapsible on all screen sizes via hamburger toggle button

#### Design
- Modern, minimal design with subtle shadows and rounded corners
- System font stack
- CSS custom properties for theming
- No external CSS framework

## Docker
- Multi-stage not needed (simple app)
- `npm install --omit=dev` in Dockerfile
- Volume mount `./data:/app/data` for persistence
- Exposed port: 3000

## Important Implementation Notes

1. **TipTap loading**: Use ES module imports from esm.sh, NOT UMD script tags. Example:
   ```js
   import { Editor } from 'https://esm.sh/@tiptap/core@2.6.6';
   import StarterKit from 'https://esm.sh/@tiptap/starter-kit@2.6.6';
   ```

2. **BigInt handling**: better-sqlite3 v9+ returns `lastInsertRowid` as BigInt. Wrap with `Number()` before passing to queries or JSON serialization will fail silently.

3. **API defaults**: The `api()` fetch helper must default `opts` to `{}` since it's called without a second argument from list/load functions.

4. **Tag data model**: Tags in API responses must include both `id` and `name`. Use `GROUP_CONCAT(t.id || ':' || t.name)` in SQL and parse into `{id, name}` objects on the backend.

5. **Text preview**: Note content is TipTap JSON, not HTML. Use a recursive `extractText()` function to pull plain text from the JSON tree for sidebar previews.

6. **Orphaned tag cleanup**: After removing a tag from a note, delete any tags with 0 remaining note associations: `DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM note_tags)`

7. **Tag highlight**: When switching between "All Notes" and a specific tag, clear `.active` class from both `.tag-filter` and `.tag-item` elements to prevent stale highlights.




Anything else you need to proceed ask me.