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

  // --- Interactive Code Snake (GitHub Contribution Grid Style) ---
  var snakeCanvas = document.getElementById("snake-canvas");
  var sCtx = snakeCanvas ? snakeCanvas.getContext("2d") : null;
  var snakeStatusEl = document.getElementById("snake-status");
  var snakeScoreEl = document.getElementById("snake-score");
  var snakeBestEl = document.getElementById("snake-best");
  var snakePlayBtn = document.getElementById("snake-play-btn");
  var snakeDemoBtn = document.getElementById("snake-demo-btn");
  var snakeResetBtn = document.getElementById("snake-reset-btn");
  var snakeOverlay = document.getElementById("snake-overlay");
  var snakeOverlayTitle = document.getElementById("snake-overlay-title");
  var snakeOverlaySub = document.getElementById("snake-overlay-sub");
  var snakeOverlayBtn = document.getElementById("snake-overlay-btn");
  var padBtns = document.querySelectorAll(".pad-btn[data-dir]");

  if (snakeCanvas && sCtx) {
    var BEST_KEY = "snake-best-score";
    var COLS = 26;
    var ROWS = 14;
    var CODE_TOKENS = ["commit", "push", "feat()", "fix()", "merge", "PR", "build", "v2.0"];
    var snakeMode = "demo"; // "demo" | "playing" | "paused" | "gameover"
    var snake = [];
    var dir = { x: 1, y: 0 };
    var nextDir = { x: 1, y: 0 };
    var food = { x: 18, y: 7 };
    var commitGrid = [];
    var popups = [];
    var bursts = [];
    var score = 0;
    var bestScore = 0;
    var snakeTimer = 0;
    var snakeAnimRaf = 0;
    var boardW = 0;
    var boardH = 0;

    try {
      bestScore = parseInt(localStorage.getItem(BEST_KEY) || "0", 10) || 0;
    } catch (e) {
      bestScore = 0;
    }
    if (snakeBestEl) {
      snakeBestEl.textContent = String(bestScore);
    }

    function seedCommitGrid() {
      commitGrid = [];
      for (var y = 0; y < ROWS; y++) {
        var row = [];
        for (var x = 0; x < COLS; x++) {
          var r = Math.random();
          row.push(r < 0.62 ? 0 : r < 0.8 ? 1 : r < 0.92 ? 2 : 3);
        }
        commitGrid.push(row);
      }
    }

    function isOccupied(x, y) {
      for (var i = 0; i < snake.length; i++) {
        if (snake[i].x === x && snake[i].y === y) {
          return true;
        }
      }
      return false;
    }

    function spawnFood() {
      var free = [];
      for (var y = 0; y < ROWS; y++) {
        for (var x = 0; x < COLS; x++) {
          if (!isOccupied(x, y)) {
            free.push({ x: x, y: y });
          }
        }
      }
      if (free.length === 0) {
        return false;
      }
      var picked = free[Math.floor(Math.random() * free.length)];
      food = picked;
      return true;
    }

    function resetSnakeState(mode) {
      snakeMode = mode;
      snake = [
        { x: 6, y: 7 },
        { x: 5, y: 7 },
        { x: 4, y: 7 },
        { x: 3, y: 7 }
      ];
      dir = { x: 1, y: 0 };
      nextDir = { x: 1, y: 0 };
      score = 0;
      popups = [];
      bursts = [];
      seedCommitGrid();
      spawnFood();
      syncSnakeUI();
      drawSnake();
    }

    function syncSnakeUI() {
      if (snakeScoreEl) {
        snakeScoreEl.textContent = String(score);
      }
      if (snakeBestEl) {
        snakeBestEl.textContent = String(bestScore);
      }
      if (snakeStatusEl) {
        if (snakeMode === "demo") {
          snakeStatusEl.textContent = "自动演示中";
        } else if (snakeMode === "playing") {
          snakeStatusEl.textContent = "游戏中";
        } else if (snakeMode === "paused") {
          snakeStatusEl.textContent = "已暂停";
        } else {
          snakeStatusEl.textContent = "游戏结束";
        }
      }
      if (snakePlayBtn) {
        snakePlayBtn.textContent = snakeMode === "playing" ? "暂停" : snakeMode === "paused" ? "继续" : "开始游戏";
      }
      if (snakeOverlay) {
        if (snakeMode === "paused") {
          snakeOverlay.hidden = false;
          if (snakeOverlayTitle) snakeOverlayTitle.textContent = "已暂停";
          if (snakeOverlaySub) snakeOverlaySub.textContent = "按空格或点击按钮继续";
          if (snakeOverlayBtn) snakeOverlayBtn.textContent = "继续游戏";
        } else if (snakeMode === "gameover") {
          snakeOverlay.hidden = false;
          if (snakeOverlayTitle) snakeOverlayTitle.textContent = "构建中断 · Commits: " + score;
          if (snakeOverlaySub) snakeOverlaySub.textContent = "再来一局刷新最高记录";
          if (snakeOverlayBtn) snakeOverlayBtn.textContent = "重新开始";
        } else {
          snakeOverlay.hidden = true;
        }
      }
    }

    function resizeSnakeCanvas() {
      var rect = snakeCanvas.getBoundingClientRect();
      if (!rect.width) {
        return;
      }
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      boardW = Math.round(rect.width);
      boardH = Math.round((rect.width * ROWS) / COLS);
      snakeCanvas.width = Math.floor(boardW * dpr);
      snakeCanvas.height = Math.floor(boardH * dpr);
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawSnake();
    }

    function chooseDemoDirection() {
      var head = snake[0];
      var candidates = [
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 0, y: 1 },
        { x: 0, y: -1 }
      ];
      var valid = [];

      for (var i = 0; i < candidates.length; i++) {
        var c = candidates[i];
        if (c.x === -dir.x && c.y === -dir.y) {
          continue;
        }
        var nx = head.x + c.x;
        var ny = head.y + c.y;
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
          continue;
        }
        var hitBody = false;
        for (var k = 0; k < snake.length - 1; k++) {
          if (snake[k].x === nx && snake[k].y === ny) {
            hitBody = true;
            break;
          }
        }
        if (hitBody) {
          continue;
        }
        var dist = Math.abs(nx - food.x) + Math.abs(ny - food.y);
        var openNeighbors = 0;
        for (var n = 0; n < candidates.length; n++) {
          var tx = nx + candidates[n].x;
          var ty = ny + candidates[n].y;
          if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS && !isOccupied(tx, ty)) {
            openNeighbors++;
          }
        }
        valid.push({ dir: c, score: dist - openNeighbors * 0.45 });
      }

      if (valid.length === 0) {
        return null;
      }
      valid.sort(function (a, b) {
        return a.score - b.score;
      });
      return valid[0].dir;
    }

    function spawnEatEffects(gx, gy) {
      var cellW = boardW / COLS;
      var cellH = boardH / ROWS;
      var cx = (gx + 0.5) * cellW;
      var cy = (gy + 0.5) * cellH;
      var token = CODE_TOKENS[Math.floor(Math.random() * CODE_TOKENS.length)];
      popups.push({ x: cx, y: cy, text: "+" + token, alpha: 1 });
      for (var i = 0; i < 8; i++) {
        var angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.3;
        var speed = 1.2 + Math.random() * 1.8;
        bursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1
        });
      }
      if (!snakeAnimRaf) {
        snakeAnimRaf = window.requestAnimationFrame(animateSnakeEffects);
      }
    }

    function animateSnakeEffects() {
      snakeAnimRaf = 0;
      for (var i = popups.length - 1; i >= 0; i--) {
        popups[i].y -= 0.9;
        popups[i].alpha -= 0.035;
        if (popups[i].alpha <= 0) {
          popups.splice(i, 1);
        }
      }
      for (var j = bursts.length - 1; j >= 0; j--) {
        bursts[j].x += bursts[j].vx;
        bursts[j].y += bursts[j].vy;
        bursts[j].alpha -= 0.05;
        if (bursts[j].alpha <= 0) {
          bursts.splice(j, 1);
        }
      }
      drawSnake();
      if (popups.length > 0 || bursts.length > 0) {
        snakeAnimRaf = window.requestAnimationFrame(animateSnakeEffects);
      }
    }

    function stepSnake() {
      if (document.hidden || (snakeMode !== "playing" && snakeMode !== "demo")) {
        return;
      }

      if (snakeMode === "demo") {
        var aiDir = chooseDemoDirection();
        if (!aiDir) {
          resetSnakeState("demo");
          return;
        }
        nextDir = aiDir;
      }

      dir = nextDir;
      var head = snake[0];
      var nx = head.x + dir.x;
      var ny = head.y + dir.y;

      var outOfBounds = nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS;
      var eating = nx === food.x && ny === food.y;
      var hitSelf = false;
      var checkLen = eating ? snake.length : snake.length - 1;
      for (var i = 0; i < checkLen; i++) {
        if (snake[i].x === nx && snake[i].y === ny) {
          hitSelf = true;
          break;
        }
      }

      if (outOfBounds || hitSelf) {
        if (snakeMode === "demo") {
          resetSnakeState("demo");
        } else {
          snakeMode = "gameover";
          syncSnakeUI();
        }
        return;
      }

      snake.unshift({ x: nx, y: ny });
      if (commitGrid[ny] && commitGrid[ny][nx] > 0) {
        commitGrid[ny][nx] = Math.max(0, commitGrid[ny][nx] - 1);
      }

      if (eating) {
        score += 1;
        spawnEatEffects(nx, ny);
        if (snakeMode === "playing" && score > bestScore) {
          bestScore = score;
          try {
            localStorage.setItem(BEST_KEY, String(bestScore));
          } catch (e) {}
        }
        if (snakeMode === "demo" && snake.length > 18) {
          snake.pop();
        }
        if (!spawnFood()) {
          resetSnakeState(snakeMode);
          return;
        }
        syncSnakeUI();
      } else {
        snake.pop();
      }

      drawSnake();
    }

    function roundRectPath(ctx2d, x, y, w, h, r) {
      var rad = Math.min(r, w / 2, h / 2);
      ctx2d.beginPath();
      ctx2d.moveTo(x + rad, y);
      ctx2d.arcTo(x + w, y, x + w, y + h, rad);
      ctx2d.arcTo(x + w, y + h, x, y + h, rad);
      ctx2d.arcTo(x, y + h, x, y, rad);
      ctx2d.arcTo(x, y, x + w, y, rad);
      ctx2d.closePath();
    }

    function drawSnake() {
      if (!boardW || !boardH) {
        return;
      }
      var isDark = getRenderedScheme() === "dark";
      sCtx.clearRect(0, 0, boardW, boardH);

      var cellW = boardW / COLS;
      var cellH = boardH / ROWS;
      var gap = Math.max(2, Math.min(4, cellW * 0.14));
      var radius = Math.max(3, cellW * 0.22);

      var tilePalette = isDark
        ? ["rgba(148,163,184,0.08)", "rgba(16,185,129,0.16)", "rgba(16,185,129,0.28)", "rgba(52,211,153,0.42)"]
        : ["rgba(15,23,42,0.05)", "rgba(16,185,129,0.18)", "rgba(16,185,129,0.32)", "rgba(5,150,105,0.46)"];

      for (var y = 0; y < ROWS; y++) {
        for (var x = 0; x < COLS; x++) {
          var level = commitGrid[y] ? commitGrid[y][x] : 0;
          sCtx.fillStyle = tilePalette[level] || tilePalette[0];
          roundRectPath(
            sCtx,
            x * cellW + gap / 2,
            y * cellH + gap / 2,
            cellW - gap,
            cellH - gap,
            radius
          );
          sCtx.fill();
        }
      }

      var fx = food.x * cellW + gap / 2;
      var fy = food.y * cellH + gap / 2;
      var fw = cellW - gap;
      var fh = cellH - gap;
      sCtx.save();
      sCtx.shadowColor = isDark ? "rgba(56, 189, 248, 0.85)" : "rgba(37, 99, 235, 0.65)";
      sCtx.shadowBlur = 12;
      sCtx.fillStyle = isDark ? "#38bdf8" : "#2563eb";
      roundRectPath(sCtx, fx, fy, fw, fh, radius);
      sCtx.fill();
      sCtx.restore();

      for (var i = snake.length - 1; i >= 0; i--) {
        var seg = snake[i];
        var t = snake.length > 1 ? i / (snake.length - 1) : 0;
        var sx = seg.x * cellW + gap / 2;
        var sy = seg.y * cellH + gap / 2;
        var sw = cellW - gap;
        var sh = cellH - gap;

        if (i === 0) {
          sCtx.save();
          sCtx.shadowColor = isDark ? "rgba(96, 165, 250, 0.75)" : "rgba(37, 99, 235, 0.45)";
          sCtx.shadowBlur = 10;
          sCtx.fillStyle = isDark ? "#60a5fa" : "#1d4ed8";
          roundRectPath(sCtx, sx, sy, sw, sh, radius + 1);
          sCtx.fill();
          sCtx.restore();

          sCtx.fillStyle = "#ffffff";
          var eyeR = Math.max(1.5, sw * 0.11);
          var ex1 = sx + sw * 0.35;
          var ey1 = sy + sh * 0.35;
          var ex2 = sx + sw * 0.65;
          var ey2 = sy + sh * 0.65;
          if (dir.x === 1) {
            ex1 = ex2 = sx + sw * 0.72;
            ey1 = sy + sh * 0.32;
            ey2 = sy + sh * 0.68;
          } else if (dir.x === -1) {
            ex1 = ex2 = sx + sw * 0.28;
            ey1 = sy + sh * 0.32;
            ey2 = sy + sh * 0.68;
          } else if (dir.y === -1) {
            ey1 = ey2 = sy + sh * 0.28;
            ex1 = sx + sw * 0.32;
            ex2 = sx + sw * 0.68;
          } else {
            ey1 = ey2 = sy + sh * 0.72;
            ex1 = sx + sw * 0.32;
            ex2 = sx + sw * 0.68;
          }
          sCtx.beginPath();
          sCtx.arc(ex1, ey1, eyeR, 0, Math.PI * 2);
          sCtx.arc(ex2, ey2, eyeR, 0, Math.PI * 2);
          sCtx.fill();
        } else {
          var hue = 205 + t * 55;
          var light = isDark ? 62 - t * 14 : 52 - t * 10;
          var alpha = 0.96 - t * 0.32;
          sCtx.fillStyle = "hsla(" + hue + ", 85%, " + light + "%, " + alpha + ")";
          roundRectPath(sCtx, sx, sy, sw, sh, radius);
          sCtx.fill();
        }
      }

      for (var b = 0; b < bursts.length; b++) {
        var p = bursts[b];
        sCtx.fillStyle = isDark
          ? "rgba(125, 211, 252, " + p.alpha + ")"
          : "rgba(37, 99, 235, " + p.alpha + ")";
        sCtx.beginPath();
        sCtx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        sCtx.fill();
      }

      if (popups.length > 0) {
        sCtx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        sCtx.textAlign = "center";
        for (var u = 0; u < popups.length; u++) {
          var pop = popups[u];
          sCtx.fillStyle = isDark
            ? "rgba(186, 230, 253, " + pop.alpha + ")"
            : "rgba(30, 64, 175, " + pop.alpha + ")";
          sCtx.fillText(pop.text, pop.x, pop.y);
        }
      }
    }

    function setPlayerDirection(dName) {
      if (snakeMode === "demo" || snakeMode === "gameover") {
        resetSnakeState("playing");
      } else if (snakeMode === "paused") {
        snakeMode = "playing";
        syncSnakeUI();
      }

      if (dName === "up" && dir.y !== 1) nextDir = { x: 0, y: -1 };
      else if (dName === "down" && dir.y !== -1) nextDir = { x: 0, y: 1 };
      else if (dName === "left" && dir.x !== 1) nextDir = { x: -1, y: 0 };
      else if (dName === "right" && dir.x !== -1) nextDir = { x: 1, y: 0 };
    }

    if (snakePlayBtn) {
      snakePlayBtn.addEventListener("click", function () {
        if (snakeMode === "playing") {
          snakeMode = "paused";
          syncSnakeUI();
        } else if (snakeMode === "paused") {
          snakeMode = "playing";
          syncSnakeUI();
          snakeCanvas.focus();
        } else {
          resetSnakeState("playing");
          snakeCanvas.focus();
        }
      });
    }

    if (snakeDemoBtn) {
      snakeDemoBtn.addEventListener("click", function () {
        resetSnakeState("demo");
      });
    }

    if (snakeResetBtn) {
      snakeResetBtn.addEventListener("click", function () {
        resetSnakeState(snakeMode === "demo" ? "demo" : "playing");
      });
    }

    if (snakeOverlayBtn) {
      snakeOverlayBtn.addEventListener("click", function () {
        if (snakeMode === "paused") {
          snakeMode = "playing";
          syncSnakeUI();
          snakeCanvas.focus();
        } else {
          resetSnakeState("playing");
          snakeCanvas.focus();
        }
      });
    }

    padBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setPlayerDirection(btn.getAttribute("data-dir"));
      });
    });

    window.addEventListener("keydown", function (event) {
      var key = event.key;
      var activeTag = document.activeElement ? document.activeElement.tagName : "";
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") {
        return;
      }

      var isSnakeKey =
        key === "ArrowUp" ||
        key === "ArrowDown" ||
        key === "ArrowLeft" ||
        key === "ArrowRight" ||
        key === "w" ||
        key === "W" ||
        key === "a" ||
        key === "A" ||
        key === "s" ||
        key === "S" ||
        key === "d" ||
        key === "D";

      if (key === " " && (snakeMode === "playing" || snakeMode === "paused")) {
        event.preventDefault();
        snakeMode = snakeMode === "playing" ? "paused" : "playing";
        syncSnakeUI();
        return;
      }

      if (!isSnakeKey) {
        return;
      }

      if (snakeMode === "playing" || document.activeElement === snakeCanvas) {
        event.preventDefault();
        if (key === "ArrowUp" || key === "w" || key === "W") setPlayerDirection("up");
        else if (key === "ArrowDown" || key === "s" || key === "S") setPlayerDirection("down");
        else if (key === "ArrowLeft" || key === "a" || key === "A") setPlayerDirection("left");
        else if (key === "ArrowRight" || key === "d" || key === "D") setPlayerDirection("right");
      }
    });

    var touchStartX = 0;
    var touchStartY = 0;
    snakeCanvas.addEventListener("pointerdown", function (e) {
      touchStartX = e.clientX;
      touchStartY = e.clientY;
    });
    snakeCanvas.addEventListener("pointerup", function (e) {
      var dx = e.clientX - touchStartX;
      var dy = e.clientY - touchStartY;
      if (Math.abs(dx) < 20 && Math.abs(dy) < 20) {
        return;
      }
      if (Math.abs(dx) > Math.abs(dy)) {
        setPlayerDirection(dx > 0 ? "right" : "left");
      } else {
        setPlayerDirection(dy > 0 ? "down" : "up");
      }
    });

    window.addEventListener("resize", function () {
      resizeSnakeCanvas();
    });

    resizeSnakeCanvas();
    resetSnakeState(reducedMotionQuery.matches ? "paused" : "demo");
    snakeTimer = window.setInterval(stepSnake, 125);
  }
})();
