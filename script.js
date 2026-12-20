(function () {
  var STORAGE_KEY = "color-scheme";
  var WEATHER_KEY = "weather-effect";
  var meta = document.querySelector('meta[name="color-scheme"]');
  var toggleBtn = document.getElementById("theme-toggle");
  var toggleText = document.getElementById("theme-toggle-text");
  var yearEl = document.getElementById("current-year");
  var darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  var reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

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

  function syncThemeUI() {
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

      syncThemeUI();
    });
  }

  darkQuery.addEventListener("change", syncThemeUI);
  window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY) {
      syncThemeUI();
    }
    if (event.key === WEATHER_KEY) {
      setWeatherMode(getInitialWeather(), false);
    }
  });

  syncThemeUI();

  // --- Mouse Interactive Lighting ---
  var rootStyle = document.documentElement.style;
  var cards = document.querySelectorAll(".card");
  var mouseNormX = 0; // -1 .. 1 for subtle weather wind
  var cursorRaf = 0;
  var pendingCursorX = 0;
  var pendingCursorY = 0;

  function applyCursorPosition() {
    cursorRaf = 0;
    rootStyle.setProperty("--cursor-x", pendingCursorX + "px");
    rootStyle.setProperty("--cursor-y", pendingCursorY + "px");
  }

  document.addEventListener("pointermove", function (event) {
    if (event.pointerType === "touch" || reducedMotionQuery.matches) {
      return;
    }
    document.body.classList.add("has-pointer");
    pendingCursorX = event.clientX;
    pendingCursorY = event.clientY;
    var vw = window.innerWidth || 1;
    mouseNormX = (event.clientX / vw - 0.5) * 2;
    if (!cursorRaf) {
      cursorRaf = window.requestAnimationFrame(applyCursorPosition);
    }
  });

  document.addEventListener("pointerleave", function () {
    document.body.classList.remove("has-pointer");
    mouseNormX = 0;
  });

  cards.forEach(function (card) {
    card.addEventListener("pointermove", function (event) {
      if (event.pointerType === "touch" || reducedMotionQuery.matches) {
        return;
      }
      var rect = card.getBoundingClientRect();
      card.style.setProperty("--mouse-x", event.clientX - rect.left + "px");
      card.style.setProperty("--mouse-y", event.clientY - rect.top + "px");
    });
  });

  // --- Weather Canvas Engine (Rain / Snow / Off) ---
  var canvas = document.getElementById("weather-canvas");
  var ctx = canvas ? canvas.getContext("2d") : null;
  var weatherBtns = document.querySelectorAll(".weather-btn[data-weather]");
  var weatherMode = "off";
  var weatherRaf = 0;
  var viewWidth = 0;
  var viewHeight = 0;
  var particles = [];
  var ripples = [];
  var lastTime = 0;

  function getStoredWeather() {
    try {
      var val = localStorage.getItem(WEATHER_KEY);
      return val === "rain" || val === "snow" || val === "off" ? val : null;
    } catch (e) {
      return null;
    }
  }

  function getInitialWeather() {
    var stored = getStoredWeather();
    if (stored) {
      return stored;
    }
    return reducedMotionQuery.matches ? "off" : "rain";
  }

  function syncWeatherButtons() {
    weatherBtns.forEach(function (btn) {
      var isActive = btn.getAttribute("data-weather") === weatherMode;
      btn.setAttribute("aria-pressed", String(isActive));
    });
  }

  function resizeCanvas() {
    if (!canvas || !ctx) {
      return;
    }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewWidth = window.innerWidth;
    viewHeight = window.innerHeight;
    canvas.width = Math.floor(viewWidth * dpr);
    canvas.height = Math.floor(viewHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createParticles() {
    particles = [];
    ripples = [];
    if (!viewWidth || !viewHeight) {
      return;
    }

    if (weatherMode === "rain") {
      var rainCount = Math.min(130, Math.max(55, Math.floor(viewWidth / 12)));
      for (var i = 0; i < rainCount; i++) {
        var depth = 0.4 + Math.random() * 0.6;
        particles.push({
          x: Math.random() * (viewWidth + 160) - 80,
          y: Math.random() * viewHeight,
          len: 14 + depth * 18,
          speed: 520 + depth * 440,
          alpha: 0.16 + depth * 0.28,
          width: 0.8 + depth * 0.7,
          depth: depth
        });
      }
    } else if (weatherMode === "snow") {
      var snowCount = Math.min(110, Math.max(45, Math.floor(viewWidth / 14)));
      for (var j = 0; j < snowCount; j++) {
        var sDepth = 0.35 + Math.random() * 0.65;
        particles.push({
          x: Math.random() * viewWidth,
          y: Math.random() * viewHeight,
          radius: 1.8 + sDepth * 3.2,
          speedY: 32 + sDepth * 58,
          phase: Math.random() * Math.PI * 2,
          swayAmp: 12 + sDepth * 22,
          swayFreq: 0.7 + Math.random() * 0.9,
          alpha: 0.32 + sDepth * 0.5,
          depth: sDepth
        });
      }
    }
  }

  function stopWeatherLoop() {
    if (weatherRaf) {
      window.cancelAnimationFrame(weatherRaf);
      weatherRaf = 0;
    }
    if (ctx) {
      ctx.clearRect(0, 0, viewWidth, viewHeight);
    }
  }

  function stepWeather(now) {
    if (!ctx || weatherMode === "off" || document.hidden) {
      weatherRaf = 0;
      return;
    }

    var dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;
    ctx.clearRect(0, 0, viewWidth, viewHeight);

    var isDark = getRenderedScheme() === "dark";
    var wind = mouseNormX * 70;

    if (weatherMode === "rain") {
      ctx.lineCap = "round";
      var baseVx = -65 + wind;

      for (var i = 0; i < particles.length; i++) {
        var drop = particles[i];
        var vx = baseVx * drop.depth;
        var vy = drop.speed;
        drop.x += vx * dt;
        drop.y += vy * dt;

        var dx = (vx / vy) * drop.len;
        ctx.strokeStyle = isDark
          ? "rgba(147, 197, 253, " + drop.alpha + ")"
          : "rgba(37, 99, 235, " + (drop.alpha * 0.78) + ")";
        ctx.lineWidth = drop.width;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - dx, drop.y - drop.len);
        ctx.stroke();

        if (drop.y - drop.len > viewHeight) {
          if (Math.random() < 0.22 && ripples.length < 24) {
            ripples.push({
              x: drop.x,
              y: viewHeight - 4 - Math.random() * 14,
              r: 2,
              maxR: 10 + drop.depth * 10,
              alpha: drop.alpha * 0.85
            });
          }
          drop.y = -drop.len - Math.random() * 40;
          drop.x = Math.random() * (viewWidth + 160) - 80;
        }
      }

      for (var r = ripples.length - 1; r >= 0; r--) {
        var rip = ripples[r];
        rip.r += 34 * dt;
        rip.alpha -= 1.15 * dt;
        if (rip.alpha <= 0 || rip.r >= rip.maxR) {
          ripples.splice(r, 1);
          continue;
        }
        ctx.strokeStyle = isDark
          ? "rgba(186, 230, 253, " + rip.alpha + ")"
          : "rgba(37, 99, 235, " + (rip.alpha * 0.7) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(rip.x, rip.y, rip.r, rip.r * 0.35, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (weatherMode === "snow") {
      var timeSec = now / 1000;
      for (var j = 0; j < particles.length; j++) {
        var flake = particles[j];
        flake.y += flake.speedY * dt;
        flake.x += (Math.sin(timeSec * flake.swayFreq + flake.phase) * flake.swayAmp + wind * 0.55 * flake.depth) * dt;

        if (flake.y - flake.radius > viewHeight) {
          flake.y = -flake.radius - Math.random() * 20;
          flake.x = Math.random() * viewWidth;
        }
        if (flake.x > viewWidth + 16) {
          flake.x = -16;
        } else if (flake.x < -16) {
          flake.x = viewWidth + 16;
        }

        var grad = ctx.createRadialGradient(
          flake.x,
          flake.y,
          0,
          flake.x,
          flake.y,
          flake.radius * 2.1
        );
        if (isDark) {
          grad.addColorStop(0, "rgba(255, 255, 255, " + flake.alpha + ")");
          grad.addColorStop(0.5, "rgba(219, 234, 254, " + (flake.alpha * 0.45) + ")");
          grad.addColorStop(1, "rgba(219, 234, 254, 0)");
        } else {
          grad.addColorStop(0, "rgba(255, 255, 255, " + Math.min(0.95, flake.alpha + 0.15) + ")");
          grad.addColorStop(0.55, "rgba(147, 197, 253, " + (flake.alpha * 0.55) + ")");
          grad.addColorStop(1, "rgba(147, 197, 253, 0)");
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.radius * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    weatherRaf = window.requestAnimationFrame(stepWeather);
  }

  function startWeatherLoop() {
    if (!ctx || weatherMode === "off" || document.hidden || weatherRaf) {
      return;
    }
    lastTime = 0;
    weatherRaf = window.requestAnimationFrame(stepWeather);
  }

  function setWeatherMode(mode, persist) {
    weatherMode = mode === "rain" || mode === "snow" ? mode : "off";
    syncWeatherButtons();

    if (persist) {
      try {
        localStorage.setItem(WEATHER_KEY, weatherMode);
      } catch (e) {}
    }

    stopWeatherLoop();
    if (weatherMode !== "off") {
      resizeCanvas();
      createParticles();
      startWeatherLoop();
    }
  }

  weatherBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = btn.getAttribute("data-weather");
      setWeatherMode(target, true);
    });
  });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      resizeCanvas();
      if (weatherMode !== "off") {
        createParticles();
      }
    }, 120);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (weatherRaf) {
        window.cancelAnimationFrame(weatherRaf);
        weatherRaf = 0;
      }
    } else if (weatherMode !== "off") {
      startWeatherLoop();
    }
  });

  if (canvas && ctx) {
    resizeCanvas();
    setWeatherMode(getInitialWeather(), false);
  }
})();
