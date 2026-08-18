const Theme = (() => {
  const toggleBtn = document.getElementById("theme-toggle");

  function init() {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    const theme = saved || "light";
    applyTheme(theme);

    toggleBtn.addEventListener("click", toggle);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
    toggleBtn.textContent = theme === "dark" ? "☀️" : "🌙";
  }

  function toggle() {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
    showToast(next === "dark" ? "Dark mode enabled" : "Light mode enabled");
  }

  return { init };
})();
