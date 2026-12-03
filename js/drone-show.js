/* ============================================================
   Night Sky Drone Show — 6,151 luminous drones
   Choreography:
     1. Liftoff & swirling ascent from bottom
     2. 3D rotating Fibonacci sphere + sky fireworks
     3. Burst & morph into Niranjan's stippled portrait
     4. Interactive cursor wind + click-to-firework
   Shortcuts (when in view): Space (pause/resume), R (restart)
   ============================================================ */
(function () {
  "use strict";

  const DATA = window.BIRTHDAY_DRONE_PORTRAIT;
  const $ = (s, r) => (r || document).querySelector(s);

  const section = $("#droneshow");
  const canvas = $("#droneCanvas");
  const startOverlay = $("#droneStartOverlay");
  const startBtn = $("#droneStartBtn");
  const playBtn = $("#dronePlayBtn");
  const restartBtn = $("#droneRestartBtn");
  const themeBtn = $("#droneThemeBtn");
  const fireworkBtn = $("#droneFireworkBtn");
  const phaseLabel = $("#dronePhaseLabel");

  if (!DATA || !section || !canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const COUNT = DATA.count;
  const PTS = DATA.pts;
  const PORTRAIT_ASPECT = DATA.aspect || 1.3;

  // Stage timings (seconds)
  const T_ASCENT = 2.2;
  const T_SPHERE = 5.4;
  const T_MORPH = 8.4;

  // Flat typed arrays for 60fps zero-GC animation
  const px = new Float32Array(COUNT);
  const py = new Float32Array(COUNT);
  const vx = new Float32Array(COUNT);
  const vy = new Float32Array(COUNT);

  const launchX = new Float32Array(COUNT);
  const launchY = new Float32Array(COUNT);
  const sx = new Float32Array(COUNT);
  const sy = new Float32Array(COUNT);
  const sz = new Float32Array(COUNT);
  const tx = new Float32Array(COUNT);
  const ty = new Float32Array(COUNT);
  const tb = new Float32Array(COUNT);
  const seed = new Float32Array(COUNT);
  const delay = new Float32Array(COUNT);

  // Offscreen glowing LED sprites (created per theme)
  let sprites = null;

  const state = {
    started: false,
    paused: false,
    inView: false,
    theme: "lavender", // "lavender" (video style) | "gold"
    elapsed: 0,
    lastTs: 0,
    rafId: 0,
    width: 0,
    height: 0,
    dpr: 1,
    fireworkTimer: 0,
    fireworks: [],
    pointerActive: false,
    mx: 0.5,
    my: 0.5
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  /** Create a small radial glow sprite at baked alpha for fast zero-state-change blitting. */
  function makeGlowSprite(coreHex, haloRgba, bakedAlpha) {
    const size = 24;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    g.globalAlpha = bakedAlpha;
    const half = size / 2;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.24, coreHex);
    grad.addColorStop(0.55, haloRgba);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function buildSprites() {
    const levels = [0.35, 0.68, 1.0];
    const palette = state.theme === "gold"
      ? [
          ["#ffe45c", "rgba(255, 215, 0, 0.36)"],
          ["#ffb347", "rgba(255, 140, 66, 0.34)"],
          ["#ff85b3", "rgba(255, 107, 157, 0.30)"]
        ]
      : [
          ["#e3c6ff", "rgba(182, 140, 255, 0.36)"],
          ["#b8d4ff", "rgba(116, 172, 255, 0.34)"],
          ["#f5b8f0", "rgba(232, 130, 224, 0.30)"]
        ];
    sprites = palette.map((pair) => levels.map((a) => makeGlowSprite(pair[0], pair[1], a)));
  }

  /** Precompute launch positions, Fibonacci 3D sphere points, and portrait targets. */
  function initDrones() {
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    // Deterministic PRNG for clean repeatable choreography
    let rngState = 1337;
    function rand() {
      rngState = (rngState * 1664525 + 1013904223) >>> 0;
      return rngState / 4294967296;
    }

    // Shuffle sphere assignment slightly so morph trajectories cross organically
    const sphereOrder = new Uint16Array(COUNT);
    for (let i = 0; i < COUNT; i++) sphereOrder[i] = i;
    for (let i = COUNT - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = sphereOrder[i];
      sphereOrder[i] = sphereOrder[j];
      sphereOrder[j] = tmp;
    }

    for (let i = 0; i < COUNT; i++) {
      const pIdx = i * 3;
      tx[i] = PTS[pIdx] / 1000;
      ty[i] = PTS[pIdx + 1] / 1000;
      tb[i] = PTS[pIdx + 2] / 100;

      // Launch spread across bottom ground line
      launchX[i] = 0.08 + rand() * 0.84;
      launchY[i] = 1.04 + rand() * 0.14;
      seed[i] = rand() * Math.PI * 2;
      delay[i] = rand() * 0.35;

      // Fibonacci sphere coordinates (normalized radius = 1)
      const k = sphereOrder[i];
      const y = 1 - (k / (COUNT - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * k;
      sx[i] = Math.cos(theta) * r;
      sy[i] = y;
      sz[i] = Math.sin(theta) * r;
    }
  }

  function resetParticles() {
    const w = state.width || 800;
    const h = state.height || 520;
    for (let i = 0; i < COUNT; i++) {
      px[i] = launchX[i] * w;
      py[i] = launchY[i] * h;
      vx[i] = 0;
      vy[i] = 0;
    }
    state.elapsed = 0;
    state.fireworks = [];
    state.fireworkTimer = 1.4;
    updatePhaseText();
  }

  function sizeCanvas() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const prevW = state.width;
    const prevH = state.height;
    const cssW = Math.max(280, Math.floor(parent.clientWidth));
    const cssH = Math.round(Math.min(620, Math.max(360, cssW * 0.68)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    state.width = cssW;
    state.height = cssH;
    state.dpr = dpr;

    if (!state.started) {
      resetParticles();
    } else if (prevW > 0 && prevH > 0) {
      const sxRatio = cssW / prevW;
      const syRatio = cssH / prevH;
      for (let i = 0; i < COUNT; i++) {
        px[i] *= sxRatio;
        py[i] *= syRatio;
      }
    }
    drawFrame(0);
  }

  /** Spawn a sky firework burst either at (nx, ny) or along left/right sky edges. */
  function spawnFirework(nx, ny) {
    const w = state.width;
    const h = state.height;
    if (!w || !h) return;

    const fx = nx != null ? nx * w : (Math.random() < 0.5 ? 0.1 + Math.random() * 0.16 : 0.74 + Math.random() * 0.16) * w;
    const fy = ny != null ? ny * h : (0.14 + Math.random() * 0.42) * h;

    const palette = state.theme === "gold"
      ? ["#ffd700", "#ff8c42", "#ff6b9d", "#fff8e7"]
      : ["#ffae52", "#6cc8ff", "#ff7eb6", "#ffd700", "#76f2d8"];
    const color = palette[Math.floor(Math.random() * palette.length)];

    const sparks = [];
    const n = 28 + Math.floor(Math.random() * 14);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const spd = 28 + Math.random() * 75;
      sparks.push({
        x: fx,
        y: fy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.6
      });
    }
    state.fireworks.push({ color: color, sparks: sparks });
  }

  let lastPhaseText = "";

  function setPhaseText(text) {
    if (!phaseLabel || text === lastPhaseText) return;
    lastPhaseText = text;
    phaseLabel.textContent = text;
  }

  function updatePhaseText() {
    if (!state.started) {
      setPhaseText("Ready · Click below to start your drone show");
      return;
    }
    if (state.paused) {
      setPhaseText("Paused · Space to resume");
      return;
    }
    const t = state.elapsed;
    if (t < T_ASCENT) {
      setPhaseText("Phase 1 / 3 · Drones launching into the night sky");
    } else if (t < T_SPHERE) {
      setPhaseText("Phase 2 / 3 · Forming 3D star sphere");
    } else if (t < T_MORPH) {
      setPhaseText("Phase 3 / 3 · Morphing into Niranjan");
    } else {
      setPhaseText("Formation locked · Move cursor across sky or click for fireworks");
    }
  }

  function stepFireworks(dt) {
    if (state.elapsed >= T_ASCENT) {
      state.fireworkTimer -= dt;
      if (state.fireworkTimer <= 0) {
        spawnFirework();
        state.fireworkTimer = 1.8 + Math.random() * 2.1;
      }
    }

    for (let f = state.fireworks.length - 1; f >= 0; f--) {
      const fw = state.fireworks[f];
      let alive = false;
      for (let i = 0; i < fw.sparks.length; i++) {
        const s = fw.sparks[i];
        s.life += dt;
        if (s.life < s.maxLife) {
          alive = true;
          s.vx *= 0.97;
          s.vy = s.vy * 0.97 + 26 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
        }
      }
      if (!alive) state.fireworks.splice(f, 1);
    }
  }

  function drawFrame(dt) {
    const w = state.width;
    const h = state.height;
    if (!w || !h || !sprites) return;

    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    // Pure pitch-dark night sky matching reference drone show
    const sky = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    sky.addColorStop(0, "#090416");
    sky.addColorStop(1, "#020107");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    updatePhaseText();

    // Before clicking Start, render a quiet twinkling starfield behind the start button
    if (!state.started) {
      const nowSec = performance.now() * 0.001;
      for (let i = 0; i < 65; i++) {
        const sxPos = ((i * 197 + 31) % 997) / 997 * w;
        const syPos = ((i * 313 + 73) % 991) / 991 * h;
        const twIdx = Math.min(2, Math.floor((0.25 + 0.55 * (0.5 + 0.5 * Math.sin(nowSec * 1.4 + i))) * 3));
        ctx.drawImage(sprites[i % sprites.length][twIdx], sxPos - 4, syPos - 4, 8, 8);
      }
      return;
    }

    const t = state.elapsed;
    if (!state.paused) stepFireworks(dt);

    // Draw background sky fireworks
    for (let f = 0; f < state.fireworks.length; f++) {
      const fw = state.fireworks[f];
      ctx.fillStyle = fw.color;
      for (let i = 0; i < fw.sparks.length; i++) {
        const s = fw.sparks[i];
        if (s.life >= s.maxLife) continue;
        const a = 1 - s.life / s.maxLife;
        ctx.globalAlpha = a * 0.88;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.4 + a * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Compute portrait placement centered cleanly inside stage
    const pPadY = h * 0.07;
    const maxPH = h - pPadY * 2;
    const maxPW = w * 0.88;
    let pH = maxPH;
    let pW = pH / PORTRAIT_ASPECT;
    if (pW > maxPW) {
      pW = maxPW;
      pH = pW * PORTRAIT_ASPECT;
    }
    const pX0 = (w - pW) * 0.5;
    const pY0 = (h - pH) * 0.5;

    // Rotating 3D sphere parameters
    const sphereR = Math.min(w, h) * 0.23;
    const rotY = t * 0.95;
    const rotX = 0.25 + Math.sin(t * 0.55) * 0.14;
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);

    const cursorX = state.mx * w;
    const cursorY = state.my * h;
    const cursorR = Math.max(70, Math.min(w, h) * 0.16);

    const baseDot = clamp(Math.min(w, h) * 0.0052, 2.2, 3.8);
    // Keep spring responsive even at lower mobile FPS without exploding
    const spring = clamp(dt * 6.5, 0.05, 0.42);
    const damping = dt > 0.04 ? 0.72 : 0.82;

    for (let i = 0; i < COUNT; i++) {
      // Target calculation per choreography phase
      let targetX;
      let targetY;
      let depthScale = 1;
      let depthAlpha = 1;

      if (t < T_ASCENT) {
        // Phase 1: Ascending turbulent cloud from bottom to center
        const localT = clamp((t - delay[i] * 0.7) / (T_ASCENT - 0.25), 0, 1);
        const e = easeOutCubic(localT);
        const rx = sx[i] * sphereR * 1.45;
        const ry = sy[i] * sphereR * 1.35;
        const swirl = (1 - e) * 2.6;
        const cs = Math.cos(swirl + seed[i]);
        const sn = Math.sin(swirl + seed[i]);
        const cloudX = w * 0.5 + (rx * cs - ry * sn * 0.4);
        const cloudY = h * 0.48 + (ry * cs * 0.7 + Math.sin(t * 3 + seed[i]) * 18 * (1 - e));
        targetX = lerp(launchX[i] * w, cloudX, e);
        targetY = lerp(launchY[i] * h, cloudY, e);
        depthAlpha = 0.45 + 0.55 * e;
      } else if (t < T_SPHERE) {
        // Phase 2: Rotating 3D Fibonacci sphere
        const localT = clamp((t - T_ASCENT) / 1.1, 0, 1);
        const x1 = sx[i] * cosY - sz[i] * sinY;
        const z1 = sx[i] * sinY + sz[i] * cosY;
        const y2 = sy[i] * cosX - z1 * sinX;
        const z2 = sy[i] * sinX + z1 * cosX;

        const persp = 2.6 / (2.6 - z2 * 0.85);
        targetX = w * 0.5 + x1 * sphereR * persp;
        targetY = h * 0.48 + y2 * sphereR * persp;
        depthScale = lerp(1, 0.65 + (z2 + 1) * 0.32, localT);
        depthAlpha = lerp(0.8, 0.35 + (z2 + 1) * 0.35, localT);
      } else {
        // Phase 3: Brief burst outward, then morph cleanly into Niranjan's portrait
        const mRaw = clamp((t - T_SPHERE - delay[i] * 0.45) / (T_MORPH - T_SPHERE - 0.45), 0, 1);
        const m = easeInOutCubic(mRaw);

        // Outward burst apex around mRaw = 0.25
        const burst = Math.sin(mRaw * Math.PI) * (1 - mRaw * 0.35);
        const x1 = sx[i] * cosY - sz[i] * sinY;
        const z1 = sx[i] * sinY + sz[i] * cosY;
        const y2 = sy[i] * cosX - z1 * sinX;
        const burstX = w * 0.5 + x1 * sphereR * (1 + burst * 0.75);
        const burstY = h * 0.48 + y2 * sphereR * (1 + burst * 0.75);

        const finalX = pX0 + tx[i] * pW;
        const finalY = pY0 + ty[i] * pH;

        targetX = lerp(burstX, finalX, m);
        targetY = lerp(burstY, finalY, m);

        // Gentle hover shimmer once locked in portrait
        if (m >= 0.99) {
          targetX += Math.sin(t * 1.8 + seed[i]) * 0.65;
          targetY += Math.cos(t * 1.5 + seed[i] * 1.3) * 0.65;
        }
        depthScale = lerp(0.95, 0.8 + tb[i] * 0.42, m);
        depthAlpha = lerp(0.85, 0.45 + tb[i] * 0.55, m);
      }

      // Mouse/touch cursor magnetic breeze
      if (state.pointerActive) {
        const dx = targetX - cursorX;
        const dy = targetY - cursorY;
        const dist = Math.hypot(dx, dy);
        if (dist < cursorR && dist > 0.5) {
          const push = Math.pow(1 - dist / cursorR, 1.5) * 34;
          targetX += (dx / dist) * push;
          targetY += (dy / dist) * push;
          depthAlpha = Math.min(1, depthAlpha + 0.25);
          depthScale *= 1.18;
        }
      }

      if (!state.paused) {
        vx[i] = (vx[i] + (targetX - px[i]) * spring) * damping;
        vy[i] = (vy[i] + (targetY - py[i]) * spring) * damping;
        px[i] += vx[i];
        py[i] += vy[i];
      }

      const dSize = baseDot * depthScale * 2.3;
      const alphaBucket = depthAlpha < 0.48 ? 0 : (depthAlpha < 0.78 ? 1 : 2);
      const sprite = sprites[i % sprites.length][alphaBucket];
      ctx.drawImage(sprite, px[i] - dSize * 0.5, py[i] - dSize * 0.5, dSize, dSize);
    }
  }

  function tick(ts) {
    if (!state.started || !state.inView || state.paused) {
      state.rafId = 0;
      return;
    }
    // Track true wall-clock elapsed time (up to 0.25s tab-switch guard) so low-FPS devices stay on tempo
    const dt = state.lastTs ? Math.min(0.25, (ts - state.lastTs) / 1000) : 0.016;
    state.lastTs = ts;
    state.elapsed += dt;
    drawFrame(dt);
    state.rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!state.rafId && state.started && state.inView && !state.paused) {
      state.lastTs = performance.now();
      state.rafId = requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
  }

  function togglePause() {
    if (!state.started) return;
    state.paused = !state.paused;
    if (playBtn) {
      playBtn.textContent = state.paused ? "▶ Resume" : "⏸ Pause";
      playBtn.setAttribute("aria-pressed", String(state.paused));
    }
    updatePhaseText();
    if (state.paused) {
      stopLoop();
      drawFrame(0);
    } else {
      state.inView = true;
      startLoop();
    }
  }

  function startOrRestartShow() {
    if (startOverlay) startOverlay.hidden = true;
    state.started = true;
    state.inView = true;
    state.paused = false;
    if (playBtn) {
      playBtn.hidden = false;
      playBtn.textContent = "⏸ Pause";
      playBtn.setAttribute("aria-pressed", "false");
    }
    stopLoop();
    resetParticles();
    drawFrame(0);
    startLoop();
  }

  function toggleTheme() {
    state.theme = state.theme === "lavender" ? "gold" : "lavender";
    buildSprites();
    if (themeBtn) {
      const isGold = state.theme === "gold";
      themeBtn.setAttribute("aria-pressed", String(isGold));
      themeBtn.textContent = isGold ? "✨ Lavender Sky" : "🌟 Birthday Gold";
    }
    drawFrame(0);
  }

  // Pointer & click-for-firework handlers
  function updatePointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    state.mx = clamp((clientX - rect.left) / rect.width, 0, 1);
    state.my = clamp((clientY - rect.top) / rect.height, 0, 1);
    state.pointerActive = true;
  }

  canvas.addEventListener("pointerenter", (e) => updatePointer(e.clientX, e.clientY));
  canvas.addEventListener("pointermove", (e) => updatePointer(e.clientX, e.clientY));
  canvas.addEventListener("pointerdown", (e) => updatePointer(e.clientX, e.clientY));
  canvas.addEventListener("pointerleave", () => { state.pointerActive = false; });
  canvas.addEventListener("click", (e) => {
    if (!state.started) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    spawnFirework(
      clamp((e.clientX - rect.left) / rect.width, 0.05, 0.95),
      clamp((e.clientY - rect.top) / rect.height, 0.05, 0.9)
    );
  });

  if (startBtn) startBtn.addEventListener("click", startOrRestartShow);
  if (startOverlay) {
    startOverlay.addEventListener("click", (e) => {
      if (e.target === startOverlay) startOrRestartShow();
    });
  }
  if (playBtn) playBtn.addEventListener("click", togglePause);
  if (restartBtn) restartBtn.addEventListener("click", startOrRestartShow);
  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);
  if (fireworkBtn) {
    fireworkBtn.addEventListener("click", () => {
      if (!state.started) startOrRestartShow();
      spawnFirework();
    });
  }

  // Keyboard shortcuts matching the reference HUD: Space = pause/resume, R = restart
  document.addEventListener("keydown", (e) => {
    if (!state.inView) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "button") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.code === "Space") {
      e.preventDefault();
      if (!state.started) startOrRestartShow();
      else togglePause();
    } else if (e.key.toLowerCase() === "r") {
      e.preventDefault();
      startOrRestartShow();
    }
  });

  window.addEventListener("resize", sizeCanvas, { passive: true });

  buildSprites();
  initDrones();
  sizeCanvas();

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        state.inView = entry.isIntersecting;
        if (state.inView && state.started) {
          startLoop();
        } else if (!state.inView) {
          stopLoop();
        }
      });
    }, { threshold: 0.02 });
    io.observe(section);
  } else {
    state.inView = true;
  }
})();
