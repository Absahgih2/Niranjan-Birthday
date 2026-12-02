/* ============================================================
   Surprise Gift — Unwrap reveal & mouse-tracking ASCII portrait
   Renders window.BIRTHDAY_ASCII on a HiDPI canvas with 3D tilt,
   cursor spotlight, depth parallax, and ripple pulse.
   ============================================================ */
(function () {
  "use strict";

  const DATA = window.BIRTHDAY_ASCII;
  const CFG = window.BIRTHDAY_CONFIG || {};
  const $ = (s, r) => (r || document).querySelector(s);

  const boxBtn = $("#giftBoxBtn");
  const giftStage = $("#giftStage");
  const reveal = $("#giftReveal");
  const card = $("#asciiCard");
  const canvas = $("#asciiCanvas");
  const modeBtn = $("#asciiModeBtn");
  const copyBtn = $("#asciiCopyBtn");
  const replayBtn = $("#giftReplayBtn");
  const statusEl = $("#giftStatus");

  if (!DATA || !boxBtn || !reveal || !canvas) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const COLS = DATA.cols;
  const ROWS = DATA.rows;
  const SKETCH = DATA.sketch;
  const COLOR_CHARS = DATA.colorChars;
  const RGB12 = DATA.rgb12;
  const SHIMMER_GLYPHS = "*+:=#%@";

  // Pre-parse cells once to keep per-frame rendering fast (<2ms)
  const cells = parseCells();

  const state = {
    unwrapped: false,
    inView: true,
    mode: "sketch", // "sketch" (default crisp portrait) | "color"
    rafId: 0,
    width: 0,
    height: 0,
    dpr: 1,
    cellW: 0,
    cellH: 0,
    fontPx: 10,
    pointerActive: false,
    mx: 0.5,
    my: 0.45,
    lx: 0.5,
    ly: 0.45,
    glow: 0,
    pushGlow: 0,
    pulse: null, // { x, y, start }
    sweepStart: 0
  };

  /** Parse raw 12-bit hex and ASCII characters into flat typed cell objects. */
  function parseCells() {
    const list = new Array(COLS * ROWS);
    for (let row = 0; row < ROWS; row++) {
      const sLine = SKETCH[row] || "";
      const cLine = COLOR_CHARS[row] || "";
      const hLine = RGB12[row] || "";
      for (let col = 0; col < COLS; col++) {
        const hi = col * 3;
        const r = parseInt(hLine[hi] || "8", 16) * 17;
        const g = parseInt(hLine[hi + 1] || "8", 16) * 17;
        const b = parseInt(hLine[hi + 2] || "8", 16) * 17;
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

        // Detect bright cool sky/lake background around upper/outer areas to fade gently in Color Glow
        const nx = (col / (COLS - 1)) * 2 - 1;
        const ny = (row / (ROWS - 1)) * 2 - 1;
        const headDx = (col / (COLS - 1) - 0.54) / 0.40;
        const headDy = (row / (ROWS - 1) - 0.50) / 0.50;
        const inPortrait = Math.sqrt(headDx * headDx + headDy * headDy);
        const isSky = ny < 0.58 && lum > 0.54 && b >= r - 10 && inPortrait > 0.62;

        const edgeDist = Math.sqrt(nx * nx * 0.72 + ny * ny * 0.55);
        const vignette = isSky
          ? Math.max(0.12, Math.min(0.45, 0.75 - inPortrait * 0.45))
          : Math.max(0.6, Math.min(1, 1.32 - edgeDist * 0.34));

        list[row * COLS + col] = {
          col: col,
          row: row,
          sketchCh: sLine[col] || " ",
          colorCh: cLine[col] || " ",
          r: r,
          g: g,
          b: b,
          lum: lum,
          isSky: isSky,
          vignette: vignette
        };
      }
    }
    return list;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  /** Resize canvas cleanly to container width while preserving ASCII proportions. */
  function sizeCanvas() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const cssW = Math.max(260, Math.floor(parent.clientWidth));
    const cssH = Math.round(cssW * ((ROWS * 1.66) / COLS));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    state.width = cssW;
    state.height = cssH;
    state.dpr = dpr;
    state.cellW = cssW / COLS;
    state.cellH = cssH / ROWS;
    state.fontPx = Math.max(6, state.cellH * 0.94);

    if (prefersReduced || !state.rafId) {
      drawFrame(performance.now());
    }
  }

  /** Compute RGB color string for a cell under current mode and cursor influence. */
  function cellFillColor(cell, inf, shimmer) {
    const v = cell.vignette;
    if (state.mode === "sketch") {
      // High-contrast gold/cream/coral gradient across the portrait silhouette
      const t = cell.row / ROWS;
      const baseR = 255;
      const baseG = lerp(230, 140, t);
      const baseB = lerp(120, 175, t);
      const density = 1 - cell.lum;
      const alpha = clamp(density * 1.08 + 0.08, 0.08, 1) * (cell.isSky ? 0.35 : 1);
      const r = Math.round(lerp(baseR, 255, inf * 0.7));
      const g = Math.round(lerp(baseG, 248, inf * 0.7));
      const b = Math.round(lerp(baseB, 224, inf * 0.7));
      const a = clamp(alpha + inf * 0.32 + shimmer * 0.16, 0, 1);
      return "rgba(" + r + "," + g + "," + b + "," + a.toFixed(3) + ")";
    }

    // Color Glow mode: keep facial shading & dark features crisp without clipping skin to flat white
    if (cell.isSky) {
      const aSky = clamp(0.14 + inf * 0.22, 0.08, 0.38);
      return "rgba(120,145,195," + aSky.toFixed(3) + ")";
    }

    const isDarkFeature = cell.lum < 0.28;
    const gain = isDarkFeature ? (1 + inf * 0.12) : (0.98 + inf * 0.22);
    const lift = isDarkFeature ? 10 : 6;
    const r0 = clamp(cell.r * gain + lift + (isDarkFeature ? 0 : inf * 16), 0, 245);
    const g0 = clamp(cell.g * gain + lift * 0.8 + (isDarkFeature ? 0 : inf * 12), 0, 232);
    const b0 = clamp(cell.b * gain + lift, 0, 220);

    const a = clamp(v * (0.94 + inf * 0.12) + shimmer * 0.12, 0.35, 1);
    return "rgba(" + Math.round(r0) + "," + Math.round(g0) + "," + Math.round(b0) + "," + a.toFixed(3) + ")";
  }

  /** Draw a single frame of the ASCII portrait with cursor spotlight & ripple. */
  function drawFrame(now) {
    const w = state.width;
    const h = state.height;
    if (!w || !h) return;

    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    // Night-sky canvas backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#14092a");
    bg.addColorStop(1, "#0b0419");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Smooth cursor tracking; gentle ambient face glow when pointer is outside
    const targetX = state.pointerActive ? state.mx : 0.48;
    const targetY = state.pointerActive ? state.my : 0.34;
    const targetGlow = state.pointerActive ? 1 : 0.28;
    state.lx = lerp(state.lx, targetX, prefersReduced ? 1 : 0.14);
    state.ly = lerp(state.ly, targetY, prefersReduced ? 1 : 0.14);
    state.glow = lerp(state.glow, targetGlow, prefersReduced ? 1 : 0.1);
    state.pushGlow = lerp(state.pushGlow, state.pointerActive ? 1 : 0, prefersReduced ? 1 : 0.1);

    const cx = state.lx * w;
    const cy = state.ly * h;
    const radius = Math.max(105, w * 0.26);

    // Subtle radial aura underneath ASCII characters (gentle so facial contrast stays crisp)
    if (state.glow > 0.02 && !prefersReduced) {
      const aura = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.15);
      aura.addColorStop(0, "rgba(255, 215, 0, " + (0.12 * state.glow).toFixed(3) + ")");
      aura.addColorStop(0.5, "rgba(255, 107, 157, " + (0.06 * state.glow).toFixed(3) + ")");
      aura.addColorStop(1, "rgba(255, 215, 0, 0)");
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);
    }

    // Active click/unwrap wave pulse
    let pulseAge = -1;
    let pulseRadius = 0;
    if (state.pulse && !prefersReduced) {
      pulseAge = (now - state.pulse.start) / 900;
      if (pulseAge >= 1) {
        state.pulse = null;
      } else {
        pulseRadius = pulseAge * Math.max(w, h) * 1.15;
      }
    }

    // Unwrap / mode-switch reveal sweep
    const sweepAge = state.sweepStart && !prefersReduced ? Math.min(1, (now - state.sweepStart) / 850) : 1;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const baseFont = "700 " + state.fontPx.toFixed(2) + 'px "Cascadia Mono", Consolas, "Courier New", monospace';
    ctx.font = baseFont;

    const cw = state.cellW;
    const ch = state.cellH;
    const isSketch = state.mode === "sketch";
    // Keep cursor displacement gentle so eyes, nose, and smile never distort on hover
    const maxPush = prefersReduced ? 0 : Math.min(2.4, cw * 0.35);

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      // In Color Glow mode, fade sky to sparse dots while keeping facial features crisp & solid
      let glyph = isSketch
        ? cell.sketchCh
        : (cell.isSky ? "." : (cell.colorCh === "." ? "#" : cell.colorCh));
      if (glyph === " " && state.glow < 0.08) continue;

      // Stagger entrance left-to-right + top-to-bottom when first revealed
      if (sweepAge < 1) {
        const threshold = (cell.col / COLS) * 0.55 + (cell.row / ROWS) * 0.35;
        if (sweepAge < threshold) continue;
      }

      const bx = (cell.col + 0.5) * cw;
      const by = (cell.row + 0.5) * ch;

      let dx = 0;
      let dy = 0;
      let inf = 0;
      let shimmer = 0;

      if (state.glow > 0.01 && !prefersReduced) {
        const vx = bx - cx;
        const vy = by - cy;
        const dist = Math.hypot(vx, vy);
        if (dist < radius) {
          const norm = 1 - dist / radius;
          inf = Math.pow(norm, 1.65) * state.glow;
          if (dist > 0.5 && state.pushGlow > 0.01) {
            const depth = 0.55 + (1 - cell.lum) * 0.65;
            const push = Math.sin(norm * Math.PI) * maxPush * depth * state.pushGlow;
            dx = (vx / dist) * push;
            dy = (vy / dist) * push;
          }
          // Subtle glyph sparkle on the spotlight halo rim
          if (inf > 0.14 && inf < 0.42 && glyph !== " ") {
            const hash = (cell.col * 31 + cell.row * 17 + Math.floor(now / 110)) % 23;
            if (hash === 0) {
              glyph = SHIMMER_GLYPHS[(cell.col + cell.row) % SHIMMER_GLYPHS.length];
              shimmer = 1;
            }
          }
        }
      }

      if (state.pulse && !prefersReduced) {
        const px = state.pulse.x * w;
        const py = state.pulse.y * h;
        const pd = Math.hypot(bx - px, by - py);
        const ring = Math.max(0, 1 - Math.abs(pd - pulseRadius) / 55);
        if (ring > 0.05) {
          const wave = ring * (1 - pulseAge);
          inf = Math.min(1, inf + wave * 0.85);
          if (pd > 0.5) {
            dx += ((bx - px) / pd) * wave * 7;
            dy += ((by - py) / pd) * wave * 7;
          }
        }
      }

      if (glyph === " ") {
        if (inf <= 0.18) continue;
        glyph = ".";
      }

      ctx.fillStyle = cellFillColor(cell, inf, shimmer);
      if (inf > 0.25 && !prefersReduced) {
        ctx.save();
        const scale = 1 + inf * 0.14;
        ctx.translate(bx + dx, by + dy);
        ctx.scale(scale, scale);
        ctx.fillText(glyph, 0, 0);
        ctx.restore();
      } else {
        ctx.fillText(glyph, bx + dx, by + dy);
      }
    }

    // Update 3D tilt on card CSS custom properties
    if (card && !prefersReduced) {
      const rx = state.pointerActive ? (0.5 - state.ly) * 10 : 0;
      const ry = state.pointerActive ? (state.lx - 0.5) * 12 : 0;
      card.style.setProperty("--rx", rx.toFixed(2) + "deg");
      card.style.setProperty("--ry", ry.toFixed(2) + "deg");
      card.style.setProperty("--gx", (state.lx * 100).toFixed(1) + "%");
      card.style.setProperty("--gy", (state.ly * 100).toFixed(1) + "%");
    }
  }

  function tick(now) {
    if (!state.unwrapped || !state.inView || prefersReduced) {
      state.rafId = 0;
      return;
    }
    drawFrame(now);
    state.rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (prefersReduced) {
      drawFrame(performance.now());
      return;
    }
    if (!state.rafId && state.unwrapped && state.inView) {
      state.rafId = requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
  }

  function updatePointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    state.mx = clamp((clientX - rect.left) / rect.width, 0, 1);
    state.my = clamp((clientY - rect.top) / rect.height, 0, 1);
    state.pointerActive = true;
    startLoop();
  }

  // Pointer & mouse tracking across the ASCII frame
  canvas.addEventListener("pointerenter", (e) => updatePointer(e.clientX, e.clientY));
  canvas.addEventListener("pointermove", (e) => updatePointer(e.clientX, e.clientY));
  canvas.addEventListener("pointerleave", () => {
    state.pointerActive = false;
    if (card) {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    }
  });
  canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    state.pulse = {
      x: clamp((e.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((e.clientY - rect.top) / rect.height, 0, 1),
      start: performance.now()
    };
    startLoop();
  });

  /** Unwrap gift box and reveal the mouse-tracking ASCII portrait underneath. */
  function unwrapGift() {
    if (state.unwrapped || boxBtn.disabled) return;
    boxBtn.disabled = true;
    boxBtn.classList.add("is-unwrapping");

    if (window.BirthdayConfetti) {
      const r = boxBtn.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      window.BirthdayConfetti.sparkleBurst(x, y, 45);
      setTimeout(() => window.BirthdayConfetti.burst(x, y, 110), 220);
    }
    if (window.BirthdayScene && window.BirthdayScene.celebrate) {
      window.BirthdayScene.celebrate();
    }

    const delay = prefersReduced ? 0 : 480;
    setTimeout(() => {
      state.unwrapped = true;
      if (giftStage) giftStage.hidden = true;
      reveal.hidden = false;
      boxBtn.setAttribute("aria-expanded", "true");
      if (statusEl) {
        statusEl.textContent = "Surprise unwrapped! Move your mouse over the ASCII portrait of " + (CFG.name || "him") + ".";
      }

      state.sweepStart = performance.now();
      state.pulse = { x: 0.5, y: 0.45, start: performance.now() };
      sizeCanvas();
      startLoop();

      if (window.BirthdayChatbot) {
        setTimeout(() => {
          window.BirthdayChatbot.announce("Surprise unwrapped!! 🎁✨ Move your mouse over the ASCII portrait — every character follows the light!");
        }, 900);
      }
    }, delay);
  }

  function wrapAgain() {
    stopLoop();
    state.unwrapped = false;
    state.pointerActive = false;
    reveal.hidden = true;
    if (giftStage) giftStage.hidden = false;
    boxBtn.disabled = false;
    boxBtn.classList.remove("is-unwrapping");
    boxBtn.setAttribute("aria-expanded", "false");
    if (statusEl) statusEl.textContent = "";
    boxBtn.focus();
  }

  function toggleMode() {
    state.mode = state.mode === "sketch" ? "color" : "sketch";
    state.sweepStart = performance.now();
    if (modeBtn) {
      const isColor = state.mode === "color";
      modeBtn.setAttribute("aria-pressed", String(isColor));
      modeBtn.textContent = isColor ? "🌟 Gold Sketch" : "🎨 Color Glow";
    }
    if (prefersReduced) {
      drawFrame(performance.now());
    } else {
      startLoop();
    }
  }

  function copyAscii() {
    const text = SKETCH.join("\n");
    const done = () => {
      if (!copyBtn) return;
      const orig = copyBtn.textContent;
      copyBtn.textContent = "✓ Copied!";
      setTimeout(() => { copyBtn.textContent = orig; }, 1800);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    ta.remove();
    cb();
  }

  boxBtn.addEventListener("click", unwrapGift);
  if (replayBtn) replayBtn.addEventListener("click", wrapAgain);
  if (modeBtn) modeBtn.addEventListener("click", toggleMode);
  if (copyBtn) copyBtn.addEventListener("click", copyAscii);

  window.addEventListener("resize", () => {
    if (state.unwrapped) sizeCanvas();
  }, { passive: true });

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        state.inView = entry.isIntersecting;
        if (state.inView && state.unwrapped) {
          startLoop();
        } else {
          stopLoop();
        }
      });
    }, { threshold: 0.05 });
    io.observe(reveal);
  }
})();
