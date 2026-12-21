"use strict";

/**
 * Small shared helpers. Loaded as a plain script (no modules) so the app
 * also works when index.html is opened directly over file://.
 */
const Utils = {
  /**
   * Truncate `text` to at most `max` characters, appending an ellipsis
   * when truncation happened. Used for window titles and taskbar labels.
   */
  ellipsize(text, max = 18) {
    return text.length > max ? text.slice(0, max) + "\u2026" : text;
  },

  clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  },

  /**
   * Debounce: returns a function that delays invoking `fn` until `wait`
   * milliseconds have elapsed since the last call.
   */
  debounce(fn, wait) {
    let timer = null;
    return function debounced(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), wait);
    };
  },

  /** Short unique id, e.g. "win-lx3f9-4t2zb". */
  uid(prefix = "id") {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }
};
