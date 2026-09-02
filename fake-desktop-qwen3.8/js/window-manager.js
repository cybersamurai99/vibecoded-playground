/**
 * window-manager.js — the central window manager.
 * Owns: open windows list, z-index stacking, focus, title-bar dragging,
 * minimize/restore/close, and title updates (with 18-char ellipsis).
 */
class WindowManager {
  /** Titles longer than 18 characters are ellipsized (e.g. "Untitled — Notep…"). */
  static truncateTitle(title) {
    if (title.length <= 18) return title;
    return title.slice(0, 17) + '…';
  }

  constructor({ layer, taskbar }) {
    this.layer = layer; // #windows-layer element
    this.taskbar = taskbar; // Taskbar instance kept in sync on every change
    this.windows = new Map(); // id -> window record
    this.zCounter = 10;
    this.focusedId = null;
    this.openCount = 0;
  }

  get(id) {
    return this.windows.get(id);
  }

  /** The focused window, or null if none is focused (or it is minimized). */
  focusedWindow() {
    const rec = this.focusedId ? this.windows.get(this.focusedId) : null;
    return rec && !rec.minimized ? rec : null;
  }

  /** Snapshot for the taskbar: one entry per open window (incl. minimized). */
  list() {
    return [...this.windows.values()].map((r) => ({
      id: r.id,
      title: r.title,
      minimized: r.minimized,
      focused: this.focusedId === r.id,
    }));
  }

  /**
   * Open a window for an app. Single instance per app: if the app already has
   * a window it is restored/focused instead of duplicating. Closing and
   * reopening from the desktop icon creates a fresh instance (the `build`
   * callback runs again, so Notepad reloads its saved doc, Calculator clears).
   */
  open({ appId, title, width, height, build }) {
    for (const rec of this.windows.values()) {
      if (rec.appId === appId) return this.restore(rec);
    }

    const id = 'win-' + ++this.openCount;

    const el = document.createElement('section');
    el.className = 'window';
    el.dataset.appId = appId;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', title);

    const bar = document.createElement('div');
    bar.className = 'titlebar';

    const titleEl = document.createElement('span');
    titleEl.className = 'title';
    titleEl.textContent = WindowManager.truncateTitle(title);

    const buttons = document.createElement('div');
    buttons.className = 'tb-buttons';

    const minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.className = 'tb-btn minimize';
    minBtn.textContent = '\u2013'; // –
    minBtn.title = 'Minimize';
    minBtn.setAttribute('aria-label', 'Minimize window');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'tb-btn close';
    closeBtn.textContent = '\u00d7'; // ×
    closeBtn.title = 'Close';
    closeBtn.setAttribute('aria-label', 'Close window');

    buttons.append(minBtn, closeBtn);
    bar.append(titleEl, buttons);

    const contentEl = document.createElement('div');
    contentEl.className = 'window-content';
    el.append(bar, contentEl);

    // Cascade new windows slightly so they don't perfectly stack.
    const n = this.windows.size;
    const layerRect = this.layer.getBoundingClientRect();
    let x = 96 + n * 36;
    let y = 56 + n * 32;
    x = Math.min(x, Math.max(8, layerRect.width - width - 8));
    y = Math.min(y, Math.max(8, layerRect.height - height - 8));
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.width = width + 'px';
    if (height) el.style.height = height + 'px';

    const rec = {
      id, appId, title,
      el, bar, titleEl, contentEl,
      minimized: false,
      app: null,
    };

    minBtn.addEventListener('click', () => this.minimize(rec));
    closeBtn.addEventListener('click', () => this.close(rec));
    // Clicking anywhere in the window (title bar or content) focuses it.
    el.addEventListener('pointerdown', () => this.focus(rec));
    this.attachDrag(bar, rec);

    this.layer.appendChild(el);
    this.windows.set(id, rec);
    rec.app = build(contentEl, rec) || null;
    this.focus(rec);
    return rec;
  }

  /** Bring a window to the front and mark it focused. No-op if minimized. */
  focus(rec) {
    if (!rec || rec.minimized) return; // minimized windows are not focusable
    this.focusedId = rec.id;
    rec.el.style.zIndex = String(++this.zCounter);
    for (const r of this.windows.values()) {
      r.el.classList.toggle('focused', r === rec);
    }
    if (rec.app && typeof rec.app.onFocus === 'function') rec.app.onFocus();
    this.taskbar.sync(this.list());
  }

  /** Hide a window; it stays in the taskbar and can be restored from there. */
  minimize(rec) {
    rec.minimized = true;
    rec.el.classList.add('minimized'); // display:none — not interactable
    if (this.focusedId === rec.id) this.focusedId = null;
    this.taskbar.sync(this.list());
  }

  /** Restore a minimized window (or just focus it if already visible). */
  restore(rec) {
    if (!rec) return;
    if (rec.minimized) {
      rec.minimized = false;
      rec.el.classList.remove('minimized');
    }
    this.focus(rec);
  }

  /** Remove a window entirely, including its taskbar entry. */
  close(rec) {
    if (!this.windows.has(rec.id)) return;
    if (rec.app && typeof rec.app.onClose === 'function') rec.app.onClose();
    rec.el.remove();
    this.windows.delete(rec.id);
    if (this.focusedId === rec.id) this.focusedId = null;
    this.taskbar.sync(this.list());
  }

  /** Update a window's title (title bar + taskbar), ellipsized at 18 chars. */
  setTitle(rec, title) {
    rec.title = title;
    rec.titleEl.textContent = WindowManager.truncateTitle(title);
    this.taskbar.sync(this.list());
  }

  /** Dragging is attached to the title bar only — content never drags. */
  attachDrag(bar, rec) {
    // Suppress mousedown defaults on the title bar: no text selection and no
    // focus stealing (a plain click would otherwise blur e.g. Notepad's textarea
    // right after our pointerdown handler re-focused it).
    bar.addEventListener('mousedown', (e) => e.preventDefault());

    bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('.tb-btn')) return; // buttons act on their own
      this.focus(rec);

      const el = rec.el;
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = parseFloat(el.style.left) || 0;
      const origY = parseFloat(el.style.top) || 0;
      let dragging = false;

      bar.setPointerCapture(e.pointerId);

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!dragging && Math.abs(dx) < 3 && Math.abs(dy) < 3) return; // click, not drag
        dragging = true;
        el.classList.add('dragging');

        const layerRect = this.layer.getBoundingClientRect();
        let x = origX + dx;
        let y = origY + dy;
        // Keep a usable sliver of the window (and its title bar) on screen.
        x = Math.min(Math.max(x, -(el.offsetWidth - 90)), layerRect.width - 90);
        y = Math.min(Math.max(y, 0), Math.max(0, layerRect.height - 40));
        el.style.left = x + 'px';
        el.style.top = y + 'px';
      };

      const onUp = (ev) => {
        if (bar.hasPointerCapture(e.pointerId)) bar.releasePointerCapture(e.pointerId);
        bar.removeEventListener('pointermove', onMove);
        bar.removeEventListener('pointerup', onUp);
        bar.removeEventListener('pointercancel', onUp);
        el.classList.remove('dragging');
      };

      bar.addEventListener('pointermove', onMove);
      bar.addEventListener('pointerup', onUp);
      bar.addEventListener('pointercancel', onUp);
    });
  }
}
