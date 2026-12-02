/* ============================================================
   Bittu — The Birthday Buddy Chatbot
   Local, rule-based, zero APIs. Knows the birthday boy by name.
   ============================================================ */
(function () {
  "use strict";

  const panel = document.getElementById("chatPanel");
  const fab = document.getElementById("chatFab");
  const closeBtn = document.getElementById("chatClose");
  const messagesEl = document.getElementById("chatMessages");
  const suggestionsEl = document.getElementById("chatSuggestions");
  const form = document.getElementById("chatForm");
  const input = document.getElementById("chatInput");
  const badge = document.getElementById("chatBadge");

  if (!panel || !fab || !messagesEl) return;

  const CFG = window.BIRTHDAY_CONFIG || { name: "Buddy", nickname: "buddy", birthdayFacts: [], jokes: [] };
  const NAME = CFG.name || "Buddy";
  const NICK = CFG.nickname || "buddy";

  let isOpen = false;
  let factIndex = 0;
  let jokeIndex = 0;
  let greeted = false;
  let lastUserMsg = "";

  // ---------- helpers ----------
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function scrollBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function addMessage(text, who) {
    const msg = el("div", "chat-msg chat-msg--" + who, text);
    messagesEl.appendChild(msg);
    scrollBottom();
    return msg;
  }

  function showTyping() {
    const t = el("div", "chat-msg--typing");
    t.setAttribute("aria-hidden", "true");
    t.appendChild(el("span", "typing-dot"));
    t.appendChild(el("span", "typing-dot"));
    t.appendChild(el("span", "typing-dot"));
    messagesEl.appendChild(t);
    scrollBottom();
    return t;
  }

  function botSay(text, delay) {
    const typing = showTyping();
    const wait = delay || Math.min(1400, 500 + text.length * 12);
    setTimeout(() => {
      typing.remove();
      addMessage(text, "bot");
    }, prefersReduced() ? 150 : wait);
  }

  function prefersReduced() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function setSuggestions(list) {
    suggestionsEl.innerHTML = "";
    if (!list || !list.length) return;
    list.forEach((s) => {
      const label = typeof s === "string" ? s : s.label;
      if (!label) return;
      const chip = el("button", "suggestion-chip", label);
      chip.type = "button";
      chip.addEventListener("click", () => {
        handleUserMessage(label);
      });
      suggestionsEl.appendChild(chip);
    });
  }

  function showBadge(n) {
    if (!badge) return;
    badge.hidden = false;
    badge.textContent = n;
  }
  function hideBadge() {
    if (badge) badge.hidden = true;
  }

  // ---------- open / close ----------
  function open() {
    isOpen = true;
    panel.hidden = false;
    fab.setAttribute("aria-expanded", "true");
    hideBadge();
    input.focus();
    if (!greeted) {
      greeted = true;
      botSay(
        `Hey there! I'm Bittu 🤖 — ${NAME}'s official birthday buddy. Today's all about him. Want a fun fact, a joke, or should I tell you why he's awesome?`,
        700
      );
      setSuggestions([
        { label: "Tell me a joke 😂" },
        { label: "Birthday facts 🎂" },
        { label: "Why is he special? ❤️" },
        { label: "How old is he? 🎈" }
      ]);
    }
  }

  function close() {
    isOpen = false;
    panel.hidden = true;
    fab.setAttribute("aria-expanded", "false");
    fab.focus();
  }

  fab.addEventListener("click", () => (isOpen ? close() : open()));
  closeBtn.addEventListener("click", close);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen) close();
  });

  // Close chat when tapping outside on mobile
  document.addEventListener("pointerdown", (e) => {
    if (!isOpen) return;
    if (!panel.contains(e.target) && !fab.contains(e.target)) {
      // only close if it's a real outside tap (not a drag)
      if (e.target === document.body || document.body.contains(e.target)) {
        // keep open — too aggressive. Just leave it.
      }
    }
  });

  // ---------- knowledge base ----------
  function containsAny(text, words) {
    return words.some((w) => text.includes(w));
  }

  function getAge() {
    const d = CFG.date || { day: 6, month: 12, year: new Date().getFullYear() };
    const today = new Date();
    let age = today.getFullYear() - d.year;
    const hadBirthday =
      today.getMonth() + 1 > d.month ||
      (today.getMonth() + 1 === d.month && today.getDate() >= d.day);
    if (!hadBirthday) age -= 1;
    return Math.max(age, 0);
  }

  function daysUntilBirthday() {
    const d = CFG.date || { day: 6, month: 12, year: new Date().getFullYear() };
    const now = new Date();
    const next = new Date(now.getFullYear(), d.month - 1, d.day);
    if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
      next.setFullYear(next.getFullYear() + 1);
    }
    // If today IS the birthday
    if (now.getMonth() + 1 === d.month && now.getDate() === d.day) return 0;
    return Math.ceil((next - now) / 86400000);
  }

  function isBirthdayToday() {
    const d = CFG.date || { day: 6, month: 12, year: new Date().getFullYear() };
    const now = new Date();
    return now.getMonth() + 1 === d.month && now.getDate() === d.day;
  }

  // ---------- intents ----------
  function respond(text) {
    const t = text.toLowerCase().trim();
    lastUserMsg = text;

    // Greetings
    if (containsAny(t, ["hi", "hello", "hey", "yo ", "namaste", "hola", "sup"])) {
      const replies = [
        `Hey hey! 👋 You made it to ${NAME}'s birthday zone. Grab a virtual cupcake and stay a while.`,
        `Hellooo! 🎉 I'm Bittu. ${NAME} said to tell you his party just got better because you're here.`,
        `Hi there, friend! Ready to celebrate the best ${NICK} in the world?`
      ];
      return { text: replies[Math.floor(Math.random() * replies.length)], chips: ["Tell me a joke 😂", "Birthday facts 🎂", "Make a wish ✨"] };
    }

    // Jokes
    if (containsAny(t, ["joke", "funny", "laugh", "humor", "comedy"])) {
      const j = (CFG.jokes && CFG.jokes.length) ? CFG.jokes[jokeIndex++ % CFG.jokes.length] : "Why don't scientists trust atoms? Because they make up everything!";
      return { text: j, chips: ["Another one! 😆", "Birthday facts 🎂", "Tell me about him ❤️"] };
    }

    // Facts
    if (containsAny(t, ["fact", "trivia", "did you know", "birthday facts", "science"])) {
      const f = (CFG.birthdayFacts && CFG.birthdayFacts.length) ? CFG.birthdayFacts[factIndex++ % CFG.birthdayFacts.length] : "December babies are statistically the rarest. Science says he's one of a kind.";
      return { text: f, chips: ["More! 🔬", "How old is he? 🎈", "Tell me a joke 😂"] };
    }

    // Age
    if (containsAny(t, ["how old", "age", "turning", "old is", "older"])) {
      if (isBirthdayToday()) {
        return { text: `He's turning ${getAge()} TODAY! 🎂 Zero days left. This is not a drill — send cake immediately!`, chips: ["Make a wish ✨", "Tell me a joke 😂"] };
      }
      const days = daysUntilBirthday();
      return { text: `He's ${getAge()} and turning ${getAge() + 1} in just ${days} day${days === 1 ? "" : "s"}! 🎈 The countdown is real.`, chips: ["Make a wish ✨", "Birthday facts 🎂"] };
    }

    // Why special / about him
    if (containsAny(t, ["special", "about him", "tell me about", "who is", "why him", "love", "awesome", "great"])) {
      return {
        text: `Oh, you want the real story? ${NAME} isn't just family — he's my brother. The kind who shows up, who makes ordinary days feel like adventures, who loves harder than anyone I know. If kindness had a face, it'd be his. ❤️`,
        chips: ["That's beautiful 🥹", "Make a wish ✨", "Tell me a joke 😂"]
      };
    }

    // Wish / happy birthday
    if (containsAny(t, ["happy birthday", "hbd", "wish", "birthday wish", "many happy", "returns of the day"])) {
      if (window.BirthdayConfetti) {
        window.BirthdayConfetti.rain(80);
      }
      return {
        text: `That wish just went straight to his heart! 🎊 I've already pinned it to the sky above his cake. He's going to love it. Want to leave one on the Wish Wall too?`,
        chips: ["Take me to the Wish Wall 📌", "Tell me a joke 😂"]
      };
    }

    // Wish wall
    if (containsAny(t, ["wish wall", "wall", "leave a wish", "pin"])) {
      close();
      setTimeout(() => {
        const target = document.getElementById("wishwall");
        if (target) target.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth" });
        setTimeout(() => {
          const nameField = document.getElementById("wishName");
          if (nameField) nameField.focus();
        }, 700);
      }, 350);
      return { text: "Taking you there now! Write something he'll never forget. I'll be right here. 📌", chips: [] };
    }

    // Cake
    if (containsAny(t, ["cake", "candle", "blow", "wishing cake", "make a wish"])) {
      close();
      setTimeout(() => {
        const target = document.getElementById("cake");
        if (target) target.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth" });
      }, 350);
      return { text: "Cake time! 🎂 Hit that big button and blow out the candles. Make it count!", chips: [] };
    }

    // Countdown
    if (containsAny(t, ["countdown", "how many days", "when", "time left", "left"])) {
      const days = daysUntilBirthday();
      if (days === 0) {
        return { text: "IT'S TODAY! 🎉 No countdown needed — the celebration is already happening. Go blow those candles!", chips: ["Take me to the cake 🎂"] };
      }
      return { text: `Just ${days} day${days === 1 ? "" : "s"} until the big day! 🗓️ The whole universe is warming up.`, chips: ["Birthday facts 🎂", "Tell me a joke 😂"] };
    }

    // Name / who are you
    if (containsAny(t, ["your name", "who are you", "what are you", "about you", "bittu"])) {
      return { text: "I'm Bittu 🤖 — part robot, part party animal, 100% here for the cake. My one job today is making sure " + NAME + "'s birthday feels as legendary as he is.", chips: ["Tell me about him ❤️", "Birthday facts 🎂"] };
    }

    // Music / song
    if (containsAny(t, ["song", "music", "play", "sing"])) {
      return { text: "🎵 *clears throat* 🎵 Happy birthday to you… wait, you have to sing the next part. I'm a text bot, my singing is terrible. But the sentiment? Immaculate. 🎶", chips: ["Tell me a joke 😂", "Birthday facts 🎂"] };
    }

    // Thank you
    if (containsAny(t, ["thank", "thanks", "appreciate", "nice", "cool", "awesome site"])) {
      return { text: "Anytime! That's literally what I'm here for. Now go make " + NAME + "'s day even brighter. 🌟", chips: ["Make a wish ✨", "Tell me a joke 😂"] };
    }

    // Love
    if (containsAny(t, ["love him", "i love", "brother", "nephew", "family"])) {
      return { text: "That bond right there? Unbreakable. He's lucky to have someone who loves him like that — and honestly? He'd move mountains for you too. That's just who he is. ❤️", chips: ["Make a wish ✨", "Tell me about him ❤️"] };
    }

    // Party / celebrate
    if (containsAny(t, ["party", "celebrate", "celebration", "fun"])) {
      return { text: "PARTY MODE: ENGAGED 🎊🎉 Imagine confetti everywhere, cake in both hands, and zero responsibilities. That's the energy today. Want me to fire the confetti cannons?", chips: ["YES, confetti! 🎊", "Make a wish ✨"] };
    }

    // Confetti
    if (containsAny(t, ["confetti", "yes", "fire", "cannon"])) {
      if (window.BirthdayConfetti) {
        window.BirthdayConfetti.cannon();
        window.BirthdayConfetti.rain(120);
      }
      return { text: "FIRE IN THE HOLE! 🎊🎊🎊 Consider the confetti deployed. If " + NAME + " isn't grinning right now, check the cake — the smile might be hiding there.", chips: ["Another one! 🎊", "Tell me a joke 😂"] };
    }

    // Bye
    if (containsAny(t, ["bye", "goodbye", "see you", "later", "gtg", "cya"])) {
      return { text: "Bye bye! 👋 Remember: today, we celebrate the one and only " + NAME + ". Come back anytime — the cake doesn't expire. 🎂", chips: [] };
    }

    // Help
    if (containsAny(t, ["help", "what can you", "options", "menu", "commands"])) {
      return {
        text: "I can tell jokes 🎤, share birthday facts 🎂, spill the tea on why " + NAME + " is amazing ❤️, check the countdown ⏰, fire confetti 🎊, or send you to the cake & Wish Wall. What sounds good?",
        chips: ["Tell me a joke 😂", "Birthday facts 🎂", "Confetti! 🎊", "How old is he? 🎈"]
      };
    }

    // Fallback — warm, on-brand, not broken
    const fallbacks = [
      `Hmm, that's a new one for my circuits! 🤔 But while I think, remember: today is all about ${NAME}. Try asking me for a joke, a fact, or why he's the best.`,
      `I'm just a little birthday bot 🤖 but I know this much: ${NAME} deserves the biggest celebration. Ask me about jokes, facts, or the countdown!`,
      `Beep boop… my joke database didn't catch that 😅 But hey — want to hear something funny, something smart, or something heartfelt about ${NAME}?`
    ];
    return {
      text: fallbacks[Math.floor(Math.random() * fallbacks.length)],
      chips: ["Tell me a joke 😂", "Birthday facts 🎂", "Tell me about him ❤️", "Help 💡"]
    };
  }

  // ---------- user message flow ----------
  function handleUserMessage(text) {
    text = (text || "").trim();
    if (!text) return;

    addMessage(text, "user");
    input.value = "";
    setSuggestions([]);

    const result = respond(text);
    botSay(result.text);
    setTimeout(() => setSuggestions(result.chips), 200);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    handleUserMessage(input.value);
  });

  // First-visit nudge badge after 6s if never opened
  setTimeout(() => {
    if (!isOpen && !greeted) showBadge(1);
  }, 6000);

  // Expose for main.js to greet on birthday
  window.BirthdayChatbot = {
    announce(text) {
      if (!greeted) return;
      botSay(text, 300);
    },
    isOpen() { return isOpen; }
  };
})();
