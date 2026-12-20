(function () {
  var STORAGE_KEY = "color-scheme";
  var meta = document.querySelector('meta[name="color-scheme"]');
  var toggleBtn = document.getElementById("theme-toggle");
  var toggleText = document.getElementById("theme-toggle-text");
  var yearEl = document.getElementById("current-year");
  var darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  function getSystemScheme() {
    return darkQuery.matches ? "dark" : "light";
  }

  function getStoredScheme() {
    try {
      var val = localStorage.getItem(STORAGE_KEY);
      return val === "light" || val === "dark" ? val : null;
    } catch (e) {
      return null;
    }
  }

  function getRenderedScheme() {
    return getStoredScheme() || getSystemScheme();
  }

  function syncUI() {
    var rendered = getRenderedScheme();
    var isDark = rendered === "dark";
    if (meta) {
      meta.content = getStoredScheme() || "light dark";
    }
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", String(isDark));
    }
    if (toggleText) {
      toggleText.textContent = isDark ? "切换到浅色主题" : "切换到深色主题";
    }
  }

  if (toggleBtn) {
    toggleBtn.addEventListener("click", function () {
      var current = getRenderedScheme();
      var target = current === "dark" ? "light" : "dark";
      var system = getSystemScheme();

      try {
        if (target === system) {
          localStorage.removeItem(STORAGE_KEY);
        } else {
          localStorage.setItem(STORAGE_KEY, target);
        }
      } catch (e) {
        if (meta) {
          meta.content = target;
        }
      }

      syncUI();
    });
  }

  darkQuery.addEventListener("change", syncUI);
  window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY) {
      syncUI();
    }
  });

  syncUI();
})();
