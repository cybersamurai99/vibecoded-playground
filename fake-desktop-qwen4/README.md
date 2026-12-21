# Mini Desktop

A toy desktop environment for the browser — draggable windows, a taskbar,
and two working applets (Notepad and Calculator). Built with **vanilla
HTML, CSS, and JavaScript only**: no frameworks, no build step, no runtime
dependencies.

## How to run

Open `index.html` directly in a desktop browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

(Serving over HTTP keeps `localStorage` consistent across reloads, which is
nice when testing persistence — but `file://` works too.)

## Features

**Desktop shell**

- Full-viewport gradient wallpaper (CSS only, no image files).
- Two desktop icons — **Notepad** and **Calculator** — double-click (or
  press Enter while focused) to open a window; single-click selects.
- Icons are draggable and their positions persist in `localStorage`.
- Windows have a title bar with minimize/close buttons, are draggable by
  the title bar only, and raise to the front (incrementing z-index) when
  clicked. The focused window gets a distinct accent title bar.
- New windows open with a cascade offset so they never perfectly stack.
- Window titles longer than 18 characters are ellipsized (the full title
  remains as a hover tooltip).
- Taskbar fixed at the bottom with a button per open window (including
  minimized ones): clicking restores a minimized window or raises a
  visible one. A small clock sits on the right.
- Only the focused window receives keyboard input for its app.

**Notepad**

- Multi-line text area filling the window.
- Auto-saves to `localStorage` (debounced 400 ms) and restores the last
  document on open.
- Title shows `Untitled — Notepad`, appending `•` while changes are
  unsaved (so it ellipsizes to `Untitled — Notep…` while dirty).

**Calculator**

- Four functions (`+ − × ÷`), digits `0–9`, decimal point, equals, clear.
- Expression string is evaluated on `=` with `× ÷` before `+ −`;
  divide-by-zero shows `Error` and recovers on the next key press.
- Keyboard support while the window is focused: digits, `.` `+` `-` `*`
  `/`, `Enter`/`=` (equals), `Escape`/`c` (clear), `Backspace` (delete).

## Project structure

```
index.html              # shell: desktop, window layer, taskbar; loads scripts in order
css/styles.css          # single stylesheet (dark theme, wallpaper, windows, taskbar, apps)
js/utils.js             # ellipsize / clamp / debounce / uid helpers
js/storage.js           # namespaced, JSON-safe localStorage wrapper ("mini-desktop:*")
js/taskbar.js           # taskbar buttons (one per window), active/minimized states, clock
js/window-manager.js    # central WM: open windows list, z-index, focus, drag,
                        #   minimize/restore/close, keyboard routing, app registry
js/desktop.js           # desktop icons: selection, dragging, position persistence
js/apps/notepad.js      # notepad applet (textarea + debounced auto-save)
js/apps/calculator.js   # calculator applet (expression parser/evaluator + keys)
js/main.js              # boot: registers apps, starts desktop + taskbar clock
```

Scripts are plain (non-module) files loaded in dependency order, so the app
also runs from `file://` without a server. The `WindowManager` is the single
owner of window state; apps only fill their content area and optionally
register a `keyHandler`.
