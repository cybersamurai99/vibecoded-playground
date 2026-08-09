### The Prompt for the Coding Agent

**Project:** Personal Journal & Dream Log Web App
**Goal:** Build a responsive, single-container web application for logging daily journals and dreams.

**Tech Stack:**
*   **Backend:** Node.js with Express.
*   **Database:** `better-sqlite3` (Synchronous SQLite driver).
*   **Templating:** EJS (Embedded JavaScript templates) for server-side rendering.
*   **Frontend:** HTML5, CSS3, Vanilla JavaScript.
*   **Deployment:** Dockerized application (Node Alpine image).

**Core Features & Requirements:**

**1. UI Layout:**
*   **Split View:** Left sidebar for entry list, Right pane for editor/viewer.
*   **Responsive:** Must scale to browser size and work on mobile (sidebar should collapse or become a drawer on mobile).
*   **Sidebar:**
    *   Collapsible via a hamburger icon.
    *   Hierarchical list structure: `Year` -> `Month` -> `Entry Date/Time` -> `Optional Title`.
    *   Toggle switch: Filter list to show "All" (default) or "Dream Log Only".
    *   Entries marked as "Dream Log" must have a distinct font color in the list.
*   **Right Pane (Editor):**
    *   **Header:**
        *   Close icon (X) to exit edit mode/clear view.
        *   Optional Title input field.
        *   Date/Time display (auto-generated, read-only).
        *   Toggle switch: "Daily Journal" (default) vs "Dream Log".
        *   Manual Save button (icon changes color/state when unsaved changes exist).
    *   **Content Area:**
        *   Text area for entry content.
        *   Autosave functionality (trigger every 2 seconds of inactivity).
        *   Visual indicator: Show a faint "Saved" text when the entry is synced.
    *   **Empty State:** When not editing, show a prominent "Add New Entry" button.
    *   **Tags:**
        *   Add tags by typing `#tagname` in the text area.
        *   A "Tags" button opens a selection box to filter the list by multiple selected tags.

**2. Search Functionality:**
*   **Text Search:** Filters entries by content. Must match **whole words only** (e.g., searching "cat" finds "cat" but not "category").
*   **Tag Search:** If the search query starts with `#` (e.g., `#cat`), filter entries that contain that specific tag.

**3. Data Model (SQLite):**
*   `id`: Unique ID.
*   `title`: Text (nullable).
*   `content`: Text.
*   `entry_type`: Enum ('journal', 'dream').
*   `created_at`: DateTime.
*   `tags`: Store as a JSON array string or separate table (your choice, whichever is cleaner for querying).

**4. Authentication:**
*   **Single Password:** No username.
*   **Config:** Password is set via an environment variable `APP_PASSWORD` in the Docker container.
*   **Persistence:** Once authenticated, store a session token/cookie in the browser so the user never has to log in again unless they clear cookies.

**5. Styling:**
*   **Palette:** Greys, Blue-Greys, Off-White.
*   **Dream Log:** Use a distinct color for dream entries (suggest a soft blue or teal).
*   **Theme:** Dark mode aesthetic based on the provided sketch.

**6. Deliverables:**
*   `app.js` (or `server.js`): Main Express application.
*   `db.js`: Database initialization and helper functions using `better-sqlite3`.
*   `views/`: EJS template files.
*   `public/`: CSS and JS files.
*   `Dockerfile`: **Crucial:** Must include build dependencies (`build-essential`, `python3`, etc.) to compile the native `better-sqlite3` module, then remove them if possible to keep the image small, or use a multi-stage build.
*   `docker-compose.yml`: To define the volume mount for the SQLite database file so data persists.

**Implementation Notes:**
*   Since `better-sqlite3` is synchronous, ensure the Express routes handle the synchronous nature correctly (no need for `async/await` on DB calls, but keep route handlers clean).
*   Ensure the search logic handles word boundaries correctly (regex `\bword\b`).
*   Implement the autosave using `debounce` or `throttle` logic in JS to avoid saving on every keystroke.
*   Make sure the SQLite database file is created in a mounted volume path (e.g., `/app/data/journal.db`), not inside the container's ephemeral storage.