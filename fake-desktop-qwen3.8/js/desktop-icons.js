/**
 * desktop-icons.js — the two desktop icons (Notepad, Calculator).
 * Single click selects/highlights, double click opens the app, and dragging
 * repositions the icon with its position persisted to localStorage.
 */
const DesktopIcons = (() => {
  const POS_KEY = 'icons.positions';

  const APPS = [
    { id: 'notepad', label: 'Notepad', glyph: '\u{1F4DD}', def: { x: 24, y: 24 } },
    { id: 'calculator', label: 'Calculator', glyph: '\u{1F9EE}', def: { x: 24, y: 136 } },
  ];

  function create({ layer, onOpen }) {
    const stored = Storage.get(POS_KEY, {}) || {};
    const positions = {}; // appId -> {x, y} (single source of truth for saving)
    let selected = null;

    // Resolve + clamp each icon's position before building the DOM.
    const rect = layer.getBoundingClientRect();
    for (const app of APPS) {
      const s = stored[app.id] || {};
      const pos = {
        x: Number.isFinite(s.x) ? Math.max(0, s.x) : app.def.x,
        y: Number.isFinite(s.y) ? Math.max(0, s.y) : app.def.y,
      };
      pos.x = Math.min(pos.x, Math.max(0, rect.width - 84));
      pos.y = Math.min(pos.y, Math.max(0, rect.height - 96));
      positions[app.id] = pos;
    }

    for (const app of APPS) {
      const icon = document.createElement('div');
      icon.className = 'desktop-icon';
      icon.dataset.appId = app.id;
      icon.title = `Open ${app.label}`;
      icon.style.left = positions[app.id].x + 'px';
      icon.style.top = positions[app.id].y + 'px';

      const glyph = document.createElement('span');
      glyph.className = 'icon-glyph';
      glyph.textContent = app.glyph;

      const label = document.createElement('span');
      label.className = 'icon-label';
      label.textContent = app.label;

      icon.append(glyph, label);

      // Single click: select/highlight. Double click: open the app.
      icon.addEventListener('click', () => select(icon));
      icon.addEventListener('dblclick', (e) => {
        e.preventDefault();
        onOpen(app.id);
      });

      attachDrag(icon, positions[app.id], save);
      layer.appendChild(icon);
    }

    function select(icon) {
      if (selected === icon) return;
      if (selected) selected.classList.remove('selected');
      selected = icon;
      icon.classList.add('selected');
    }

    function save() {
      Storage.set(POS_KEY, positions); // persist after a drag ends
    }

    /** Pointer-based drag with a small movement threshold so clicks still work. */
    function attachDrag(icon, pos, onChange) {
      icon.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const startX = e.clientX;
        const startY = e.clientY;
        const origX = pos.x;
        const origY = pos.y;
        let dragging = false;

        icon.setPointerCapture(e.pointerId);

        const onMove = (ev) => {
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;
          if (!dragging && Math.hypot(dx, dy) < 4) return; // not a drag yet
          dragging = true;
          icon.classList.add('dragging');

          const layerRect = icon.parentElement.getBoundingClientRect();
          pos.x = Math.min(Math.max(origX + dx, -16), layerRect.width - 68);
          pos.y = Math.min(Math.max(origY + dy, 0), layerRect.height - 92);
          icon.style.left = pos.x + 'px';
          icon.style.top = pos.y + 'px';
        };

        const onUp = (ev) => {
          if (icon.hasPointerCapture(e.pointerId)) icon.releasePointerCapture(ev.pointerId);
          icon.removeEventListener('pointermove', onMove);
          icon.removeEventListener('pointerup', onUp);
          icon.removeEventListener('pointercancel', onUp);
          icon.classList.remove('dragging');
          if (dragging) onChange(); // persist the new position
        };

        icon.addEventListener('pointermove', onMove);
        icon.addEventListener('pointerup', onUp);
        icon.addEventListener('pointercancel', onUp);
      });
    }

    return {
      /** Called when the empty desktop is clicked. */
      clearSelection() {
        if (selected) selected.classList.remove('selected');
        selected = null;
      },
    };
  }

  return { create };
})();
