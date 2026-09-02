# Fake Desktop

A playful fake OS desktop that runs entirely in your browser — vanilla HTML, CSS, and JavaScript only. No frameworks, no build step, no runtime dependencies.

## How to run

Option 1 — just open it:

```
open index.html        # or double-click the file in your file manager
```

Option 2 — minimal dev server (either works):

```
python3 -m http.server 8000     # then visit http://localhost:8000
# or
npx serve .
```

## Features

**Desktop shell**
- Full-viewport gradient wallpaper (pure CSS, no images).
- Two desktop icons — Notepad and Calculator. Single-click selects/highlights, double-click opens the app.
- Icons are draggable; their positions persist across reloads via `localStorage`.

**Windows**
- Each app opens in its own window with a title bar, minimize (–) and close (×) buttons.
- Windows drag by the **title bar only**; content areas never move the window.
- Clicking any part of a window brings it to the front (incrementing z-index); the focused window has an accent-colored title bar.
- Only the focused window's app receives keyboard input.
- Minimize hides the window but keeps its taskbar button; clicking that button restores it. Minimized windows can't be interacted with until restored.
- Close removes the window and its taskbar entry; reopening from the desktop icon creates a fresh instance (Notepad reloads its saved document, Calculator starts cleared).
- New windows open slightly offset so they don't perfectly stack.
- Titles longer than 18 characters are ellipsized in both the title bar and the taskbar (e.g. `Untitled — Notep…`).

**Taskbar**
- Fixed at the bottom; one button per open window (including minimized ones), labeled with the (ellipsized) window title.
- Clicking a taskbar button restores a minimized window or brings a visible one to the front.
- Small clock on the right.

**Notepad**
- Multi-line textarea filling the window below the title bar.
- Auto-saves to `localStorage` on input (debounced 500 ms); loads the last saved document on open; pending saves are flushed when the window closes.
- Title shows a trailing " •" while there are unsaved changes, which also demonstrates live title/taskbar updates and ellipsis.

**Calculator**
- Four-function: + − × ÷ with digits 0–9, decimal point, `=` and clear (`C`).
- Display shows the current input or result; divide-by-zero shows `Error` without crashing (next digit or C recovers).
- Keyboard support while its window is focused: digits, `.`, `+ - * /`, Enter/`=`, Escape (clear).

## Persistence

Stored in `localStorage` under the `fakeos.` namespace:

| Key | Contents |
| --- | --- |
| `fakeos.notepad.doc` | Last saved Notepad document text |
| `fakeos.icons.positions` | Desktop icon positions `{notepad:{x,y}, calculator:{x,y}}` |

## File structure

```
index.html            Shell markup: desktop, layers, taskbar; loads scripts in order
css/style.css         Dark theme: wallpaper, windows, title bars, taskbar, both apps
js/storage.js         Safe JSON wrapper around localStorage (namespaced keys)
js/window-manager.js  Central window manager: open list, z-index, focus, drag, minimize/close, titles
js/taskbar.js         Taskbar buttons (synced with the window manager) + clock
js/notepad.js         Notepad applet (auto-save/load via storage)
js/calculator.js      Calculator applet (immediate-execution model, keyboard support)
js/desktop-icons.js   Desktop icons: select, double-click open, drag + position persistence
js/main.js            Wires everything together; global keyboard routing to the focused window
```

Plain `<script>` tags (no ES modules) so the app works when opened directly from `file://` as well as over HTTP.
