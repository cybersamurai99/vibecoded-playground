"use strict";

/**
 * Taskbar: one button per open window (including minimized ones).
 *
 * Clicking a button asks the WindowManager to restore the window if it is
 * minimized, otherwise to bring it to the front. The taskbar never touches
 * window DOM directly — it only delegates to WindowManager.
 */
const Taskbar = (() => {
  const buttonsEl = document.getElementById("taskbar-buttons");
  const clockEl = document.getElementById("taskbar-clock");

  /** Map of window id -> button element. */
  const buttons = new Map();

  function addWindow(win) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "taskbar-btn";
    btn.dataset.windowId = win.id;

    const glyph = document.createElement("span");
    glyph.className = "tb-glyph";
    glyph.textContent = win.glyph || "\u{1FA9F}"; // window emoji fallback

    const label = document.createElement("span");
    label.className = "tb-label";

    btn.append(glyph, label);
    btn.addEventListener("click", () => WindowManager.requestFocusOrRestore(win.id));

    buttonsEl.appendChild(btn);
    buttons.set(win.id, btn);
    updateTitle(win.id, win.title);
  }

  function removeWindow(id) {
    const btn = buttons.get(id);
    if (btn) btn.remove();
    buttons.delete(id);
  }

  /** Refresh the button label (ellipsized) and tooltip for a window. */
  function updateTitle(id, title) {
    const btn = buttons.get(id);
    if (!btn) return;
    const label = btn.querySelector(".tb-label");
    label.textContent = Utils.ellipsize(title);
    btn.title = title; // full title on hover
  }

  /** Dim the button of a minimized window; un-dim on restore. */
  function setMinimized(id, minimized) {
    const btn = buttons.get(id);
    if (btn) btn.classList.toggle("minimized", minimized);
  }

  /** Highlight the button of the focused window (none when null). */
  function setActive(id) {
    buttons.forEach((btn, btnId) => {
      btn.classList.toggle("active", btnId === id);
    });
  }

  function startClock() {
    const tick = () => {
      const now = new Date();
      clockEl.textContent = now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
      });
    };
    tick();
    setInterval(tick, 15000);
  }

  return { addWindow, removeWindow, updateTitle, setMinimized, setActive, startClock };
})();
