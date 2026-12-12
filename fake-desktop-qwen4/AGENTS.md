# AGENTS.md — notes for agents working in this repo

## Inspecting / verifying the web app: use the Playwright MCP service

- Use the **playwright** MCP server (via the `mcp` tool, e.g. `mcp({ server: "playwright" })`) to drive a real browser and confirm your work: navigate, click, type, press keys, evaluate JS, and take screenshots as visual evidence.
- Typical verification flow for this project:
  1. Start the local HTTP server (see below).
  2. `playwright_browser_navigate` → `http://localhost:<port>`.
  3. Interact with the desktop: double-click icons to open windows, drag title bars, click taskbar buttons, type in Notepad, press calculator keys.
  4. Use `playwright_browser_evaluate` for state checks (e.g. reading `localStorage`, z-indexes) and `playwright_browser_take_screenshot` for visual confirmation.
- Check `playwright_browser_console_messages` after interactions to catch JS errors.

## Local dev server: python http.server

- Serve this folder with Python's built-in server — no npm dependencies needed:

  ```
  python3 -m http.server 8000   # run from the project root, in the background
  ```

- **Always stop the server when you are done** (kill the background process, e.g. `pkill -f "http.server"` or kill the PID). Do not leave it running.
- The app also works by opening `index.html` directly (`file://`), but use the HTTP server for Playwright verification so `localStorage` behaves consistently across reloads.

## Project notes

- Vanilla HTML/CSS/JS only — no frameworks, no build step, no runtime npm dependencies (see README.md).
- Keep logic split by concern: window manager, taskbar, notepad, calculator, storage, desktop icons. The central `WindowManager` owns the open-windows list, z-index stacking, focus, and minimize/restore/close.
