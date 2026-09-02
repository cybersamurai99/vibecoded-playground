/**
 * storage.js — thin, safe wrapper around localStorage with JSON helpers.
 * All keys are namespaced under "fakeos." so they don't collide with others.
 */
const Storage = (() => {
  const NS = 'fakeos.';

  function available() {
    try {
      const probe = NS + '__probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return true;
    } catch (e) {
      return false; // e.g. storage disabled — app still works, just no persistence
    }
  }

  const ok = available();

  return {
    /** Read a JSON value; returns `fallback` if missing or corrupt. */
    get(key, fallback = null) {
      if (!ok) return fallback;
      try {
        const raw = window.localStorage.getItem(NS + key);
        if (raw === null) return fallback;
        return JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },

    /** Write a value as JSON. Silently ignores storage failures. */
    set(key, value) {
      if (!ok) return;
      try {
        window.localStorage.setItem(NS + key, JSON.stringify(value));
      } catch (e) {
        // Storage full or unavailable — nothing sensible to do here.
      }
    },
  };
})();
