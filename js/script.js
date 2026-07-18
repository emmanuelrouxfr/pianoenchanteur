/* ============================================================
   CLAIR-OBSCUR — script principal
   ============================================================ */
(function () {
  "use strict";

  /* ---------------------------------------------------------
     1) GÉNÉRATION DU CLAVIER (une octave, panneau vertical)
     --------------------------------------------------------- */
  const NOTE_NAMES = ["C", "D", "E", "F", "G", "A", "B"];
  const BLACK_AFTER = { C: true, D: true, E: false, F: true, G: true, A: true, B: false };
  const OCTAVE = 4;

  // Une octave = 7 touches blanches. On associe une section à 4 d'entre elles,
  // régulièrement espacées ; les 3 autres restent de simples notes jouables.
  const NAV_SECTIONS = [
    { index: 0, id: "accueil", label: "Accueil" },
    { index: 2, id: "musique", label: "Musiques & Vidéos" },
    { index: 4, id: "textes",  label: "Textes & Partitions" },
    { index: 6, id: "contact", label: "Contact & Bio" }
  ];

  const WHITE_KEY_HEIGHT = 56; // px, doit correspondre à .key { height } en CSS
  const NAV_KEY_HEIGHT = 76;   // px, doit correspondre à .key--nav { height } en CSS
  const KEY_GAP = 3;           // px, doit correspondre à .key { margin-bottom } en CSS
  const BLACK_KEY_HEIGHT = 34; // px, doit correspondre à .key--black { height } en CSS

  function generateKeyboard() {
    const keyboard = document.getElementById("keyboard");
    if (!keyboard) return;
    keyboard.innerHTML = "";

    const navByIndex = {};
    NAV_SECTIONS.forEach((s) => { navByIndex[s.index] = s; });

    let cumulativeHeight = 0;

    for (let i = 0; i < NOTE_NAMES.length; i++) {
      const noteLetter = NOTE_NAMES[i];
      const noteName = noteLetter + OCTAVE;
      const nav = navByIndex[i];
      const thisHeight = nav ? NAV_KEY_HEIGHT : WHITE_KEY_HEIGHT;

      const key = document.createElement(nav ? "a" : "button");
      key.className = "key" + (nav ? " key--nav" : "");
      if (nav) {
        key.href = "#" + nav.id;
        key.dataset.section = nav.id;
      } else {
        key.type = "button";
      }
      key.setAttribute("role", "listitem");
      key.setAttribute("aria-label", nav ? nav.label : "Jouer la note " + noteName);
      key.dataset.note = noteName;

      if (nav) {
        const label = document.createElement("span");
        label.className = "key__label";
        label.textContent = nav.label;
        const arrow = document.createElement("span");
        arrow.className = "key__arrow";
        arrow.textContent = "→";
        arrow.setAttribute("aria-hidden", "true");
        key.appendChild(label);
        key.appendChild(arrow);
      } else {
        const note = document.createElement("span");
        note.className = "key__note";
        note.textContent = noteName;
        key.appendChild(note);
      }

      keyboard.appendChild(key);

      // touche noire superposée à la jonction avec la touche suivante
      if (BLACK_AFTER[noteLetter] && i < NOTE_NAMES.length - 1) {
        const black = document.createElement("button");
        black.type = "button";
        black.className = "key key--black";
        const top = cumulativeHeight + thisHeight - BLACK_KEY_HEIGHT / 2;
        black.style.top = top + "px";
        black.dataset.note = noteLetter + "#" + OCTAVE;
        black.setAttribute("aria-label", "Jouer la note " + noteLetter + " dièse " + OCTAVE);
        keyboard.appendChild(black);
      }

      cumulativeHeight += thisHeight + KEY_GAP;
    }
  }

  /* ---------------------------------------------------------
     2) SYNTHÈSE SONORE DOUCE (Web Audio) au survol / clic
     --------------------------------------------------------- */
  const NOTE_FREQ = {
    C: 261.63, "C#": 277.18, D: 293.66, "D#": 311.13, E: 329.63,
    F: 349.23, "F#": 369.99, G: 392.0, "G#": 415.3, A: 440.0,
    "A#": 466.16, B: 493.88
  };

  let audioCtx = null;
  function getAudioContext() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    return audioCtx;
  }

  function frequencyFor(noteName) {
    const match = noteName.match(/^([A-G]#?)(\d)$/);
    if (!match) return 440;
    const [, letter, octaveStr] = match;
    const base = NOTE_FREQ[letter] || 440;
    const octave = parseInt(octaveStr, 10);
    return base * Math.pow(2, octave - 4);
  }

  function playNote(noteName) {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();

    const freq = frequencyFor(noteName);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.15);
  }

  function attachKeySounds() {
    const keyboard = document.getElementById("keyboard");
    if (!keyboard) return;
    keyboard.addEventListener("pointerdown", (e) => {
      const key = e.target.closest(".key");
      if (key && key.dataset.note) playNote(key.dataset.note);
    });
    keyboard.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const key = e.target.closest(".key");
      if (key && key.dataset.note) playNote(key.dataset.note);
    });
  }

  /* ---------------------------------------------------------
     3) MISE EN AVANT DE LA TOUCHE ACTIVE SELON LA SECTION VISIBLE
     --------------------------------------------------------- */
  function attachScrollSpy() {
    const sections = ["accueil", "musique", "textes", "contact"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    const navKeys = Array.from(document.querySelectorAll(".key--nav"));

    if (!("IntersectionObserver" in window) || sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navKeys.forEach((k) => {
            const active = k.dataset.section === id;
            k.classList.toggle("is-active", active);
            if (active) {
              k.setAttribute("aria-current", "true");
            } else {
              k.removeAttribute("aria-current");
            }
          });
        });
      },
      { rootMargin: "-40% 0px -55% 0px", threshold: 0 }
    );

    sections.forEach((s) => observer.observe(s));
  }

  /* ---------------------------------------------------------
     4) ANIMATION D'ACCUEIL — un pinceau qui peint les touches
     --------------------------------------------------------- */
  function initBrushCanvas() {
    const canvas = document.getElementById("brushCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let width, height, dpr;

    // mots piochés dans la présentation de "Musiques & Vidéos"
    const WORDS = ["ombre", "lumière", "silence", "résonance", "geste", "matière"];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      drawStaticKeys(ctx, width, height);
      return;
    }

    const keyCount = 9;
    const keyWidth = () => width / keyCount;
    const keyTop = () => height * 0.58;
    const keyHeight = () => height * 0.22;

    let strokeProgress = 0; // 0 -> 1
    const duration = 1300; // ms
    let start = null;

    function drawKeysOutline() {
      ctx.save();
      ctx.strokeStyle = "rgba(154,110,55,0.35)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= keyCount; i++) {
        const x = i * keyWidth();
        ctx.beginPath();
        ctx.moveTo(x, keyTop());
        ctx.lineTo(x, keyTop() + keyHeight());
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawBrushFill(progress) {
      const paintedWidth = width * progress;
      const grad = ctx.createLinearGradient(0, 0, paintedWidth, 0);
      grad.addColorStop(0, "rgba(120,100,70,0.02)");
      grad.addColorStop(0.85, "rgba(120,100,70,0.10)");
      grad.addColorStop(1, "rgba(120,100,70,0.22)");
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, keyTop(), paintedWidth, keyHeight());
      ctx.clip();
      ctx.fillStyle = grad;
      ctx.fillRect(0, keyTop(), width, keyHeight());

      // quelques coups de pinceau texturés
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = "rgba(154,110,55,0.4)";
      for (let i = 0; i < 5; i++) {
        const y = keyTop() + (keyHeight() / 5) * i + 6;
        ctx.beginPath();
        ctx.lineWidth = 2 + Math.random() * 2;
        ctx.moveTo(0, y + Math.sin(i) * 4);
        ctx.lineTo(paintedWidth, y + Math.cos(i) * 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawWords(progress) {
      ctx.save();
      ctx.font = "italic 12px 'IBM Plex Mono', monospace";
      ctx.fillStyle = "rgba(40,34,24,0.55)";
      ctx.textBaseline = "middle";
      const visibleCount = Math.floor(progress * keyCount);
      for (let i = 0; i < visibleCount && i < WORDS.length; i++) {
        const x = i * keyWidth() + keyWidth() / 2;
        const y = keyTop() + keyHeight() - 16;
        ctx.save();
        ctx.translate(x, y);
        ctx.textAlign = "center";
        ctx.fillText(WORDS[i], 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    function frame(ts) {
      if (!start) start = ts;
      const elapsed = ts - start;
      strokeProgress = Math.min(1, elapsed / duration);

      ctx.clearRect(0, 0, width, height);
      drawKeysOutline();
      drawBrushFill(strokeProgress);
      drawWords(strokeProgress);

      if (strokeProgress < 1) {
        requestAnimationFrame(frame);
      }
    }
    requestAnimationFrame(frame);
  }

  function drawStaticKeys(ctx, width, height) {
    const keyCount = 9;
    const keyTop = height * 0.58;
    const keyHeight = height * 0.22;
    ctx.strokeStyle = "rgba(154,110,55,0.35)";
    for (let i = 0; i <= keyCount; i++) {
      const x = (width / keyCount) * i;
      ctx.beginPath();
      ctx.moveTo(x, keyTop);
      ctx.lineTo(x, keyTop + keyHeight);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(120,100,70,0.14)";
    ctx.fillRect(0, keyTop, width, keyHeight);
  }

  /* ---------------------------------------------------------
     5) MENU — ouverture / fermeture du panneau vertical
     --------------------------------------------------------- */
  function initMenu() {
    const menuToggle = document.getElementById("menuToggle");
    const navClose = document.getElementById("navClose");
    const nav = document.getElementById("pianoNav");
    const backdrop = document.getElementById("navBackdrop");
    if (!menuToggle || !nav || !backdrop) return;

    let lastFocused = null;

    function getFocusable() {
      return Array.from(
        nav.querySelectorAll('a[href], button:not([disabled])')
      ).filter((el) => el.offsetParent !== null);
    }

    function openMenu() {
      lastFocused = document.activeElement;
      nav.classList.add("is-open");
      backdrop.hidden = false;
      requestAnimationFrame(() => backdrop.classList.add("is-visible"));
      menuToggle.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";

      const focusable = getFocusable();
      if (focusable.length) focusable[0].focus();
    }

    function closeMenu() {
      nav.classList.remove("is-open");
      backdrop.classList.remove("is-visible");
      menuToggle.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
      setTimeout(() => { backdrop.hidden = true; }, 300);
      if (lastFocused) lastFocused.focus();
    }

    function toggleMenu() {
      const isOpen = nav.classList.contains("is-open");
      if (isOpen) closeMenu(); else openMenu();
    }

    menuToggle.addEventListener("click", toggleMenu);
    if (navClose) navClose.addEventListener("click", closeMenu);
    backdrop.addEventListener("click", closeMenu);

    // Ferme le menu quand on choisit une section
    nav.addEventListener("click", (e) => {
      if (e.target.closest(".key--nav")) closeMenu();
    });

    document.addEventListener("keydown", (e) => {
      if (!nav.classList.contains("is-open")) return;

      if (e.key === "Escape") {
        closeMenu();
        return;
      }

      // piège à focus simple : le Tab reste dans le panneau tant qu'il est ouvert
      if (e.key === "Tab") {
        const focusable = getFocusable();
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  /* ---------------------------------------------------------
     6) THÈME CLAIR / SOMBRE
     --------------------------------------------------------- */
  function initTheme() {
    const toggle = document.getElementById("themeToggle");
    const label = document.getElementById("themeToggleLabel");
    if (!toggle) return;

    function apply(theme) {
      if (theme === "dark") {
        document.documentElement.setAttribute("data-theme", "dark");
        toggle.setAttribute("aria-pressed", "true");
        if (label) label.textContent = "Activer le thème clair";
      } else {
        document.documentElement.removeAttribute("data-theme");
        toggle.setAttribute("aria-pressed", "false");
        if (label) label.textContent = "Activer le thème sombre";
      }
    }

    // état déjà posé au chargement par le script inline dans <head>
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    apply(current);

    toggle.addEventListener("click", () => {
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      const next = isDark ? "light" : "dark";
      apply(next);
      try { localStorage.setItem("co-theme", next); } catch (e) {}
    });
  }

  /* ---------------------------------------------------------
     7) E-MAIL VISIBLE MAIS NON MOISSONNABLE
     Adresse reconstruite en JS à partir de fragments, jamais
     présente en clair dans le HTML source.
     --------------------------------------------------------- */
  function initEmailReveal() {
    const btn = document.getElementById("emailReveal");
    const textEl = document.getElementById("emailText");
    if (!btn || !textEl) return;

    // Fragments à adapter : remplacez par votre propre adresse,
    // toujours séparée en morceaux pour déjouer les robots simples.
    const user = ["contact", "claire", "obscur"].join("."); // -> contact.claire.obscur
    const domain = ["clair-obscur", "fr"].join(".");         // -> clair-obscur.fr
    const address = user + "@" + domain;

    let revealed = false;
    btn.addEventListener("click", () => {
      if (!revealed) {
        textEl.textContent = address;
        btn.setAttribute("aria-label", "Adresse e-mail : " + address);
        revealed = true;
      } else {
        window.location.href = "mailto:" + address;
      }
    });
  }

  /* ---------------------------------------------------------
     8) FORMULAIRE DE CONTACT (mail.php, hébergé chez OVH)
     --------------------------------------------------------- */
  function initContactForm() {
    const form = document.getElementById("contactForm");
    const status = document.getElementById("formStatus");
    if (!form || !status) return;

    const ENDPOINT = "mail.php";

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      // piège à robots : si rempli, on ignore silencieusement
      const trap = form.querySelector("#site");
      if (trap && trap.value) return;

      status.textContent = "Envoi en cours…";

      try {
        const response = await fetch(ENDPOINT, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: new FormData(form)
        });
        const data = await response.json();

        if (response.ok && data.ok) {
          status.textContent = "Message envoyé, merci !";
          form.reset();
        } else {
          status.textContent =
            data.error || "L'envoi a échoué. Écrivez-moi directement à l'adresse ci-dessous.";
        }
      } catch (err) {
        status.textContent =
          "L'envoi a échoué. Écrivez-moi directement à l'adresse ci-dessous.";
      }
    });
  }

  /* ---------------------------------------------------------
     9) DIVERS
     --------------------------------------------------------- */
  function setFooterYear() {
    const el = document.getElementById("year");
    if (el) el.textContent = new Date().getFullYear();
  }

  document.addEventListener("DOMContentLoaded", () => {
    generateKeyboard();
    attachKeySounds();
    attachScrollSpy();
    initBrushCanvas();
    initMenu();
    initTheme();
    initEmailReveal();
    initContactForm();
    setFooterYear();
  });
})();
