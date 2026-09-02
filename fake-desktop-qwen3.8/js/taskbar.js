/**
 * taskbar.js — bottom bar with one button per open window (including
 * minimized ones) plus a small clock. Clicking a button restores the window
 * if it is minimized, otherwise brings it to the front.
 */
class Taskbar {
  constructor({ container, clockEl, onActivate }) {
    this.container = container; // #taskbar-buttons element
    this.clockEl = clockEl;     // #clock element
    this.onActivate = onActivate; // (windowId) => void
    this.buttons = new Map();   // window id -> button element
  }

  /** Reconcile taskbar buttons with the current list of open windows. */
  sync(windows) {
    const seen = new Set();

    for (const w of windows) {
      seen.add(w.id);
      let btn = this.buttons.get(w.id);
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'task-btn';
        btn.addEventListener('click', () => this.onActivate(w.id));
        this.container.appendChild(btn);
        this.buttons.set(w.id, btn);
      }

      const label = WindowManager.truncateTitle(w.title);
      if (btn.textContent !== label) {
        btn.textContent = label;
        btn.title = w.title; // full title on hover
      }
      btn.classList.toggle('active', w.focused && !w.minimized);
      btn.classList.toggle('minimized', w.minimized);
    }

    for (const [id, btn] of [...this.buttons]) {
      if (!seen.has(id)) {
        btn.remove();
        this.buttons.delete(id);
      }
    }
  }

  /** Optional clock display in the right end of the taskbar. */
  startClock() {
    const tick = () => {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      this.clockEl.textContent = `${hh}:${mm}`;
    };
    tick();
    setInterval(tick, 1000);
  }
}
