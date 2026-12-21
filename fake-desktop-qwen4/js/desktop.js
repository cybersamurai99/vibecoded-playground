"use strict";

/**
 * Desktop icons: "Notepad" and "Calculator".
 *
 *  - double-click (or Enter while focused) opens the app window
 *  - single click selects/highlights the icon
 *  - icons are draggable; positions persist in localStorage
 */
const Desktop = (() => {
  const desktopEl = document.getElementById("desktop");
  const STORE_KEY = "icon-positions";

  const ICONS = [
    { appId: "notepad", label: "Notepad", glyph: "\u{1F4DD}", x: 36, y: 36 },
    { appId: "calculator", label: "Calculator", glyph: "\u{1F9EE}", x: 36, y: 150 }
  ];

  /** Per-icon runtime state: suppress dblclick right after a real drag. */
  const dragState = new Map();

  function init() {
    const saved = Store.get(STORE_KEY, {});

    ICONS.forEach((icon) => {
      const pos = saved[icon.appId] || { x: icon.x, y: icon.y };
      const el = buildIcon(icon, pos);
      desktopEl.appendChild(el);
      attachIconBehavior(el, icon.appId);
    });

    // Clicking empty desktop clears the icon selection (window state is
    // untouched — the window manager lives elsewhere).
    desktopEl.addEventListener("pointerdown", (e) => {
      if (e.target === desktopEl) selectIcon(null);
    });
  }

  function buildIcon(icon, pos) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "desktop-icon";
    el.dataset.appId = icon.appId;
    el.style.left = pos.x + "px";
    el.style.top = pos.y + "px";
    el.setAttribute("aria-label", `${icon.label} — double-click to open`);

    const glyph = document.createElement("span");
    glyph.className = "icon-glyph";
    glyph.textContent = icon.glyph;

    const label = document.createElement("span");
    label.className = "icon-label";
    label.textContent = icon.label;

    el.append(glyph, label);
    return el;
  }

  function selectIcon(el) {
    desktopEl.querySelectorAll(".desktop-icon").forEach((icon) => {
      icon.classList.toggle("selected", icon === el);
    });
  }

  function attachIconBehavior(el, appId) {
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;

    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      dragging = true;
      moved = false;
      dragState.get(el).suppressDblClick = false; // fresh interaction
      startX = e.clientX;
      startY = e.clientY;
      origX = parseInt(el.style.left, 10) || 0;
      origY = parseInt(el.style.top, 10) || 0;
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return; // click threshold
      moved = true;

      const maxX = Math.max(0, desktopEl.clientWidth - el.offsetWidth);
      const maxY = Math.max(0, desktopEl.clientHeight - el.offsetHeight);
      el.style.left = Utils.clamp(origX + dx, 0, maxX) + "px";
      el.style.top = Utils.clamp(origY + dy, 0, maxY) + "px";
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        // A drag can still produce a click event (pointer capture keeps the
        // pointer "on" the icon), so suppress the next dblclick.
        dragState.get(el).suppressDblClick = true;
        savePositions();
      }
    };

    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);

    // Single click selects/highlights the icon (also fires after a drag,
    // which is harmless — the dragged icon simply ends up selected).
    el.addEventListener("click", () => selectIcon(el));

    el.addEventListener("dblclick", () => {
      if (dragState.get(el).suppressDblClick) {
        dragState.get(el).suppressDblClick = false;
        return;
      }
      WindowManager.openApp(appId);
    });

    // Keyboard accessibility: Enter opens the focused icon.
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        WindowManager.openApp(appId);
      }
    });

    dragState.set(el, { suppressDblClick: false });
  }

  function savePositions() {
    const positions = {};
    desktopEl.querySelectorAll(".desktop-icon").forEach((el) => {
      positions[el.dataset.appId] = {
        x: parseInt(el.style.left, 10) || 0,
        y: parseInt(el.style.top, 10) || 0
      };
    });
    Store.set(STORE_KEY, positions);
  }

  return { init };
})();
