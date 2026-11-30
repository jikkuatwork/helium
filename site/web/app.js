/* Helium — helium.zyt.app. No dependencies, no build step. */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const darkMQ = matchMedia("(prefers-color-scheme: dark)");

  const fmt = (t) => {
    t = Math.max(0, Math.floor(t + 1e-6));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  };

  /* ---------- announcer ---------- */

  const announcer = document.createElement("div");
  announcer.className = "visually-hidden";
  announcer.setAttribute("aria-live", "polite");
  document.body.appendChild(announcer);
  const announce = (msg) => {
    announcer.textContent = "";
    setTimeout(() => (announcer.textContent = msg), 30);
  };

  /* ---------- theme ---------- */

  const THEME_KEY = "helium-theme";
  const THEME_COLORS = { light: "#eef0f3", dark: "#0b0f19" };
  const themeBtn = $("#theme-btn");
  const themeIcon = { light: "#i-sun", dark: "#i-moon", system: "#i-system" };

  const readTheme = () => {
    try {
      const t = localStorage.getItem(THEME_KEY);
      return t === "light" || t === "dark" ? t : "system";
    } catch {
      return "system";
    }
  };

  const applyTheme = (choice, save) => {
    if (choice === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", choice);
    if (save) {
      try {
        if (choice === "system") localStorage.removeItem(THEME_KEY);
        else localStorage.setItem(THEME_KEY, choice);
      } catch {}
    }
    $$('meta[name="theme-color"]').forEach((m) => {
      const own = (m.getAttribute("media") || "").includes("dark") ? "dark" : "light";
      m.setAttribute("content", THEME_COLORS[choice === "system" ? own : choice]);
    });
    $$("[data-theme-choice]").forEach((b) =>
      b.setAttribute("aria-checked", String(b.dataset.themeChoice === choice))
    );
    if (themeBtn) {
      themeBtn.querySelector("use").setAttribute("href", themeIcon[choice]);
      themeBtn.setAttribute("aria-label", `Theme: ${choice}`);
      themeBtn.title = `Theme: ${choice}`;
    }
    document.dispatchEvent(new CustomEvent("themechange"));
  };
  applyTheme(readTheme(), false);
  darkMQ.addEventListener?.("change", () => document.dispatchEvent(new CustomEvent("themechange")));

  /* ---------- menus ---------- */

  const menus = [];
  const closeMenus = (except) => menus.forEach((m) => m !== except && m.close(false));

  const makeMenu = (btn) => {
    const panel = document.getElementById(btn.getAttribute("aria-controls"));
    if (!panel) return;
    const items = () => $$('[role^="menuitem"]', panel);
    const m = {
      open() {
        closeMenus(m);
        panel.hidden = false;
        btn.setAttribute("aria-expanded", "true");
        const checked = items().find((i) => i.getAttribute("aria-checked") === "true");
        (checked || items()[0])?.focus();
      },
      close(returnFocus) {
        if (panel.hidden) return;
        panel.hidden = true;
        btn.setAttribute("aria-expanded", "false");
        if (returnFocus) btn.focus();
      },
      panel,
      btn,
    };
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      panel.hidden ? m.open() : m.close(false);
    });
    panel.addEventListener("keydown", (e) => {
      const list = items();
      const i = list.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = list.length;
        list[(i + (e.key === "ArrowDown" ? 1 : -1) + n) % n].focus();
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        list[e.key === "Home" ? 0 : list.length - 1].focus();
      } else if (e.key === "Tab") {
        m.close(false);
      }
    });
    panel.addEventListener("click", (e) => {
      const item = e.target.closest('[role^="menuitem"]');
      if (!item) return;
      if (item.dataset.themeChoice) {
        applyTheme(item.dataset.themeChoice, true);
        announce(`Theme set to ${item.dataset.themeChoice}`);
      }
      m.close(!item.getAttribute("href"));
    });
    menus.push(m);
  };
  $$('[aria-haspopup="menu"]').forEach(makeMenu);
  document.addEventListener("click", (e) => {
    menus.forEach((m) => {
      if (!m.panel.hidden && !m.panel.contains(e.target)) m.close(false);
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const open = menus.find((m) => !m.panel.hidden);
    if (open) open.close(true);
  });
  window.addEventListener("resize", () => closeMenus(), { passive: true });

  /* ---------- copy ---------- */

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {}
      ta.remove();
      return ok;
    }
  };

  const codeText = (el) => {
    const clone = el.cloneNode(true);
    $$(".ps", clone).forEach((n) => n.remove());
    return clone.textContent.replace(/\s+$/, "");
  };

  document.addEventListener("click", async (e) => {
    const btn = e.target.closest(".copy");
    if (!btn) return;
    let text = btn.dataset.copy;
    const from = btn.dataset.copyFrom;
    if (from === "active-panel") {
      const panel = $$(".tabpanel", btn.closest(".term")).find((p) => !p.hidden);
      text = panel && codeText(panel);
    } else if (from) {
      const el = document.getElementById(from);
      text = el && codeText(el);
    }
    if (!text) return;
    const ok = await copyText(text);
    const label = $(".copy-label", btn);
    clearTimeout(btn._t);
    if (ok) {
      btn.classList.add("is-done");
      if (label) label.textContent = "Copied";
      announce("Copied to the clipboard");
    } else {
      if (label) label.textContent = "Select";
      announce("Copy failed. Select the text and copy it by hand.");
    }
    btn._t = setTimeout(() => {
      btn.classList.remove("is-done");
      if (label) label.textContent = "Copy";
    }, 1800);
  });

  /* Commands that are wider than their box scroll sideways; fade the cut edge. */
  const clipCheck = (el) => {
    const clipped = el.scrollWidth > el.clientWidth + 1;
    el.classList.toggle("is-clipped", clipped);
    el.classList.toggle("is-end", clipped && el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
  };
  $$(".cmd code").forEach((el) => {
    clipCheck(el);
    el.addEventListener("scroll", () => clipCheck(el), { passive: true });
    new ResizeObserver(() => clipCheck(el)).observe(el);
  });

  /* ---------- one audio element for the whole page ---------- */

  const audio = new Audio();
  audio.preload = "none";
  let owner = null;
  let raf = 0;

  const tick = () => {
    raf = 0;
    if (!owner) return;
    owner.onTick?.(audio.currentTime);
    if (!audio.paused) raf = requestAnimationFrame(tick);
  };
  const startTick = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const player = {
    get owner() {
      return owner;
    },
    playing(o) {
      return owner === o && !audio.paused;
    },
    play(o, at) {
      if (owner && owner !== o) {
        const prev = owner;
        owner = null;
        audio.pause();
        prev.onState?.(false);
        prev.onRelease?.(o);
      }
      const src = new URL(o.src, location.href).href;
      if (audio.src !== src) {
        audio.src = src;
        audio.load();
      }
      owner = o;
      if (typeof at === "number") {
        const seek = () => {
          try {
            audio.currentTime = at;
          } catch {}
        };
        if (audio.readyState >= 1) seek();
        else audio.addEventListener("loadedmetadata", seek, { once: true });
      }
      o.onState?.(true);
      const p = audio.play();
      if (p && p.catch)
        p.catch((err) => {
          if (owner !== o) return;
          o.onState?.(false);
          if (err && err.name !== "AbortError") announce("The audio could not play. Check your connection and try again.");
        });
      setSession(o);
      startTick();
    },
    pause(o) {
      if (owner === o) audio.pause();
    },
    seek(o, t) {
      if (owner !== o) return this.play(o, t);
      try {
        audio.currentTime = t;
      } catch {}
      o.onTick?.(t);
    },
  };

  audio.addEventListener("play", () => {
    owner?.onState?.(true);
    startTick();
  });
  audio.addEventListener("pause", () => {
    if (!owner) return;
    owner.onState?.(false);
    owner.onTick?.(audio.currentTime);
  });
  audio.addEventListener("ended", () => {
    const o = owner;
    if (!o) return;
    o.onTick?.(audio.duration || o.duration || 0);
    o.onState?.(false);
    o.onEnd?.();
  });
  audio.addEventListener("error", () => {
    if (!owner) return;
    owner.onState?.(false);
    announce("The audio could not load. Check your connection and try again.");
  });

  const setSession = (o) => {
    if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: o.title || "Helium",
        artist: "Helium",
        album: o.album || "helium.zyt.app",
        artwork: [{ src: "/icon-512.png", sizes: "512x512", type: "image/png" }],
      });
      navigator.mediaSession.setActionHandler("play", () => owner && player.play(owner));
      navigator.mediaSession.setActionHandler("pause", () => owner && player.pause(owner));
      navigator.mediaSession.setActionHandler("nexttrack", o.next ? () => o.next() : null);
      navigator.mediaSession.setActionHandler("previoustrack", o.prev ? () => o.prev() : null);
    } catch {}
  };

  /* ---------- waveform drawing ---------- */

  const SVGNS = "http://www.w3.org/2000/svg";
  const wavePath = (peaks, h) => {
    let d = "";
    peaks.forEach((p, i) => {
      const bh = Math.max(1.2, p * (h - 2));
      const y = (h - bh) / 2;
      d += `M${i * 2 + 0.3} ${y.toFixed(2)}h1.4v${bh.toFixed(2)}h-1.4Z`;
    });
    return d;
  };
  const waveSVG = (peaks, h, cls) => {
    const svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("viewBox", `0 0 ${peaks.length * 2} ${h}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", cls);
    const path = document.createElementNS(SVGNS, "path");
    path.setAttribute("d", wavePath(peaks, h));
    path.setAttribute("fill", "currentColor");
    svg.appendChild(path);
    return svg;
  };
  const parsePeaks = (s) => (s || "").split(",").map(Number).filter((n) => !Number.isNaN(n));

  /* ---------- hero: spectrum + transcript ---------- */

  const hero = (() => {
    const btn = $("#hero-play");
    const canvas = $("#spectrum");
    if (!btn || !canvas) return null;
    const time = $("#hero-time");
    const spans = $$("#spoken span").map((el) => {
      const [a, b] = el.dataset.t.split(" ").map(Number);
      return { el, a, b };
    });
    const duration = Number(btn.dataset.duration) || 10.75;
    let bands = null;
    let bandsPromise = null;
    const loadBands = () =>
      (bandsPromise ||= fetch("/data/hero-bands.json")
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => (bands = j))
        .catch(() => null));

    const o = {
      src: btn.dataset.src,
      duration,
      title: "Heart reads the introduction",
      album: "Helium",
      t: 0,
      onState(on) {
        btn.setAttribute("aria-pressed", String(on));
        btn.setAttribute("aria-label", on ? "Pause" : "Play Heart reading the introduction");
        spectrum.wake();
      },
      onTick(t) {
        o.t = t;
        time.textContent = `${fmt(t)} / ${fmt(duration)}`;
        spans.forEach((s) => {
          const done = t >= s.b;
          const now = !done && t >= s.a;
          s.el.classList.toggle("is-done", done);
          s.el.classList.toggle("is-now", now);
          s.el.style.setProperty("--p", now ? ((t - s.a) / (s.b - s.a)).toFixed(3) : "0");
        });
      },
      onEnd() {
        o.ended = true;
      },
      onRelease() {
        o.t = 0;
        o.ended = false;
        time.textContent = `0:00 / ${fmt(duration)}`;
        spans.forEach((s) => {
          s.el.classList.remove("is-done", "is-now");
          s.el.style.setProperty("--p", "0");
        });
      },
    };

    btn.addEventListener("click", () => {
      if (player.playing(o)) return player.pause(o);
      loadBands();
      if (o.ended || player.owner !== o) {
        o.ended = false;
        spans.forEach((s) => s.el.classList.remove("is-done", "is-now"));
        player.play(o, 0);
      } else player.play(o);
    });

    /* Spectrum: helium's visible lines, 395–735 nm. Speech bands map onto
       the strong lines from red (low) to violet (high). */
    const MIN = 395;
    const MAX = 735;
    const LINES = [
      [402.6, 0.1, -1], [412.1, 0.06, -1], [414.4, 0.05, -1], [438.8, 0.08, -1], [443.8, 0.05, -1],
      [447.1, 0.72, 6], [471.3, 0.42, 5], [492.2, 0.38, 4], [501.6, 0.64, 3], [504.8, 0.08, -1],
      [587.6, 1.0, 2], [667.8, 0.76, 1], [706.5, 0.58, 0], [728.1, 0.16, -1],
    ].map(([w, base, band], i) => ({ w, base, band, cur: base * 0.5, phase: i * 1.7, rgb: wlRGB(w) }));

    function wlRGB(w) {
      let r = 0, g = 0, b = 0;
      if (w < 440) { r = -(w - 440) / 60; b = 1; }
      else if (w < 490) { g = (w - 440) / 50; b = 1; }
      else if (w < 510) { g = 1; b = -(w - 510) / 20; }
      else if (w < 580) { r = (w - 510) / 70; g = 1; }
      else if (w < 645) { r = 1; g = -(w - 645) / 65; }
      else { r = 1; }
      let f = 1;
      if (w < 420) f = 0.3 + (0.7 * (w - 380)) / 40;
      else if (w > 700) f = 0.3 + (0.7 * (780 - w)) / 80;
      const c = (v) => Math.round(255 * Math.pow(v * f, 0.8));
      return [c(r), c(g), c(b)];
    }

    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, dpr = 1, base = null, visible = true, running = 0, last = 0;

    const buildBase = () => {
      base = document.createElement("canvas");
      base.width = W;
      base.height = H;
      const b = base.getContext("2d");
      const g = b.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#05070d");
      g.addColorStop(0.5, "#0a0e19");
      g.addColorStop(1, "#05070d");
      b.fillStyle = g;
      b.fillRect(0, 0, W, H);
      // a faint photographic-plate grain
      const img = b.getImageData(0, 0, W, H);
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < img.data.length; i += 4) {
        const n = (rnd() - 0.5) * 7;
        img.data[i] += n;
        img.data[i + 1] += n;
        img.data[i + 2] += n;
      }
      b.putImageData(img, 0, 0);
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(r.width * dpr));
      const h = Math.max(1, Math.round(r.height * dpr));
      if (w === W && h === H) return;
      W = canvas.width = w;
      H = canvas.height = h;
      buildBase();
      draw(performance.now());
    };

    const frameBands = (t) => {
      if (!bands) return null;
      const f = Math.min(bands.frames.length - 1, Math.max(0, Math.floor(t * bands.fps)));
      return bands.frames[f];
    };

    const draw = (now) => {
      if (!W) return;
      const playing = player.playing(o);
      const dt = Math.min(0.1, (now - (last || now)) / 1000);
      last = now;
      const secs = now / 1000;
      const fb = playing ? frameBands(audio.currentTime) : null;
      const overall = fb ? fb.reduce((a, b) => a + b, 0) / fb.length : 0;
      let busy = false;

      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(base, 0, 0);
      ctx.globalCompositeOperation = "lighter";

      for (const L of LINES) {
        let target;
        if (playing) {
          const e = fb ? (L.band >= 0 ? fb[L.band] : overall) : 0.35 + 0.3 * Math.sin(secs * 9 + L.phase);
          target = L.band >= 0 ? L.base * (0.2 + 1.35 * e) : L.base * (0.4 + 3.2 * e);
        } else {
          const shimmer = reduced.matches ? 0 : 0.06 * Math.sin(secs * 1.3 + L.phase) + 0.03 * Math.sin(secs * 7.1 + L.phase * 3);
          target = L.base * (0.46 + shimmer);
        }
        const k = 1 - Math.exp(-dt * (target > L.cur ? 30 : 9));
        L.cur += (target - L.cur) * (dt ? k : 1);
        if (Math.abs(target - L.cur) > 0.004) busy = true;

        const v = Math.max(0, Math.min(1.25, L.cur));
        const x = ((L.w - MIN) / (MAX - MIN)) * W;
        const [r, g, b] = L.rgb;

        // halo
        const hw = (10 + 70 * v) * dpr;
        const halo = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
        halo.addColorStop(0, `rgba(${r},${g},${b},0)`);
        halo.addColorStop(0.5, `rgba(${r},${g},${b},${(0.24 * v).toFixed(3)})`);
        halo.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = halo;
        ctx.fillRect(x - hw, 0, hw * 2, H);

        // core, whitening as it brightens
        const cw = Math.max(1, (1.1 + 2.2 * v) * dpr);
        const hot = Math.min(1, Math.max(0, v - 0.55) * 1.4);
        const cr = Math.round(r + (255 - r) * hot);
        const cg = Math.round(g + (255 - g) * hot);
        const cb = Math.round(b + (255 - b) * hot);
        ctx.fillStyle = `rgba(${cr},${cg},${cb},${Math.min(1, 0.35 + 0.75 * v).toFixed(3)})`;
        ctx.fillRect(x - cw / 2, 0, cw, H);
      }

      // the slit's soft top and bottom edges
      ctx.globalCompositeOperation = "source-over";
      const edge = ctx.createLinearGradient(0, 0, 0, H);
      edge.addColorStop(0, "rgba(5,7,13,0.92)");
      edge.addColorStop(0.16, "rgba(5,7,13,0)");
      edge.addColorStop(0.84, "rgba(5,7,13,0)");
      edge.addColorStop(1, "rgba(5,7,13,0.92)");
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, W, H);
      return busy || playing || !reduced.matches;
    };

    const loop = (now) => {
      running = 0;
      if (!visible || document.hidden) return;
      if (draw(now)) running = requestAnimationFrame(loop);
    };
    const spectrum = {
      wake() {
        if (!running && visible && !document.hidden) running = requestAnimationFrame(loop);
      },
    };

    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) spectrum.wake();
    }).observe(canvas);
    document.addEventListener("visibilitychange", () => spectrum.wake());
    reduced.addEventListener?.("change", () => spectrum.wake());
    resize();
    spectrum.wake();
    // Once the page has settled, fetch the band data and buffer the clip,
    // so pressing play starts at once.
    (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(() => {
      loadBands();
      if (!player.owner && !audio.getAttribute("src")) {
        audio.preload = "auto";
        audio.src = new URL(o.src, location.href).href;
      }
    });
    return o;
  })();

  /* ---------- voices ---------- */

  (() => {
    const rows = $$(".voice");
    if (!rows.length) return;
    const dockPlay = $("#dock-play");
    const dockCmd = $("#dock-cmd");
    const dockStatus = $("#dock-status");
    const dockCopy = $("#dock-copy");
    const playAll = $("#play-all");
    let current = 0;
    let all = false;

    const sample = (name) => `Hi, I'm ${name}. Every word you hear was generated on-device, by Helium.`;
    const voices = rows.map((el, i) => {
      const d = el.dataset;
      const wave = $(".wave", el);
      const peaks = parsePeaks(d.peaks);
      wave.append(waveSVG(peaks, 24, "bg"), waveSVG(peaks, 24, "fg"));
      const v = {
        el,
        i,
        id: d.id,
        name: d.name,
        desc: d.desc,
        accent: d.accent,
        gender: d.gender,
        src: d.src,
        duration: Number(d.duration),
        title: d.name,
        album: "Helium voices",
        onState(on) {
          el.setAttribute("aria-pressed", String(on));
          dockPlay.setAttribute("aria-pressed", String(on && current === i));
          dockPlay.setAttribute("aria-label", `${on ? "Pause" : "Play"} ${v.name}`);
          status();
        },
        onTick(t) {
          el.style.setProperty("--p", Math.min(1, t / v.duration).toFixed(4));
        },
        onEnd() {
          el.style.setProperty("--p", "0");
          if (all && i + 1 < voices.length) select(i + 1, true);
          else if (all) setAll(false);
        },
        onRelease(next) {
          el.style.setProperty("--p", "0");
          if (all && !next?.voice) setAll(false);
        },
        voice: true,
        next: () => select(Math.min(voices.length - 1, i + 1), true),
        prev: () => select(Math.max(0, i - 1), true),
      };
      return v;
    });

    const cmdFor = (v) => `helium tts --voice ${v.name.toLowerCase()} "${sample(v.name)}"`;
    const status = () => {
      const v = voices[current];
      const desc = v.desc.toLowerCase();
      dockStatus.textContent = all
        ? `Playing all, ${current + 1} of ${voices.length}: ${v.name}, ${desc}`
        : `${v.name}: ${desc}. ${v.accent} English, ${v.gender}.`;
    };

    const select = (i, autoplay) => {
      const prevEl = voices[current].el;
      voices.forEach((v) => v.el.classList.toggle("is-current", v.i === i));
      current = i;
      const v = voices[i];
      dockCmd.innerHTML = "";
      dockCmd.append(
        "helium tts ",
        Object.assign(document.createElement("span"), { className: "f", textContent: "--voice" }),
        ` ${v.name.toLowerCase()} `,
        Object.assign(document.createElement("span"), { className: "s", textContent: `"${sample(v.name)}"` })
      );
      dockCopy.dataset.copy = cmdFor(v);
      dockCopy.setAttribute("aria-label", `Copy the command for ${v.name}`);
      dockPlay.setAttribute("aria-label", `Play ${v.name}`);
      status();
      if (autoplay) {
        // During "Play all", keep the playing row in view if the last one was.
        if (all && isVisible(prevEl) && !isVisible(v.el)) v.el.scrollIntoView({ block: "nearest", behavior: reduced.matches ? "auto" : "smooth" });
        player.play(v, 0);
      }
    };

    const isVisible = (el) => {
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight - 90;
    };

    const toggle = (i) => {
      const v = voices[i];
      if (player.playing(v)) {
        player.pause(v);
        if (all) setAll(false);
      } else if (player.owner === v && audio.currentTime > 0 && !audio.ended) {
        player.play(v);
      } else {
        select(i, true);
      }
    };

    const setAll = (on) => {
      all = on;
      playAll.setAttribute("aria-pressed", String(on));
      playAll.firstElementChild.textContent = on ? "Stop" : "Play all";
      status();
    };

    rows.forEach((el, i) =>
      el.addEventListener("click", () => {
        if (all && i !== current) return select(i, true);
        toggle(i);
      })
    );
    dockPlay.addEventListener("click", () => toggle(current));
    playAll.addEventListener("click", () => {
      if (all) {
        setAll(false);
        player.pause(voices[current]);
        return;
      }
      setAll(true);
      select(current, true);
    });

    select(0, false);
    voices[0].el.classList.add("is-current");
  })();

  /* ---------- story round trip ---------- */

  (() => {
    const btn = $("#story-play");
    const scrub = $("#story-scrub");
    if (!btn || !scrub) return;
    const time = $("#story-time");
    const duration = Number(btn.dataset.duration) || 14.875;
    const peaks = parsePeaks(scrub.dataset.peaks);
    scrub.append(waveSVG(peaks, 40, "bg"), waveSVG(peaks, 40, "fg"));
    const head = document.createElement("span");
    head.className = "head";
    scrub.appendChild(head);
    let lastSec = -1;

    const o = {
      src: btn.dataset.src,
      duration,
      title: "Fable reads how helium was found",
      album: "Helium",
      onState(on) {
        btn.setAttribute("aria-pressed", String(on));
        btn.setAttribute("aria-label", on ? "Pause" : "Play Fable reading the story");
        scrub.classList.toggle("is-active", on || audio.currentTime > 0);
      },
      onTick(t) {
        const p = Math.min(1, t / duration);
        scrub.style.setProperty("--p", p.toFixed(4));
        time.textContent = `${fmt(t)} / ${fmt(duration)}`;
        const s = Math.round(t);
        if (s !== lastSec) {
          lastSec = s;
          scrub.setAttribute("aria-valuenow", String(s));
          scrub.setAttribute("aria-valuetext", `${s} seconds of ${Math.round(duration)}`);
        }
      },
      onEnd() {
        o.ended = true;
      },
      onRelease() {
        scrub.style.setProperty("--p", "0");
        scrub.classList.remove("is-active");
        time.textContent = `0:00 / ${fmt(duration)}`;
      },
    };

    btn.addEventListener("click", () => {
      if (player.playing(o)) return player.pause(o);
      if (o.ended || player.owner !== o) {
        o.ended = false;
        player.play(o, 0);
      } else player.play(o);
    });

    const seekTo = (x) => {
      const r = scrub.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, (x - r.left) / r.width)) * duration;
      o.ended = false;
      if (player.owner === o) player.seek(o, t);
      else player.play(o, t);
      o.onTick(t);
      scrub.classList.add("is-active");
    };
    let dragging = false;
    scrub.addEventListener("pointerdown", (e) => {
      dragging = true;
      scrub.setPointerCapture(e.pointerId);
      seekTo(e.clientX);
    });
    scrub.addEventListener("pointermove", (e) => dragging && seekTo(e.clientX));
    scrub.addEventListener("pointerup", () => (dragging = false));
    scrub.addEventListener("pointercancel", () => (dragging = false));
    scrub.addEventListener("keydown", (e) => {
      const cur = player.owner === o ? audio.currentTime : 0;
      let t = null;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") t = cur + 1;
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") t = cur - 1;
      else if (e.key === "PageUp") t = cur + 5;
      else if (e.key === "PageDown") t = cur - 5;
      else if (e.key === "Home") t = 0;
      else if (e.key === "End") t = duration - 0.05;
      else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        btn.click();
        return;
      }
      if (t === null) return;
      e.preventDefault();
      t = Math.min(duration - 0.05, Math.max(0, t));
      o.ended = false;
      if (player.owner === o) player.seek(o, t);
      else player.play(o, t);
    });
  })();

  /* ---------- tabs ---------- */

  $$('[role="tablist"]').forEach((list) => {
    const tabs = $$('[role="tab"]', list);
    const activate = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => activate(t));
      t.addEventListener("keydown", (e) => {
        let j = null;
        if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") j = 0;
        else if (e.key === "End") j = tabs.length - 1;
        if (j === null) return;
        e.preventDefault();
        activate(tabs[j], true);
      });
    });
  });

  /* ---------- nav: border once scrolled, current section ---------- */

  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("is-stuck", scrollY > 4);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const links = $$(".links a");
  const sections = links.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
  const seen = new Map();
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => seen.set(e.target.id, e.isIntersecting ? e.intersectionRect.height : 0));
      let best = null;
      let max = 0;
      seen.forEach((h, id) => {
        if (h > max) {
          max = h;
          best = id;
        }
      });
      links.forEach((a) => {
        if (a.hash.slice(1) === best) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    },
    { rootMargin: "-64px 0px -35% 0px", threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] }
  );
  sections.forEach((s) => spy.observe(s));

  /* ---------- offline shell ---------- */

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  }
})();
