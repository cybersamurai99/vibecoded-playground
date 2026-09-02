/**
 * notepad.js — multi-line text editor with debounced auto-save to localStorage.
 * On open it loads the last saved document; on close any pending save is flushed.
 */
const NotepadApp = (() => {
  const DOC_KEY = 'notepad.doc';
  const BASE_TITLE = 'Untitled — Notepad'; // exactly 18 chars, fits un-ellipsized

  /** Build the app into a window's content area. Returns an app hook object. */
  function create(contentEl, wm, rec) {
    let saveTimer = null;

    const ta = document.createElement('textarea');
    ta.className = 'notepad-textarea';
    ta.placeholder = 'Type something…';
    ta.spellcheck = false;
    ta.value = Storage.get(DOC_KEY, ''); // restore last saved document
    contentEl.appendChild(ta);

    /** Title shows a " •" marker while there are unsaved changes. */
    const markDirty = (dirty) => {
      wm.setTitle(rec, dirty ? BASE_TITLE + ' •' : BASE_TITLE);
    };

    ta.addEventListener('input', () => {
      markDirty(true);
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        Storage.set(DOC_KEY, ta.value); // debounced auto-save (500 ms)
        markDirty(false);
      }, 500);
    });

    return {
      /** When the window gains focus, put the caret in the editor. */
      onFocus() {
        ta.focus({ preventScroll: true });
      },
      /** Flush any pending debounced save so no text is lost on close. */
      onClose() {
        clearTimeout(saveTimer);
        Storage.set(DOC_KEY, ta.value);
      },
    };
  }

  return { create, BASE_TITLE };
})();
