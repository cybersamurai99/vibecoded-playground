"use strict";

/**
 * Namespaced, JSON-safe localStorage wrapper.
 * Keys are stored as "mini-desktop:<name>" so multiple demos on the same
 * origin do not collide. All reads/writes are guarded because localStorage
 * can throw (private browsing, quota, disabled storage).
 */
const Store = {
  namespace: "mini-desktop",

  key(name) {
    return `${this.namespace}:${name}`;
  },

  /** Read + parse a value; returns `fallback` when missing or unreadable. */
  get(name, fallback = null) {
    try {
      const raw = localStorage.getItem(this.key(name));
      return raw === null ? fallback : JSON.parse(raw);
    } catch (err) {
      console.warn(`Store.get("${name}") failed:`, err);
      return fallback;
    }
  },

  /** Stringify + write a value. Returns true on success. */
  set(name, value) {
    try {
      localStorage.setItem(this.key(name), JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn(`Store.set("${name}") failed:`, err);
      return false;
    }
  }
};
