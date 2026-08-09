## Plan: Personal Journal & Dream Log Web App

**TL;DR:** Build a responsive, single-container web application for logging daily journals and dreams using Node.js + Express + better-sqlite3. The app features a split-view UI with a collapsible sidebar for entry navigation and a right-pane editor, with autosave, whole-word search, tag filtering, and password authentication via HTTP-only cookies.

### Tech Stack
- **Backend:** Node.js with Express
- **Database:** SQLite via `better-sqlite3` (synchronous, zero-config)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Deployment:** Docker container with volume-mounted SQLite database

---

**Steps**

### Phase 1: Project Setup and Database Layer

1. **Initialize Node.js project structure**
   - Create `package.json` with dependencies: `express`, `better-sqlite3`, `dotenv`
   - Create directory structure: `routes/`, `db/`, `public/css/`, `public/js/`, `views/`
   - *Files to create:* `package.json`, `.env.example`, directory structure

2. **Implement SQLite database layer**
   - Create database initialization script with schema for entries table
   - Schema: `id` (INTEGER PRIMARY KEY), `title` (TEXT), `content` (TEXT), `entry_type` (TEXT CHECK), `created_at` (DATETIME DEFAULT), `tags` (TEXT stored as JSON array)
   - Implement CRUD operations: create, read, update, delete, search with whole-word matching, tag filtering
   - *Files to create:* `db/init.js`, `db/entries.js`
   - *Key functions:* `createEntry()`, `getEntries()`, `updateEntry()`, `deleteEntry()`, `searchEntries()`, `getEntriesByTags()`

3. **Configure Express server and routing**
   - Set up Express app with EJS templating engine
   - Create REST API endpoints: `GET /api/entries`, `POST /api/entries`, `PUT /api/entries/:id`, `DELETE /api/entries/:id`, `GET /api/entries/search`, `GET /api/tags`
   - Serve static files from `public/` directory
   - *Files to create:* `app.js`, `routes/api.js`

### Phase 2: Authentication System

4. **Implement password protection**
   - Create login page with password input (no username)
   - Validate password against `APP_PASSWORD` environment variable
   - Set HTTP-only cookie with 1-year expiration on successful authentication
   - Add middleware to protect routes - redirect to login if not authenticated
   - *Files to create:* `views/login.ejs`, `middleware/auth.js`
   - *Dependencies:* `cookie-parser` package

### Phase 3: Frontend UI Implementation

5. **Create main layout template**
   - Build EJS template with split-view layout matching the sketch:
     - Left sidebar: Search bar, Tags button, Journal/Dream toggle, hierarchical entry list (Year → Month → Date/Time → Title)
     - Right pane: Header with close button, title input, date/time display, journal/dream toggle, save button; content area with textarea; tags button at bottom
   - Implement responsive design with hamburger menu for mobile
   - *Files to create:* `views/index.ejs`, `public/css/style.css`
   - *Color palette:* Background `#1e272e`, Surface `#2f3640`, Text `#f5f6fa`, Accent `#747d8c`, Dream Log `#70a1ff`

6. **Implement sidebar functionality**
   - Create hierarchical year/month/entry list structure
   - Implement collapsible sidebar with hamburger icon toggle
   - Add Journal/Dream filter toggle
   - Style dream log entries with distinct color (`#70a1ff`)
   - *Files to modify:* `public/js/app.js`, `public/css/style.css`

7. **Implement editor functionality**
   - Create textarea for entry content with autosave (2-second debounce)
   - Implement manual save button with visual state changes
   - Add "Saved" indicator that appears after sync
   - Handle title input and date/time auto-generation
   - Implement journal/dream type toggle
   - *Files to modify:* `public/js/app.js`
   - *Key functions:* `autosave()`, `manualSave()`, `debounce()`

8. **Implement tag system**
   - Parse `#tagname` from textarea content
   - Create tags selection modal/panel when Tags button is clicked
   - Filter entries by multiple selected tags
   - Store tags as JSON array in database
   - *Files to modify:* `public/js/app.js`, `db/entries.js`, `routes/api.js`

### Phase 4: Search Functionality

9. **Implement search features**
   - Text search with whole-word matching using regex `\bword\b`
   - Tag search when query starts with `#` (e.g., `#cat` filters by that tag)
   - Update sidebar list dynamically based on search results
   - *Files to modify:* `public/js/app.js`, `routes/api.js`, `db/entries.js`

### Phase 5: Docker Configuration

10. **Create Docker configuration**
    - Write `Dockerfile` for Node.js application
    - Create `docker-compose.yml` with volume mount for SQLite database persistence
    - Ensure database file is created in `/data/journal.db` (mounted volume path)
    - *Files to create:* `Dockerfile`, `docker-compose.yml`, `.dockerignore`

---

**Relevant Files**
- `app.js` - Main Express application entry point
- `db/init.js` - Database initialization and schema creation
- `db/entries.js` - Database query functions for entries CRUD and search
- `routes/api.js` - REST API route definitions
- `middleware/auth.js` - Authentication middleware
- `views/index.ejs` - Main application template
- `views/login.ejs` - Login page template
- `public/js/app.js` - Frontend JavaScript (autosave, search, UI interactions)
- `public/css/style.css` - All styling including dark theme and responsive design
- `Dockerfile` - Container definition
- `docker-compose.yml` - Volume mounting and environment configuration

---

**Verification**
1. Run `docker-compose up` and verify app starts without errors
2. Test authentication: access root URL, should redirect to login; enter correct password from `APP_PASSWORD` env var
3. Create a new journal entry, verify it appears in sidebar hierarchy and persists after page refresh
4. Create a dream log entry, verify it displays in distinct color (`#70a1ff`) in sidebar
5. Test autosave: type in editor, wait 2 seconds, verify "Saved" indicator appears and data persists
6. Test whole-word search: enter "cat" in search, verify it matches "cat" but not "category"
7. Test tag search: add `#work` tag to entry, search `#work`, verify only tagged entries appear
8. Test tag filtering: click Tags button, select multiple tags, verify sidebar filters correctly
9. Test responsive design: resize browser to mobile width, verify hamburger menu appears and sidebar collapses
10. Verify database persistence: stop and restart container, verify all entries are still present

---

**Decisions**
- **better-sqlite3 over sqlite3:** Synchronous API is simpler for single-user app, no callback hell, better performance for this use case
- **EJS templating:** Lightweight server-side rendering, easy to maintain, no build step required
- **Tags stored as JSON in TEXT column:** Simpler schema than separate table, easier to query with SQLite's JSON1 extension
- **2-second autosave debounce:** Balances responsiveness with database write frequency
- **HTTP-only cookie for auth:** Secure, persistent across sessions, no login required on return visits
- **Dark theme by default:** Matches user's sketch and modern aesthetic preferences

**Scope Boundaries:**
- *Included:* Single-user journaling, dream logging, search, tags, authentication, Docker deployment
- *Excluded:* Multi-user support, user profiles, data export/import (can be added later), markdown/rich text editing, image uploads

---

**Further Considerations**
1. **Data backup strategy:** Consider adding a simple API endpoint to export all entries as JSON for backup purposes
2. **Markdown support:** The textarea is plain text now - could add a lightweight markdown parser (like `marked`) if rich formatting is desired
3. **Entry archiving:** For long-term use, consider adding an "archive" flag to hide old entries from the main view without deleting them
