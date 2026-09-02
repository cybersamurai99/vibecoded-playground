/**
 * main.js — wires the shell together: taskbar, window manager, desktop icons,
 * app registry, and global keyboard routing (only the focused window's app
 * receives keys).
 */
(() => {
  const iconsLayer = document.getElementById('icons-layer');
  const windowsLayer = document.getElementById('windows-layer');
  const desktop = document.getElementById('desktop');

  // Taskbar first: its activate callback needs the window manager, which is
  // created right after (the closure resolves `wm` at click time).
  let wm;
  const taskbar = new Taskbar({
    container: document.getElementById('taskbar-buttons'),
    clockEl: document.getElementById('clock'),
    onActivate: (id) => {
      const rec = wm.get(id);
      if (!rec) return;
      // Restores minimized windows; otherwise just brings them to the front.
      wm.restore(rec);
    },
  });

  wm = new WindowManager({ layer: windowsLayer, taskbar });

  /** App registry: how each app's window is built and sized. */
  const APPS = {
    notepad: {
      title: NotepadApp.BASE_TITLE,
      width: 540,
      height: 400,
      build(contentEl, rec) {
        return NotepadApp.create(contentEl, wm, rec);
      },
    },
    calculator: {
      title: 'Calculator',
      width: 280,
      height: 360,
      build(contentEl) {
        return CalculatorApp.create(contentEl); // fresh/cleared every open
      },
    },
  };

  function openApp(appId) {
    const app = APPS[appId];
    if (!app) return;
    wm.open({ appId, title: app.title, width: app.width, height: app.height, build: app.build });
  }

  const desktopIcons = DesktopIcons.create({ layer: iconsLayer, onOpen: openApp });

  // Global keyboard routing: only the focused (non-minimized) window's app
  // gets key events. Notepad needs no hook — its textarea handles keys natively.
  document.addEventListener('keydown', (e) => {
    const rec = wm.focusedWindow();
    if (!rec || !rec.app || typeof rec.app.onKey !== 'function') return;
    if (rec.app.onKey(e)) e.preventDefault();
  });

  // Clicking the empty desktop just clears icon selection — window state is untouched.
  desktop.addEventListener('pointerdown', (e) => {
    if (e.target === desktop) desktopIcons.clearSelection();
  });

  taskbar.startClock();
})();
