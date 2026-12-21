"use strict";

/**
 * Notepad app.
 *
 *  - a multi-line textarea filling the window content area
 *  - loads the last saved document from localStorage on open
 *  - auto-saves on input (debounced 400 ms)
 *  - window title reflects dirty state: "Untitled — Notepad", with a " •"
 *    appended while there are unsaved changes (ellipsized by the WM)
 */
const NotepadApp = (() => {
  const STORE_KEY = "notepad-document";
  const BASE_TITLE = "Untitled — Notepad";
  const SAVE_DELAY_MS = 400; // <= 500 ms per spec

  function mount(win) {
    const textarea = document.createElement("textarea");
    textarea.className = "notepad-text";
    textarea.spellcheck = false;
    textarea.setAttribute("aria-label", "Notepad document");
    textarea.value = Store.get(STORE_KEY, "");
    win.contentEl.appendChild(textarea);

    const currentTitle = () => (win.dirty ? BASE_TITLE + " \u2022" : BASE_TITLE);

    // Debounced auto-save. The closure keeps working even if the window is
    // closed mid-edit; WindowManager.setTitle() guards against the window
    // being gone by then.
    const save = Utils.debounce(() => {
      Store.set(STORE_KEY, textarea.value);
      win.dirty = false;
      WindowManager.setTitle(win.id, currentTitle());
    }, SAVE_DELAY_MS);

    textarea.addEventListener("input", () => {
      win.dirty = true;
      WindowManager.setTitle(win.id, currentTitle());
      save();
    });

    // No win.keyHandler: typing goes to the focused textarea natively, and
    // the window manager's key router ignores windows without a handler.
  }

  return { mount };
})();
