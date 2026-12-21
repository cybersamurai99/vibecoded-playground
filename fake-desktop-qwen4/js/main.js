"use strict";

/**
 * Entry point: registers the two apps with the window manager, then boots
 * the desktop icons and the taskbar clock.
 */
(function boot() {
  WindowManager.registerApp("notepad", {
    title: "Untitled — Notepad",
    glyph: "\u{1F4DD}",
    width: 520,
    height: 380,
    mount: NotepadApp.mount
  });

  WindowManager.registerApp("calculator", {
    title: "Calculator",
    glyph: "\u{1F9EE}",
    width: 300,
    height: 430,
    mount: CalculatorApp.mount
  });

  Desktop.init();
  Taskbar.startClock();
})();
