"use strict";

/**
 * WindowManager — the central owner of all open windows.
 *
 * Responsibilities:
 *  - the list of open windows (id -> window record)
 *  - z-index stacking (incrementing counter; focus always raises)
 *  - focus tracking + the ".focused" title-bar style
 *  - minimize / restore / close (delegating taskbar updates to Taskbar)
 *  - dragging by the title bar ONLY (content clicks never move a window)
 *  - keyboard routing: keydown events go to the focused window's app only
 *  - app registration + window creation with a cascade offset
 */
const WindowManager = (() => {
  const layer = document.getElementById("windows");

  /** Map of window id -> window record. */
  const windows = new Map();
  /** Map of appId -> app definition ({ title, glyph, width, height, mount }). */
  const apps = new Map();

  let zCounter = 100;   // starts low; taskbar sits at z-index 100000
  let focusedId = null; // id of the focused window, or null
  let openCount = 0;    // session-wide counter used for the cascade offset

  const BASE_X = 140;
  const BASE_Y = 70;
  const CASCADE_STEP = 32;

  /* ---------- app registration ---------- */

  function registerApp(appId, def) {
    apps.set(appId, def);
  }

  /* ---------- window creation ---------- */

  function openApp(appId) {
    const def = apps.get(appId);
    if (!def) {
      console.error(`WindowManager: unknown app "${appId}"`);
      return null;
    }

    const win = {
      id: Utils.uid("win"),
      appId,
      title: def.title,
      glyph: def.glyph,
      el: null,
      titleEl: null,
      contentEl: null,
      minimized: false,
      keyHandler: null, // set by the app if it wants keyboard input
      dirty: false
    };

    // --- build the window chrome ---
    const el = document.createElement("section");
    el.className = "window";
    el.dataset.appId = appId;
    el.dataset.windowId = win.id;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", def.title);

    const titleBar = document.createElement("header");
    titleBar.className = "title-bar";

    const titleText = document.createElement("span");
    titleText.className = "title-text";

    const controls = document.createElement("div");
    controls.className = "window-controls";

    const minimizeBtn = document.createElement("button");
    minimizeBtn.type = "button";
    minimizeBtn.className = "win-btn minimize";
    minimizeBtn.title = "Minimize";
    minimizeBtn.setAttribute("aria-label", "Minimize");
    minimizeBtn.textContent = "\u2013"; // –

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "win-btn close";
    closeBtn.title = "Close";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "\u2715"; // ✕

    controls.append(minimizeBtn, closeBtn);
    titleBar.append(titleText, controls);

    const contentEl = document.createElement("div");
    contentEl.className = "window-content";

    el.append(titleBar, contentEl);
    layer.appendChild(el);

    win.el = el;
    win.titleEl = titleText;
    win.contentEl = contentEl;

    // --- size + cascade position (never perfectly stacked) ---
    const width = def.width || 480;
    const height = def.height || 360;
    el.style.width = width + "px";
    el.style.height = height + "px";

    const offset = (openCount % 6) * CASCADE_STEP;
    openCount += 1;
    positionWindow(el, BASE_X + offset, BASE_Y + offset);

    // --- events ---
    // Any pointer interaction with the window focuses it (raised to front).
    el.addEventListener("pointerdown", () => focus(win.id));

    // Dragging is bound to the title bar only, and ignored on the control
    // buttons so minimize/close clicks never drag the window.
    titleBar.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      startDrag(win, titleBar, e);
    });

    minimizeBtn.addEventListener("click", () => minimize(win.id));
    closeBtn.addEventListener("click", () => close(win.id));

    // Register before setting the title so setTitle() can find the window.
    windows.set(win.id, win);
    Taskbar.addWindow(win);
    setTitle(win.id, win.title);

    // --- let the app fill its content area, then show + focus ---
    def.mount(win);
    focus(win.id);
    return win;
  }

  /** Clamp a position so the window stays on screen (above the taskbar). */
  function positionWindow(el, x, y) {
    const maxX = Math.max(0, window.innerWidth - el.offsetWidth);
    const maxY = Math.max(0, window.innerHeight - el.offsetHeight - taskbarHeight());
    el.style.left = Utils.clamp(x, 0, maxX) + "px";
    el.style.top = Utils.clamp(y, 0, maxY) + "px";
  }

  function taskbarHeight() {
    const bar = document.getElementById("taskbar");
    return bar ? bar.offsetHeight : 0;
  }

  /* ---------- focus / stacking ---------- */

  function focus(id) {
    const win = windows.get(id);
    if (!win || win.minimized) return; // minimized windows are not focusable

    focusedId = id;
    win.el.style.zIndex = String(++zCounter); // incrementing z-index on focus
    windows.forEach((w) => w.el.classList.toggle("focused", w.id === id));
    Taskbar.setActive(id);
  }

  /** Highest-z non-minimized window, or null. Used after minimize/close. */
  function topmostVisible() {
    let best = null;
    let bestZ = -1;
    windows.forEach((win) => {
      if (win.minimized) return;
      const z = parseInt(win.el.style.zIndex, 10) || 0;
      if (z > bestZ) {
        bestZ = z;
        best = win;
      }
    });
    return best;
  }

  function clearFocusIf(id) {
    if (focusedId !== id) return;
    focusedId = null;
    const next = topmostVisible();
    if (next) focus(next.id);
    else Taskbar.setActive(null);
  }

  /* ---------- minimize / restore / close ---------- */

  function minimize(id) {
    const win = windows.get(id);
    if (!win || win.minimized) return;

    win.minimized = true;
    win.el.classList.add("minimized"); // display:none — not interactable
    win.el.style.zIndex = "";
    Taskbar.setMinimized(id, true);
    clearFocusIf(id); // hand focus to the next visible window, if any
  }

  function restore(id) {
    const win = windows.get(id);
    if (!win || !win.minimized) return;

    win.minimized = false;
    win.el.classList.remove("minimized");
    Taskbar.setMinimized(id, false);
    focus(id); // raises z-index and applies the focused style
  }

  function close(id) {
    const win = windows.get(id);
    if (!win) return;

    win.el.remove();
    windows.delete(id);
    Taskbar.removeWindow(id);
    clearFocusIf(id);
  }

  /** Taskbar click: restore if minimized, otherwise raise + focus. */
  function requestFocusOrRestore(id) {
    const win = windows.get(id);
    if (!win) return;
    if (win.minimized) restore(id);
    else focus(id);
  }

  /* ---------- titles ---------- */

  /**
   * Update a window's title (ellipsized at 18 chars in the title bar and
   * on the taskbar button; the full title stays available as a tooltip).
   */
  function setTitle(id, title) {
    const win = windows.get(id);
    if (!win) return; // e.g. a debounced save firing after the window closed
    win.title = title;
    win.titleEl.textContent = Utils.ellipsize(title);
    win.titleEl.title = title;
    win.el.setAttribute("aria-label", title);
    Taskbar.updateTitle(id, title);
  }

  /* ---------- dragging (title bar only) ---------- */

  function startDrag(win, titleBar, e) {
    if (e.button !== 0) return; // primary pointer button only

    const rect = win.el.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;

    const onMove = (ev) => {
      const maxX = Math.max(0, window.innerWidth - rect.width);
      const maxY = Math.max(0, window.innerHeight - rect.height - taskbarHeight());
      win.el.style.left = Utils.clamp(ev.clientX - offsetX, 0, maxX) + "px";
      win.el.style.top = Utils.clamp(ev.clientY - offsetY, 0, maxY) + "px";
    };

    const onUp = () => {
      titleBar.removeEventListener("pointermove", onMove);
      titleBar.removeEventListener("pointerup", onUp);
      titleBar.removeEventListener("pointercancel", onUp);
    };

    titleBar.addEventListener("pointermove", onMove);
    titleBar.addEventListener("pointerup", onUp);
    titleBar.addEventListener("pointercancel", onUp);
    titleBar.setPointerCapture(e.pointerId); // keep tracking outside the bar
  }

  /* ---------- keyboard routing ---------- */

  // Only the focused window's app receives keydown handling. Apps that want
  // keys set win.keyHandler; returning true marks the key as handled so the
  // browser default (scrolling, quick-find, …) is suppressed.
  document.addEventListener("keydown", (e) => {
    if (!focusedId) return;
    const win = windows.get(focusedId);
    if (!win || win.minimized || typeof win.keyHandler !== "function") return;
    if (win.keyHandler(e) === true) e.preventDefault();
  });

  return {
    registerApp,
    openApp,
    focus,
    minimize,
    restore,
    close,
    requestFocusOrRestore,
    setTitle
  };
})();
