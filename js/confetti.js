/* ============================================================
   Confetti & Sparkle System — zero dependencies
   ============================================================ */
(function () {
  "use strict";

  const canvas = document.getElementById("confetti-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  let particles = [];
  let running = false;
  let rafId = null;

  const COLORS = ["#ffd700", "#ff6b9d", "#ff8c42", "#4ecdc4", "#6c9cff", "#fff8e7", "#ffe45c"];
  const SHAPES = ["rect", "circle", "ribbon"];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize, { passive: true });

  function rand(min, max) { return Math.random() * (max - min) + min; }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function spawn(x, y, count, opts) {
    opts = opts || {};
    const power = opts.power || 9;
    const spread = opts.spread || Math.PI * 2;
    const baseAngle = opts.angle != null ? opts.angle : -Math.PI / 2;

    for (let i = 0; i < count; i++) {
      const angle = baseAngle + rand(-spread / 2, spread / 2);
      const speed = rand(power * 0.4, power);
      particles.push({
        x: x + rand(-8, 8),
        y: y + rand(-8, 8),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        g: opts.gravity != null ? opts.gravity : 0.22,
        drag: opts.drag || 0.985,
        w: rand(5, 11),
        h: rand(6, 14),
        color: pick(COLORS),
        shape: pick(SHAPES),
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.22, 0.22),
        life: 1,
        decay: rand(0.006, 0.013),
        opacity: 1
      });
    }
  }

  function burst(x, y, count) {
    spawn(x, y, count || 90, { power: 12, spread: Math.PI * 2, gravity: 0.2 });
    ensureRunning();
  }

  function rain(count) {
    const w = window.innerWidth;
    for (let i = 0; i < (count || 140); i++) {
      particles.push({
        x: rand(0, w),
        y: rand(-window.innerHeight * 0.4, -20),
        vx: rand(-1.5, 1.5),
        vy: rand(2.5, 6),
        g: 0.045,
        drag: 0.999,
        w: rand(5, 10),
        h: rand(6, 13),
        color: pick(COLORS),
        shape: pick(SHAPES),
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.16, 0.16),
        life: 1,
        decay: rand(0.002, 0.005),
        opacity: 1
      });
    }
    ensureRunning();
  }

  function cannon() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    spawn(w * 0.05, h, 70, { power: 16, angle: -Math.PI / 3.2, spread: 0.7, gravity: 0.28 });
    spawn(w * 0.95, h, 70, { power: 16, angle: -Math.PI + Math.PI / 3.2, spread: 0.7, gravity: 0.28 });
    ensureRunning();
  }

  function drawShape(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = p.opacity;
    ctx.fillStyle = p.color;

    if (p.shape === "circle") {
      ctx.beginPath();
      ctx.arc(0, 0, p.w * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === "ribbon") {
      ctx.beginPath();
      ctx.ellipse(0, 0, p.w * 0.35, p.h * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot)));
    }
    ctx.restore();
  }

  function tick() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += p.g;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= p.decay;
      p.opacity = Math.max(0, Math.min(1, p.life * 1.6));

      if (p.life <= 0 || p.y > window.innerHeight + 40) {
        particles.splice(i, 1);
        continue;
      }
      drawShape(p);
    }

    if (particles.length > 0) {
      rafId = requestAnimationFrame(tick);
    } else {
      running = false;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  function ensureRunning() {
    if (!running) {
      running = true;
      rafId = requestAnimationFrame(tick);
    }
  }

  // Sparkles near the cake — small DOM-free canvas sparks
  function sparkleBurst(x, y, count) {
    for (let i = 0; i < (count || 24); i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(2, 7);
      particles.push({
        x: x, y: y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 2,
        g: 0.1,
        drag: 0.96,
        w: rand(3, 6),
        h: rand(3, 6),
        color: Math.random() > 0.5 ? "#ffe45c" : "#fff8e7",
        shape: "circle",
        rot: 0,
        vr: 0,
        life: 1,
        decay: rand(0.02, 0.045),
        opacity: 1
      });
    }
    ensureRunning();
  }

  // Pause when tab hidden
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
      running = false;
    } else if (!document.hidden && particles.length) {
      ensureRunning();
    }
  });

  window.BirthdayConfetti = {
    burst,
    rain,
    cannon,
    sparkleBurst,
    clear() { particles = []; ctx.clearRect(0, 0, window.innerWidth, window.innerHeight); }
  };
})();
