/* ============================================================
   Main — binds config, drives countdown, cards, cake,
   wish wall, nav, reveal-on-scroll, gallery, footer.
   ============================================================ */
(function () {
  "use strict";

  const CFG = window.BIRTHDAY_CONFIG || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ============================================================
     1. BIND CONFIG → DOM
     ============================================================ */
  function bindConfig() {
    $$("[data-bind]").forEach((node) => {
      const key = node.getAttribute("data-bind");
      if (CFG[key] != null) node.textContent = CFG[key];
    });

    // Footer date
    const footerDate = $("#footerDate");
    if (footerDate && CFG.date) {
      const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
      footerDate.textContent = CFG.date.day + " " + months[CFG.date.month - 1] + (CFG.date.year ? " " + CFG.date.year : "");
    }

    // Document title uses name
    if (CFG.name) {
      document.title = "Happy Birthday " + CFG.name + " — 6th December | A Celebration Made With Love";
      const ogTitle = document.querySelector('meta[property="og:title"]');
      const twTitle = document.querySelector('meta[name="twitter:title"]');
      if (ogTitle) ogTitle.setAttribute("content", "Happy Birthday " + CFG.name + " — 6th December");
      if (twTitle) twTitle.setAttribute("content", "Happy Birthday " + CFG.name + " — 6th December");
    }
  }

  /* ============================================================
     2. SCROLL PROGRESS + HEADER STATE
     ============================================================ */
  function initScrollChrome() {
    const bar = $("#scrollBar");
    const header = $("#siteHeader");
    let ticking = false;

    function update() {
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docH > 0 ? (window.scrollY / docH) * 100 : 0;
      if (bar) bar.style.width = pct + "%";
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 30);
      ticking = false;
    }

    window.addEventListener("scroll", () => {
      if (!ticking) { requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    update();
  }

  /* ============================================================
     3. MOBILE NAV
     ============================================================ */
  function initNav() {
    const toggle = $("#navToggle");
    const menu = $("#navMenu");
    if (!toggle || !menu) return;

    function setOpen(open) {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      menu.classList.toggle("is-open", open);
      document.body.style.overflow = open ? "hidden" : "";
    }

    toggle.addEventListener("click", () => {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    menu.addEventListener("click", (e) => {
      if (e.target.closest("a")) setOpen(false);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menu.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /* ============================================================
     4. REVEAL ON SCROLL
     ============================================================ */
  function initReveal() {
    const targets = $$(".reveal, .timeline__item, .flip-card, .gallery__tile");
    if (prefersReduced || !("IntersectionObserver" in window)) {
      targets.forEach((t) => t.classList.add("is-visible"));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    targets.forEach((t) => io.observe(t));
  }

  /* ============================================================
     5. NAV ACTIVE LINK
     ============================================================ */
  function initActiveNav() {
    const sections = $$("section[id]");
    const links = $$(".nav__link");
    if (!sections.length || !links.length || !("IntersectionObserver" in window)) return;

    const map = new Map();
    links.forEach((l) => {
      const id = l.getAttribute("href").replace("#", "");
      map.set(id, l);
    });

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            links.forEach((l) => l.classList.remove("is-active"));
            const link = map.get(entry.target.id);
            if (link) link.classList.add("is-active");
          }
        });
      },
      { threshold: 0.35, rootMargin: "-72px 0px -50% 0px" }
    );

    sections.forEach((s) => io.observe(s));
  }

  /* ============================================================
     6. COUNTDOWN
     ============================================================ */
  function initCountdown() {
    const daysEl = $("#cdDays");
    const hoursEl = $("#cdHours");
    const minsEl = $("#cdMins");
    const secsEl = $("#cdSecs");
    const titleEl = $("#countdownTitle");
    const subEl = $("#countdownSub");
    const section = $(".countdown");
    if (!daysEl) return;

    const d = CFG.date || { day: 6, month: 12, year: new Date().getFullYear() };
    let celebrated = false;

    function pad(n) { return String(n).padStart(2, "0"); }

    function getTarget() {
      const now = new Date();
      // Try this year first; if passed, use next year
      let target = new Date(now.getFullYear(), d.month - 1, d.day, 0, 0, 0);
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const targetStart = new Date(target.getFullYear(), target.getMonth(), target.getDate());
      if (targetStart < startOfToday) {
        target = new Date(now.getFullYear() + 1, d.month - 1, d.day, 0, 0, 0);
      }
      return target;
    }

    function render() {
      const now = new Date();
      const target = getTarget();
      let diff = target - now;

      // Birthday window: from 00:00 to 23:59 on the birthday
      const isBirthdayNow =
        now.getMonth() + 1 === d.month && now.getDate() === d.day;

      if (isBirthdayNow) {
        daysEl.textContent = "00";
        hoursEl.textContent = "00";
        minsEl.textContent = "00";
        secsEl.textContent = "00";
        if (section) section.classList.add("is-birthday");
        if (titleEl) titleEl.textContent = "It's " + CFG.name + "'s Day! 🎉";
        if (subEl) subEl.textContent = "The wait is over. The cake is ready. The whole world is celebrating.";
        if (!celebrated) {
          celebrated = true;
          fireCelebration();
        }
        return;
      }

      if (diff <= 0) diff = 0;

      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);

      daysEl.textContent = pad(days);
      hoursEl.textContent = pad(hours);
      minsEl.textContent = pad(mins);
      secsEl.textContent = pad(secs);

      if (titleEl) {
        titleEl.textContent = days === 0
          ? "It's almost today!"
          : "Counting down to " + CFG.name + "'s day";
      }
      if (subEl) {
        subEl.textContent = days === 0
          ? "Hours left. Blink and you'll miss it."
          : days === 1
          ? "Tomorrow, the world gets a little brighter."
          : "Every second that ticks is the universe getting ready to celebrate him.";
      }
    }

    render();
    setInterval(render, 1000);
  }

  function fireCelebration() {
    if (window.BirthdayConfetti) {
      window.BirthdayConfetti.rain(200);
      setTimeout(() => window.BirthdayConfetti.cannon(), 600);
      setTimeout(() => window.BirthdayConfetti.rain(120), 1800);
    }
    if (window.BirthdayScene && window.BirthdayScene.celebrate) {
      window.BirthdayScene.celebrate();
    }
    if (window.BirthdayChatbot) {
      setTimeout(() => {
        window.BirthdayChatbot.announce("IT'S TODAY! 🎉🎂 " + (CFG.name || "He") + "'s birthday is HERE! Best. Day. Ever!");
      }, 1200);
    }
  }

  /* ============================================================
     7. WHY — 3D FLIP CARDS
     ============================================================ */
  function initWhyCards() {
    const grid = $("#whyGrid");
    if (!grid) return;

    const qualities = CFG.qualities || [
      { emoji: "⭐", title: "You", body: "Simply being you is more than enough." }
    ];

    qualities.forEach((q, i) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "flip-card";
      card.style.setProperty("--d", i * 0.12 + "s");
      card.setAttribute("aria-label", "Flip card: " + q.title + ". Activate to read more.");
      card.setAttribute("aria-pressed", "false");

      card.innerHTML =
        '<div class="flip-card__inner">' +
          '<div class="flip-card__face flip-card__face--front">' +
            '<span class="flip-card__emoji" aria-hidden="true">' + escapeHtml(q.emoji) + "</span>" +
            '<h3 class="flip-card__title">' + escapeHtml(q.title) + "</h3>" +
            '<span class="flip-card__hint">Tap to flip</span>' +
          "</div>" +
          '<div class="flip-card__face flip-card__face--back">' +
            '<h3 class="flip-card__back-title">' + escapeHtml(q.title) + "</h3>" +
            '<p class="flip-card__body">' + escapeHtml(q.body) + "</p>" +
          "</div>" +
        "</div>";

      card.addEventListener("click", () => {
        const flipped = card.classList.toggle("is-flipped");
        card.setAttribute("aria-pressed", String(flipped));
      });

      grid.appendChild(card);
    });
  }

  /* ============================================================
     8. CAKE + CANDLES
     ============================================================ */
  function initCake() {
    const candlesWrap = $("#cakeCandles");
    const blowBtn = $("#blowBtn");
    const relightBtn = $("#relightBtn");
    const message = $("#cakeMessage");
    const section = $(".cake");
    const sparkles = $("#cakeSparkles");
    if (!candlesWrap || !blowBtn) return;

    const CANDLE_COUNT = 5;
    let blown = false;

    function buildCandles() {
      candlesWrap.innerHTML = "";
      for (let i = 0; i < CANDLE_COUNT; i++) {
        const c = document.createElement("div");
        c.className = "candle";
        c.innerHTML = '<span class="candle__wick"></span><span class="candle__flame"></span>';
        candlesWrap.appendChild(c);
      }
    }

    function lightSparkles() {
      if (!sparkles || prefersReduced) return;
      const rect = candlesWrap.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top;
      for (let i = 0; i < 18; i++) {
        const s = document.createElement("span");
        s.className = "sparkle";
        s.style.left = (Math.random() * 120 - 60) + "px";
        s.style.top = (Math.random() * 30) + "px";
        s.style.setProperty("--tx", (Math.random() * 120 - 60) + "px");
        s.style.setProperty("--ty", (Math.random() * -80 - 20) + "px");
        s.style.animationDelay = (Math.random() * 0.3) + "s";
        sparkles.appendChild(s);
        setTimeout(() => s.remove(), 1400);
      }
    }

    function blowOut() {
      if (blown) return;
      blown = true;

      const candles = $$(".candle", candlesWrap);
      candles.forEach((c, i) => {
        setTimeout(() => c.classList.add("is-out"), i * 110);
      });

      if (section) section.classList.add("is-blown");
      lightSparkles();

      if (window.BirthdayConfetti) {
        const scene = $("#cakeScene");
        const r = scene ? scene.getBoundingClientRect() : null;
        const x = r ? r.left + r.width / 2 : window.innerWidth / 2;
        const y = r ? r.top + 60 : window.innerHeight / 2;
        window.BirthdayConfetti.sparkleBurst(x, y, 40);
        setTimeout(() => window.BirthdayConfetti.burst(x, y, 110), 350);
        setTimeout(() => window.BirthdayConfetti.rain(100), 900);
      }

      if (window.BirthdayScene && window.BirthdayScene.celebrate) {
        window.BirthdayScene.celebrate();
      }

      const msgs = [
        "✨ Wish granted. The candles are out, but the magic? Still burning.",
        "🎉 Nailed it. " + (CFG.name || "He") + ", whatever you just wished for — hold tight. It's coming.",
        "🌙 Three breaths of pure birthday magic. Consider your wish delivered straight to the universe.",
        "🔥 Candles: defeated. Smile: undefeated. Best wisher ever? Certified."
      ];
      if (message) message.textContent = msgs[Math.floor(Math.random() * msgs.length)];

      blowBtn.hidden = true;
      if (relightBtn) relightBtn.hidden = false;

      if (window.BirthdayChatbot) {
        setTimeout(() => {
          window.BirthdayChatbot.announce("Did you see that?! " + (CFG.name || "He") + " just blew out ALL the candles. Legend. Absolute legend. 🎂🔥");
        }, 1500);
      }
    }

    function relight() {
      blown = false;
      buildCandles();
      if (section) section.classList.remove("is-blown");
      if (message) message.textContent = "Fresh candles, fresh wish. Give it another go — the universe is listening.";
      blowBtn.hidden = false;
      if (relightBtn) relightBtn.hidden = true;
    }

    buildCandles();
    blowBtn.addEventListener("click", blowOut);
    if (relightBtn) relightBtn.addEventListener("click", relight);

    // Keyboard: pressing "b" while cake section in view blows (fun easter egg)
    document.addEventListener("keydown", (e) => {
      if (e.key.toLowerCase() === "b" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea") return;
        const rect = section ? section.getBoundingClientRect() : null;
        if (rect && rect.top < window.innerHeight * 0.7 && rect.bottom > 0) {
          blowOut();
        }
      }
    });
  }

  /* ============================================================
     9. TIMELINE
     ============================================================ */
  function initTimeline() {
    const wrap = $("#timeline");
    if (!wrap) return;

    const memories = CFG.memories || [];
    memories.forEach((m) => {
      const item = document.createElement("article");
      item.className = "timeline__item";
      item.innerHTML =
        '<span class="timeline__year">' + escapeHtml(m.year) + "</span>" +
        '<h3 class="timeline__title">' + escapeHtml(m.title) + "</h3>" +
        '<p class="timeline__text">' + escapeHtml(m.text) + "</p>";
      wrap.appendChild(item);
    });
  }

  /* ============================================================
     10. GALLERY & LIGHTBOX
     ============================================================ */
  function safeMediaUrl(src) {
    if (!src) return "";
    try {
      return encodeURI(decodeURI(src));
    } catch (e) {
      return encodeURI(src);
    }
  }

  function captionFromFilename(src) {
    const base = String(src || "").split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
    const clean = base.replace(/[_-]+/g, " ").trim();
    return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : "";
  }

  function normalizeMediaItem(entry, index) {
    const raw = typeof entry === "string" ? { src: entry } : (entry || {});
    const src = raw.src || "";
    const isVideo = raw.type === "video" || /\.(mp4|webm|ogg|mov)$/i.test(src);
    const fallbackCaption = isVideo
      ? captionFromFilename(src) || "Video memory with " + (CFG.name || "him")
      : "Memory #" + (index + 1) + " with " + (CFG.name || "him");
    return {
      src: safeMediaUrl(src),
      isVideo: isVideo,
      caption: raw.caption || fallbackCaption,
      alt: raw.alt || raw.caption || fallbackCaption,
      position: raw.position || "center center"
    };
  }

  function createGalleryLightbox(items) {
    const box = $("#galleryLightbox");
    const stage = $("#lightboxStage");
    const captionEl = $("#lightboxCaption");
    const countEl = $("#lightboxCount");
    const closeBtn = $("#lightboxClose");
    const prevBtn = $("#lightboxPrev");
    const nextBtn = $("#lightboxNext");
    if (!box || !stage) return null;

    let activeIndex = 0;
    let lastTrigger = null;

    function clearStage() {
      const vid = stage.querySelector("video");
      if (vid) {
        vid.pause();
        vid.removeAttribute("src");
        vid.load();
      }
      stage.innerHTML = "";
    }

    function render(index) {
      activeIndex = (index + items.length) % items.length;
      const item = items[activeIndex];
      clearStage();

      if (item.isVideo) {
        const video = document.createElement("video");
        video.src = item.src;
        video.controls = true;
        video.autoplay = true;
        video.playsInline = true;
        video.preload = "auto";
        video.setAttribute("aria-label", item.caption);
        video.addEventListener("play", bgmPauseForVideo);
        video.addEventListener("playing", bgmPauseForVideo);
        video.addEventListener("pause", bgmResumeIfWanted);
        video.addEventListener("ended", bgmResumeIfWanted);
        stage.appendChild(video);
        bgmPauseForVideo();
      } else {
        const img = document.createElement("img");
        img.src = item.src;
        img.alt = item.alt;
        img.decoding = "async";
        stage.appendChild(img);
        bgmResumeIfWanted();
      }

      if (captionEl) captionEl.textContent = item.caption;
      if (countEl) countEl.textContent = (activeIndex + 1) + " / " + items.length;
    }

    function open(index, trigger) {
      lastTrigger = trigger || document.activeElement;
      box.hidden = false;
      document.body.style.overflow = "hidden";
      render(index);
      if (closeBtn) closeBtn.focus();
    }

    function close() {
      if (box.hidden) return;
      clearStage();
      box.hidden = true;
      document.body.style.overflow = "";
      bgmResumeIfWanted();
      if (lastTrigger && typeof lastTrigger.focus === "function" && document.body.contains(lastTrigger)) {
        lastTrigger.focus();
      }
    }

    if (closeBtn) closeBtn.addEventListener("click", close);
    if (prevBtn) prevBtn.addEventListener("click", () => render(activeIndex - 1));
    if (nextBtn) nextBtn.addEventListener("click", () => render(activeIndex + 1));

    $$("[data-lightbox-close]", box).forEach((el) => {
      el.addEventListener("click", close);
    });

    document.addEventListener("keydown", (e) => {
      if (box.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        render(activeIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        render(activeIndex + 1);
      } else if (e.key === "Tab") {
        const focusables = $$("button:not([disabled]), video[controls]", box);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    return { open: open };
  }

  function initGallery() {
    const grid = $("#galleryGrid");
    const sub = $("#gallerySub");
    if (!grid) return;

    const rawPhotos = CFG.photos || [];
    const placeholders = [
      { emoji: "📸", text: "That laugh nobody can copy" },
      { emoji: "🏃", text: "The adventures we never planned" },
      { emoji: "😂", text: "Inside jokes that still hurt" },
      { emoji: "💪", text: "Every challenge you crushed" },
      { emoji: "🌅", text: "Ordinary days that felt golden" },
      { emoji: "🏆", text: "Proof that legends walk among us" }
    ];

    if (rawPhotos.length > 0) {
      if (sub) sub.textContent = "Real moments, real laughs, and memories worth keeping forever. Tap any frame to view full size.";
      const items = rawPhotos.map(normalizeMediaItem);
      const lightbox = createGalleryLightbox(items);

      items.forEach((item, i) => {
        const tile = document.createElement("figure");
        tile.className = "gallery__tile gallery__tile--media" + (item.isVideo ? " gallery__tile--video" : "");
        tile.style.setProperty("--d", (i % 3) * 0.08 + "s");

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "gallery__media";
        btn.setAttribute("aria-label", (item.isVideo ? "Play video: " : "Open photo: ") + item.caption);

        if (item.isVideo) {
          const vid = document.createElement("video");
          vid.src = item.src + "#t=0.8";
          vid.muted = true;
          vid.playsInline = true;
          vid.preload = "metadata";
          vid.setAttribute("aria-hidden", "true");
          btn.appendChild(vid);

          const badge = document.createElement("span");
          badge.className = "gallery__badge";
          badge.setAttribute("aria-hidden", "true");
          badge.textContent = "🎬 Video";
          btn.appendChild(badge);

          const play = document.createElement("span");
          play.className = "gallery__play";
          play.setAttribute("aria-hidden", "true");
          play.textContent = "▶";
          btn.appendChild(play);
        } else {
          const img = document.createElement("img");
          img.src = item.src;
          img.alt = item.alt;
          img.loading = "lazy";
          img.decoding = "async";
          img.style.objectPosition = item.position;
          btn.appendChild(img);

          const zoom = document.createElement("span");
          zoom.className = "gallery__zoom";
          zoom.setAttribute("aria-hidden", "true");
          zoom.textContent = "⤢";
          btn.appendChild(zoom);
        }

        const caption = document.createElement("figcaption");
        caption.className = "gallery__caption";
        caption.textContent = item.caption;

        if (lightbox) {
          tile.addEventListener("click", (e) => {
            if (e.target.closest("button") === btn || !e.target.closest("button")) {
              lightbox.open(i, btn);
            }
          });
        }

        tile.appendChild(btn);
        tile.appendChild(caption);
        grid.appendChild(tile);
      });
    } else {
      placeholders.forEach((p, i) => {
        const tile = document.createElement("figure");
        tile.className = "gallery__tile";
        tile.style.setProperty("--d", i * 0.07 + "s");
        tile.innerHTML =
          '<div class="gallery__placeholder">' +
            '<span class="gallery__placeholder-emoji" aria-hidden="true">' + p.emoji + "</span>" +
            '<figcaption class="gallery__placeholder-text">' + escapeHtml(p.text) + "</figcaption>" +
          "</div>";
        grid.appendChild(tile);
      });
    }
  }

  /* ============================================================
     11. WISH WALL
     ============================================================ */
  function initWishWall() {
    const form = $("#wishForm");
    const grid = $("#wishWallGrid");
    const status = $("#wishWallStatus");
    const nameInput = $("#wishName");
    const textInput = $("#wishText");
    const countEl = $("#wishCount");
    const nameError = $("#wishNameError");
    const textError = $("#wishTextError");
    const submitBtn = $("#wishSubmit");
    if (!form || !grid) return;

    const STORAGE_KEY = "birthday_wishes_v1";
    const SEED_WISHES = [
      { name: "Your Brother", emoji: "❤️", text: "Not a wish — a promise. I'll be here every single birthday, right by your side. Love you more than words.", ts: Date.now() - 86400000 * 3 },
      { name: "The Whole Family", emoji: "🎉", text: "Happy Birthday! May this year bring you everything you've been working for and a little bit of magic besides.", ts: Date.now() - 86400000 * 2 },
      { name: "A Secret Well-Wisher", emoji: "🌟", text: "Whoever you become next year, you'll be great at it. That's just how you're built.", ts: Date.now() - 86400000 }
    ];

    let selectedEmoji = "🎉";

    function loadWishes() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (e) { /* corrupted storage — fall through to seed */ }
      return SEED_WISHES.slice();
    }

    function saveWishes(list) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      } catch (e) { /* private mode — in-memory only */ }
    }

    let wishes = loadWishes();

    function timeAgo(ts) {
      const s = Math.floor((Date.now() - ts) / 1000);
      if (s < 60) return "just now";
      if (s < 3600) return Math.floor(s / 60) + "m ago";
      if (s < 86400) return Math.floor(s / 3600) + "h ago";
      return Math.floor(s / 86400) + "d ago";
    }

    function renderWishes() {
      grid.innerHTML = "";
      if (!wishes.length) {
        grid.innerHTML = '<div class="wishwall__empty">No wishes yet — be the first to pin one!</div>';
        return;
      }
      wishes.slice().reverse().forEach((w, i) => {
        const card = document.createElement("article");
        card.className = "wish-card";
        card.style.animationDelay = Math.min(i * 0.05, 0.4) + "s";
        card.innerHTML =
          '<span class="wish-card__pin" aria-hidden="true"></span>' +
          '<div class="wish-card__emoji" aria-hidden="true">' + escapeHtml(w.emoji || "🎉") + "</div>" +
          '<p class="wish-card__text">' + escapeHtml(w.text) + "</p>" +
          '<div class="wish-card__meta">' +
            '<span class="wish-card__name">' + escapeHtml(w.name) + "</span>" +
            "<span>" + escapeHtml(timeAgo(w.ts)) + "</span>" +
          "</div>";
        grid.appendChild(card);
      });
    }

    // Emoji picker (radiogroup keyboard support)
    const picker = $(".emoji-picker", form);
    if (picker) {
      const btns = $$(".emoji-btn", picker);
      function selectEmoji(btn) {
        btns.forEach((b) => {
          b.classList.remove("is-selected");
          b.setAttribute("aria-checked", "false");
          b.tabIndex = -1;
        });
        btn.classList.add("is-selected");
        btn.setAttribute("aria-checked", "true");
        btn.tabIndex = 0;
        selectedEmoji = btn.dataset.emoji || "🎉";
      }

      btns.forEach((btn, idx) => {
        btn.addEventListener("click", () => selectEmoji(btn));
        btn.addEventListener("keydown", (e) => {
          let next = null;
          if (e.key === "ArrowRight" || e.key === "ArrowDown") next = btns[(idx + 1) % btns.length];
          if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = btns[(idx - 1 + btns.length) % btns.length];
          if (e.key === " " || e.key === "Enter") { e.preventDefault(); selectEmoji(btn); return; }
          if (next) { e.preventDefault(); selectEmoji(next); next.focus(); }
        });
      });
    }

    // Char counter
    if (textInput && countEl) {
      textInput.addEventListener("input", () => {
        countEl.textContent = textInput.value.length + " / 280";
      });
    }

    // Validation + submit
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let valid = true;

      const name = (nameInput.value || "").trim();
      const text = (textInput.value || "").trim();

      if (nameError) nameError.textContent = "";
      if (textError) textError.textContent = "";
      nameInput.classList.remove("is-invalid");
      textInput.classList.remove("is-invalid");

      if (!name) {
        valid = false;
        nameInput.classList.add("is-invalid");
        if (nameError) nameError.textContent = "Tell us who's leaving this wish.";
        nameInput.focus();
      } else if (name.length > 40) {
        valid = false;
        nameInput.classList.add("is-invalid");
        if (nameError) nameError.textContent = "Keep the name under 40 characters.";
      }

      if (!text) {
        valid = false;
        textInput.classList.add("is-invalid");
        if (textError) textError.textContent = "A wish needs a few words — give him something to smile at.";
        if (valid === false && name) textInput.focus();
      } else if (text.length > 280) {
        valid = false;
        textInput.classList.add("is-invalid");
        if (textError) textError.textContent = "Keep it under 280 characters.";
      }

      if (!valid) return;

      // Simulated save with loading state
      submitBtn.disabled = true;
      const original = submitBtn.innerHTML;
      submitBtn.innerHTML = '<span class="btn__icon" aria-hidden="true">⏳</span> Pinning…';
      if (status) status.textContent = "";

      setTimeout(() => {
        wishes.push({ name: name, emoji: selectedEmoji, text: text, ts: Date.now() });
        saveWishes(wishes);
        renderWishes();

        form.reset();
        textInput.value = "";
        if (countEl) countEl.textContent = "0 / 280";
        // reset emoji to first
        if (picker) {
          const first = $(".emoji-btn", picker);
          if (first) {
            $$(".emoji-btn", picker).forEach((b) => {
              b.classList.remove("is-selected");
              b.setAttribute("aria-checked", "false");
              b.tabIndex = -1;
            });
            first.classList.add("is-selected");
            first.setAttribute("aria-checked", "true");
            first.tabIndex = 0;
            selectedEmoji = first.dataset.emoji || "🎉";
          }
        }

        submitBtn.disabled = false;
        submitBtn.innerHTML = original;

        if (status) {
          status.textContent = "Pinned! Your wish just made " + (CFG.name || "him") + "'s day a little brighter. ✨";
          setTimeout(() => { if (status.textContent.indexOf("Pinned") === 0) status.textContent = ""; }, 6000);
        }

        // celebrate the new wish
        if (window.BirthdayConfetti) {
          const r = submitBtn.getBoundingClientRect();
          window.BirthdayConfetti.burst(r.left + r.width / 2, r.top, 60);
        }

        // focus the new first card for keyboard users
        const firstCard = grid.querySelector(".wish-card");
        if (firstCard) {
          firstCard.setAttribute("tabindex", "-1");
          firstCard.focus({ preventScroll: true });
        }
      }, 650);
    });

    renderWishes();
  }

  /* ============================================================
     12. FOOTER AGE
     ============================================================ */
  function initFooterAge() {
    const el = $("#footerAge");
    if (!el || !CFG.date) return;
    const now = new Date();
    let age = now.getFullYear() - CFG.date.year;
    const had = now.getMonth() + 1 > CFG.date.month ||
      (now.getMonth() + 1 === CFG.date.month && now.getDate() >= CFG.date.day);
    if (!had) age -= 1;
    if (age > 0) el.textContent = "Celebrating year " + (age + 1);
  }

  /* ============================================================
     13. HERO CTA SMOOTH FOCUS
     ============================================================ */
  function initHeroCta() {
    $$('.hero__cta a[href^="#"]').forEach((a) => {
      a.addEventListener("click", (e) => {
        const id = a.getAttribute("href").slice(1);
        const target = document.getElementById(id);
        if (!target) return;
        // native smooth scroll via CSS; move focus for a11y
        setTimeout(() => {
          target.setAttribute("tabindex", "-1");
          target.focus({ preventScroll: true });
        }, prefersReduced ? 0 : 650);
      });
    });
  }

  /* ============================================================
     13.5 BACKGROUND BIRTHDAY MUSIC
     ============================================================ */
  const BGM = {
    el: null,
    userWantsMusic: false,
    videoIsPlaying: false,
    started: false
  };

  function initBGM() {
    BGM.el = $("#bgm");
    const btn = $("#bgmToggle");
    if (!BGM.el || !btn) return;

    BGM.el.volume = 0.4;

    function syncToggle() {
      const icon = $("#bgmIcon");
      const label = $("#bgmLabel");
      const playing = !BGM.el.paused;
      btn.classList.toggle("is-playing", playing);
      btn.setAttribute("aria-pressed", String(playing));
      if (icon) icon.textContent = playing ? "♫" : "♪";
      if (label) label.textContent = playing ? "Playing" : "Music";
    }

    function tryStart() {
      if (BGM.videoIsPlaying) return;
      const p = BGM.el.play();
      if (p && p.then) {
        p.then(() => {
          BGM.userWantsMusic = true;
          BGM.started = true;
          syncToggle();
        }).catch(() => {});
      } else {
        BGM.userWantsMusic = true;
        BGM.started = true;
        syncToggle();
      }
    }

    tryStart();

    // Autoplay policies pause audio until first user gesture; start smoothly on first tap/key
    const kick = (e) => {
      if (e.target && e.target.closest && e.target.closest("#bgmToggle")) return;
      if (!BGM.started && !BGM.videoIsPlaying) tryStart();
      if (BGM.started) {
        document.removeEventListener("pointerdown", kick);
        document.removeEventListener("keydown", kick);
      }
    };
    document.addEventListener("pointerdown", kick, { passive: true });
    document.addEventListener("keydown", kick, { passive: true });

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (BGM.el.paused) {
        BGM.userWantsMusic = true;
        BGM.started = true;
        if (!BGM.videoIsPlaying) {
          BGM.el.play().then(syncToggle).catch(() => {});
        } else {
          syncToggle();
        }
      } else {
        BGM.userWantsMusic = false;
        BGM.started = true;
        BGM.el.pause();
        syncToggle();
      }
    });

    BGM.el.addEventListener("play", syncToggle);
    BGM.el.addEventListener("pause", syncToggle);
  }

  function bgmPauseForVideo() {
    BGM.videoIsPlaying = true;
    if (BGM.el && !BGM.el.paused) BGM.el.pause();
  }

  function bgmResumeIfWanted() {
    BGM.videoIsPlaying = false;
    if (BGM.el && BGM.userWantsMusic && BGM.el.paused) {
      BGM.el.play().catch(() => {});
    }
  }

  /* ============================================================
     14. BIRTHDAY BURST ON LOAD (only on the day)
     ============================================================ */
  function initBirthdayGreeting() {
    if (!CFG.date) return;
    const now = new Date();
    const isDay = now.getMonth() + 1 === CFG.date.month && now.getDate() === CFG.date.day;
    if (!isDay) return;

    setTimeout(() => {
      if (window.BirthdayConfetti) {
        window.BirthdayConfetti.rain(160);
        setTimeout(() => window.BirthdayConfetti.cannon(), 500);
      }
    }, 1500);
  }

  /* ============================================================
     15. UTIL — HTML escape
     ============================================================ */
  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ============================================================
     BOOT
     ============================================================ */
  function boot() {
    bindConfig();
    initScrollChrome();
    initNav();
    initWhyCards();
    initCake();
    initTimeline();
    initGallery();
    initWishWall();
    initCountdown();
    initFooterAge();
    initHeroCta();
    initBirthdayGreeting();
    initBGM();
    // reveal must run AFTER dynamic content is injected
    initReveal();
    initActiveNav();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
