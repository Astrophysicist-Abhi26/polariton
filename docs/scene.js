/* Polariton: the animations, all plain canvas. Drawings and toy models, not data.
   #meadow  behind the page: a night sky, photon wave packets crossing it, Rydberg atoms with their blockade halos,
            pulsing stars, a stellar spectrum with an error band along the bottom, and a cat that is in two places until you look
   #ring    around the avatar: a ring of pretend atoms that catches a photon, holds it, and gives it back
   #spikes  the bench: a toy model of slow and stored light (electromagnetically induced transparency)
   Everything holds still for prefers-reduced-motion and pauses when the tab is hidden. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s), TAU = Math.PI * 2;
  const still = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const dark = () => {
    const t = document.documentElement.dataset.theme;
    return t ? t === "dark" : !(window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches);
  };
  const ctxOf = (c) => { try { return c && c.getContext ? c.getContext("2d") : null; } catch (e) { return null; } };
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const INK = "#141033", CYAN = "#6fe3ff", ROSE = "#ff7ac6", GOLD = "#ffd166", LIME = "#8df28d", VIOLET = "#9484ff";
  const COLS = [CYAN, ROSE, GOLD, LIME, VIOLET];
  const oval = (g, x, y, a, b, rot, fill, line) => { g.beginPath(); g.ellipse(x, y, a, b, rot || 0, 0, TAU); g.fillStyle = fill; g.fill(); if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke(); } };
  /* A wave under a Gaussian envelope, centred at (x, y), heading along angle a. */
  function packet(g, x, y, a, len, amp, k, phase, col, width) {
    const c = Math.cos(a), s = Math.sin(a);
    g.strokeStyle = col; g.lineWidth = width; g.lineCap = g.lineJoin = "round"; g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const u = (i / 48 - 0.5) * len, w = amp * Math.exp(-(u * u) / (2 * (len / 5.2) * (len / 5.2))) * Math.sin(u * k - phase);
      g[i ? "lineTo" : "moveTo"](x + c * u - s * w, y + s * u + c * w);
    }
    g.stroke();
  }

  // ── the night sky ────────────────────────────────────────────────────────
  const M = { w: 0, h: 0, t: 0, stars: [], photons: [], atoms: [], cat: null, next: 0 };
  function build() {
    const c = $("#meadow"), g = ctxOf(c);
    if (!g) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1), W = (M.w = innerWidth), H = (M.h = innerHeight), wide = W > 860;
    c.width = W * dpr; c.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    M.stars = Array.from({ length: wide ? 110 : 55 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: rnd(0.6, 2.1), p: rnd(0, TAU), big: Math.random() < 0.07 }));
    M.atoms = (wide ? [[0.035, 0.24], [0.965, 0.3], [0.975, 0.66], [0.025, 0.58]] : [[0.94, 0.33], [0.06, 0.55]])
      .map(([x, y], i) => ({ x: x * W, y: y * H, p: rnd(0, TAU), r: (wide ? 30 : 21) * rnd(0.88, 1.15), col: [ROSE, "#ffd9a0", CYAN, "#a9c4ff"][i % 4], star: i % 2 === 1, lit: 0 }));
    M.photons = [];
    M.cat = { x: W * (wide ? 0.07 : 0.14), x2: W * (wide ? 0.2 : 0.42), y: H - 6, s: wide ? 1 : 0.74, seen: 0, pick: 0, wait: rnd(4, 8) };
    for (let i = 0; i < 3; i++) launch(true);
  }
  function launch(anywhere) {
    const fromLeft = Math.random() < 0.5, a = (fromLeft ? 0 : Math.PI) + rnd(-0.28, 0.28);
    M.photons.push({ x: anywhere ? Math.random() * M.w : fromLeft ? -90 : M.w + 90, y: rnd(0.06, 0.8) * M.h, a, v: rnd(70, 125), col: COLS[(Math.random() * 4) | 0], len: rnd(90, 150), amp: rnd(7, 12) });
  }
  function movePhotons(dt) {
    M.next -= dt;
    if (M.next <= 0 && M.photons.length < (M.w > 860 ? 6 : 3)) { launch(false); M.next = rnd(1.4, 3.2); }
    for (const p of M.photons) {
      p.x += Math.cos(p.a) * p.v * dt; p.y += Math.sin(p.a) * p.v * dt;
      for (const q of M.atoms) if (Math.hypot(p.x - q.x, p.y - q.y) < q.r * 1.4) { q.lit = 1; p.x = 1e6; }          // absorbed
    }
    M.photons = M.photons.filter((p) => p.x > -200 && p.x < M.w + 200 && p.y > -100 && p.y < M.h + 100);
    for (const q of M.atoms) q.lit = Math.max(0, q.lit - dt * 0.45);
  }
  /* A star that swells and shrinks, as real ones do: the ripples are its sound waves. */
  function drawPulsar(g, q, calm, d) {
    const y = q.y + Math.sin(M.t * 0.5 + q.p) * 6, beat = Math.sin(M.t * 1.5 + q.p), R = q.r * (0.62 + 0.045 * beat + 0.2 * q.lit);
    g.save(); g.translate(q.x, y);
    for (let k = 3; k; k--) { g.globalAlpha = calm * (0.07 + 0.05 * q.lit); oval(g, 0, 0, R * (1 + k * 0.32), R * (1 + k * 0.32), 0, q.col); }
    g.globalAlpha = calm * 0.5; g.strokeStyle = q.col; g.lineWidth = 1.8;
    for (let k = 0; k < 2; k++) { const u = (M.t * 0.22 + k / 2 + q.p) % 1; g.globalAlpha = calm * 0.45 * (1 - u); g.beginPath(); g.arc(0, 0, R * (1.1 + u * 1.1), 0, TAU); g.stroke(); }
    g.globalAlpha = calm; oval(g, 0, 0, R, R, 0, q.col, 3);
    g.globalAlpha = calm * 0.4; oval(g, -R * 0.3, -R * 0.32, R * 0.32, R * 0.22, -0.6, "#ffffff");
    g.globalAlpha = calm * 0.35; oval(g, R * 0.3, R * 0.16, R * 0.13, R * 0.09, 0, d ? "#6d4a1e" : INK); oval(g, R * 0.12, R * 0.42, R * 0.09, R * 0.06, 0, d ? "#6d4a1e" : INK);
    g.restore();
  }
  function drawAtom(g, q, calm, d) {
    if (q.star) { drawPulsar(g, q, calm, d); return; }
    const y = q.y + Math.sin(M.t * 0.6 + q.p) * 7, R = q.r;
    g.save(); g.translate(q.x, y);
    g.globalAlpha = calm * (0.1 + 0.22 * q.lit); oval(g, 0, 0, R * (1.55 + 0.35 * q.lit), R * (1.55 + 0.35 * q.lit), 0, q.col);      // blockade sphere
    g.globalAlpha = calm * (0.35 + 0.4 * q.lit); g.strokeStyle = q.col; g.lineWidth = 2; g.setLineDash([5, 8]); g.beginPath(); g.arc(0, 0, R * (1.55 + 0.35 * q.lit), 0, TAU); g.stroke(); g.setLineDash([]);
    g.globalAlpha = calm * 0.9; g.strokeStyle = d ? "#e9e6ff" : INK; g.lineWidth = 1.6;
    for (const rot of [0.5 + q.p, -0.7 + q.p]) { g.beginPath(); g.ellipse(0, 0, R * 0.5, R * 0.2, rot, 0, TAU); g.stroke(); }
    oval(g, 0, 0, R * 0.22, R * 0.22, 0, q.col, 3);
    const big = R * (0.8 + 0.45 * q.lit), ang = M.t * (2.2 - q.lit) + q.p;
    g.globalAlpha = calm * 0.7; g.strokeStyle = q.col; g.lineWidth = 2.2; g.beginPath(); g.arc(0, 0, big, 0, TAU); g.stroke();
    g.globalAlpha = calm; oval(g, Math.cos(ang) * big, Math.sin(ang) * big, 5.4, 5.4, 0, GOLD, 2.6);
    g.restore();
  }
  /* A made-up stellar spectrum: a smooth continuum with absorption lines, a fit, and its error band. */
  const LINES = [[0.09, 0.55, 0.007], [0.17, 0.3, 0.004], [0.31, 0.82, 0.009], [0.36, 0.25, 0.004], [0.52, 0.45, 0.006], [0.63, 0.7, 0.008], [0.71, 0.22, 0.004], [0.86, 0.5, 0.006]];
  const flux = (u) => 1 - 0.18 * (u - 0.45) * (u - 0.45) - LINES.reduce((a, [at, depth, w]) => a + depth * Math.exp(-((u - at) ** 2) / (2 * w * w)), 0) * 0.8;
  function drawSpectrum(g, calm) {
    const W = M.w, base = M.h - 14, tall = M.w > 860 ? 62 : 40, n = Math.min(360, (W / 4) | 0);
    const y = (u, off) => base - tall * (flux(u) + off);
    const sig = (u) => 0.06 + 0.05 * Math.abs(Math.sin(u * 9 + M.t * 0.35));
    g.globalAlpha = 0.16 * calm; g.fillStyle = VIOLET; g.beginPath();
    for (let i = 0; i <= n; i++) g[i ? "lineTo" : "moveTo"]((i / n) * W, y(i / n, sig(i / n)));
    for (let i = n; i >= 0; i--) g.lineTo((i / n) * W, y(i / n, -sig(i / n)));
    g.closePath(); g.fill();
    g.globalAlpha = 0.6 * calm; g.strokeStyle = VIOLET; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= n; i++) g[i ? "lineTo" : "moveTo"]((i / n) * W, y(i / n, 0));
    g.stroke();
    g.globalAlpha = 0.75 * calm; g.fillStyle = GOLD;
    for (let i = 3; i < n; i += 9) g.fillRect((i / n) * W - 1.5, y(i / n, 0.045 * Math.sin(i * 12.9898) * Math.cos(i * 4.1)) - 1.5, 3, 3);
  }
  /* The cat: two faint copies until it is looked at, then one solid cat. */
  function drawCatAt(g, x, y, s, alpha, dir, asleep) {
    g.save(); g.globalAlpha = alpha; g.translate(x, y); g.scale(s * dir, s); g.lineCap = g.lineJoin = "round";
    const fur = "#b9a7ff", p = (d, fill, line) => { const q = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(q); } g.lineWidth = line || 3.4; g.strokeStyle = INK; g.stroke(q); };
    const sw = Math.sin(M.t * 2.1) * 7;
    g.lineWidth = 13; g.strokeStyle = INK; g.beginPath(); g.moveTo(-24, -14); g.bezierCurveTo(-48, -12, -52, -40, -40 + sw, -52); g.stroke();
    g.lineWidth = 7; g.strokeStyle = fur; g.stroke();
    p("M-28 0C-34 -26 -18 -42 4 -40C24 -38 30 -20 28 0Z", fur);
    p("M4 -38L2 -66L18 -54C24 -56 30 -56 36 -54L50 -68L50 -40C50 -24 40 -18 28 -18C14 -18 4 -26 4 -38Z", fur);
    if (asleep) { g.lineWidth = 2.6; g.strokeStyle = INK; for (const ex of [18, 38]) { g.beginPath(); g.arc(ex, -40, 4.5, 0.2, Math.PI - 0.2); g.stroke(); } }
    else for (const ex of [18, 38]) { oval(g, ex, -39, 4.4, 5.4, 0, INK); oval(g, ex + 1.4, -41, 1.5, 1.5, 0, "#fff"); }
    oval(g, 28, -30, 2.8, 2.2, 0, ROSE);
    g.lineWidth = 1.5; g.strokeStyle = dark() ? "#e9e6ff" : INK; for (const q of [-1, 1]) for (const k of [-3, 3]) { g.beginPath(); g.moveTo(28 + q * 10, -28 + k * 0.4); g.lineTo(28 + q * 27, -28 + k * 1.8); g.stroke(); }
    p("M-14 0C-14 -8 -2 -8 -2 0M10 0C10 -8 22 -8 22 0", null, 3);
    g.restore();
  }
  function moveCat(c, dt) {
    if (c.seen > 0) { c.seen -= dt; if (c.seen <= 0) c.wait = rnd(5, 10); return; }
    c.wait -= dt;
    if (c.wait <= 0) look();
  }
  function look() { const c = M.cat; if (!c || c.seen > 0) return; c.pick = Math.random() < 0.5 ? 0 : 1; c.seen = rnd(3, 4.5); }
  function drawCat(g, calm) {
    const c = M.cat;
    if (!c) return;
    if (c.seen > 0 || still()) { drawCatAt(g, c.pick ? c.x2 : c.x, c.y, c.s, calm, c.pick ? -1 : 1, false); return; }
    const flick = 0.12 * Math.sin(M.t * 5);
    drawCatAt(g, c.x, c.y, c.s, calm * (0.34 + flick), 1, false); drawCatAt(g, c.x2, c.y, c.s, calm * (0.34 - flick), -1, true);
  }
  function drawSky(dt) {
    const g = ctxOf($("#meadow")), W = M.w, H = M.h;
    if (!g || !W) return;
    const d = dark(), calm = (W > 860 ? 1 : 0.8) * Math.max(0.4, 1 - Math.max(0, scrollY - H * 0.35) / (H * 0.7));          // quieter behind the lists
    M.t += dt; g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = "round";
    for (const s of M.stars) {
      const a = (d ? 0.8 : 0.3) * (0.45 + 0.55 * Math.sin(M.t * 1.2 + s.p)) * calm;
      if (a < 0.05) continue;
      g.globalAlpha = a; oval(g, s.x, s.y, s.r, s.r, 0, d ? "#fff5e6" : "#4a3bc0");
      if (s.big) { g.strokeStyle = d ? "#fff5e6" : "#4a3bc0"; g.lineWidth = 1; g.beginPath(); g.moveTo(s.x - 7, s.y); g.lineTo(s.x + 7, s.y); g.moveTo(s.x, s.y - 7); g.lineTo(s.x, s.y + 7); g.stroke(); }
    }
    if (dt && !still()) { movePhotons(dt); moveCat(M.cat, dt); }
    drawSpectrum(g, calm);
    for (const p of M.photons) { g.globalAlpha = (d ? 0.62 : 0.5) * calm; packet(g, p.x, p.y, p.a, p.len, p.amp, 0.22, M.t * 9, p.col, 2.6); }
    for (const q of M.atoms) drawAtom(g, q, calm * (d ? 1 : 0.75), d);
    drawCat(g, calm);
    g.globalAlpha = 1;
  }
  function flash(x, y, n) {
    if (still()) return;
    for (let i = 0; i < n && M.photons.length < 16; i++) M.photons.push({ x, y, a: (i * TAU) / n, v: rnd(180, 260), col: COLS[i % 4], len: 70, amp: 8 });
  }

  // ── the avatar: tap for a one-liner, goggles included ────────────────────
  const QUIPS = ["This star is 5,760 K, give or take my error bar.", "Slow light, fast coffee.", "Error bars first, bragging later.", "Stored a photon. Lost a pen.",
    "I asked a star its temperature. It gave me a distribution.", "Blockade: one excitation at a time. Same with my to-do list.", "My prior says you should apply. Broadly.", "Dark state: calm, stable, emits nothing.",
    "Any questions? The posterior has plenty.", "Please do not observe the cat.", "Metal-poor star, idea-rich student.", "Transparent, given the right control field.",
    "Trained on spectra, tested on deadlines.", "I sent one walker down every road at once."];
  let quip = -1;
  function sayNext() { const el = $("#quip"); if (!el) return; quip = quip < 0 ? new Date().getDate() % QUIPS.length : (quip + 1) % QUIPS.length; el.textContent = QUIPS[quip]; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
  function avatar() {
    const b = $("#portrait");
    sayNext();
    if (!b) return;
    // the drawing goes inline so its goggles can be dropped by a tap; without a connection the plain picture stays
    try { fetch("avirup.svg").then((r) => r.text()).then((x) => { if (/^<svg /.test(x)) b.innerHTML = x; }).catch(() => {}); } catch (e) { /* the picture stays */ }
    let off;
    b.addEventListener("click", () => {
      const svg = b.querySelector("svg"), r = b.getBoundingClientRect();
      if (svg) { svg.classList.add("cool"); clearTimeout(off); off = setTimeout(() => svg.classList.remove("cool"), 2600); }
      sayNext(); flash(r.left + r.width / 2, r.top + r.height / 2, 8);
    });
  }

  // ── the ring of atoms around the portrait: write, hold, read ─────────────
  const NA = 26, R_ = { t: 0, stored: 0, read: 0, a0: Math.PI * 1.1, atoms: [], wrote: false, sent: false };
  const CYCLE = 6.4, IN = 1.5, HOLD = 4.2, OUT_ = 4.4;
  function buildRing() { R_.atoms = Array.from({ length: NA }, (_, i) => ({ a: (i * TAU) / NA, col: COLS[i % 5], star: i % 2 === 1, v: 0, p: rnd(0, TAU) })); }
  const away = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  function stepRing(dt) {
    const was = R_.t % CYCLE;
    R_.t += dt;
    const now = R_.t % CYCLE;
    if (now < was) { R_.a0 = rnd(0, TAU); R_.wrote = R_.sent = false; }
    if (!R_.wrote && now >= IN) { R_.wrote = true; R_.stored++; }
    if (!R_.sent && now >= OUT_) { R_.sent = true; R_.read++; }
    for (const q of R_.atoms) {
      const spread = clamp((now - IN) / 0.7, 0, 1) * Math.PI;                        // the excitation is shared out around the ring
      const on = now >= IN && now < OUT_ && away(q.a, R_.a0) <= spread + 0.12 ? 0.55 + 0.45 * Math.cos((q.a - R_.a0) * 3 - now * 5) : 0;
      q.v += (on - q.v) * Math.min(1, dt * 8);
    }
  }
  function drawRing() {
    const c = $("#ring"), g = ctxOf(c);
    if (!g) return;
    const R = c.width / 2, d = dark(), now = R_.t % CYCLE, rr = R * 0.865;
    g.clearRect(0, 0, c.width, c.height); g.save(); g.translate(R, R); g.lineCap = "round";
    g.strokeStyle = d ? "rgba(148,132,255,.45)" : "rgba(74,59,192,.35)"; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke();
    if (now >= IN && now < HOLD) {                                                   // the control field is off: light is held in the atoms
      g.globalAlpha = 0.35 + 0.2 * Math.sin(now * 6); g.strokeStyle = ROSE; g.lineWidth = 3; g.setLineDash([10, 16]); g.beginPath(); g.arc(0, 0, R * 0.955, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    }
    R_.atoms.forEach((q) => {
      const x = Math.cos(q.a) * rr, y = Math.sin(q.a) * rr;
      if (q.v > 0.04) { g.globalAlpha = q.v * 0.4; oval(g, x, y, R * 0.075, R * 0.075, 0, q.col); }
      if (q.star) {                                                                 // every other place on the ring is a small star
        const r = R * (0.032 + 0.014 * q.v); g.save(); g.translate(x, y); g.rotate(q.a + R_.t * 0.15); g.globalAlpha = 0.45 + 0.55 * q.v; g.beginPath();
        for (let k = 0; k < 10; k++) { const h = k % 2 ? r * 0.5 : r, a = (k * Math.PI) / 5; g[k ? "lineTo" : "moveTo"](Math.cos(a) * h, Math.sin(a) * h); }
        g.closePath(); g.fillStyle = GOLD; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.restore(); g.globalAlpha = 1; return;
      }
      g.globalAlpha = 1; oval(g, x, y, R * 0.028, R * 0.028, 0, d ? "#2c2568" : "#e4e0ff", 4);
      g.globalAlpha = 0.18 + 0.82 * q.v; oval(g, x, y, R * 0.021, R * 0.021, 0, q.col);
      g.globalAlpha = 0.35 + 0.65 * q.v; const e = R * (0.034 + 0.018 * q.v), th = R_.t * 2.4 + q.p; oval(g, x + Math.cos(th) * e, y + Math.sin(th) * e, 4.5, 4.5, 0, GOLD);
      g.globalAlpha = 1;
    });
    const a = R_.a0, far = R * 1.3, near = R * 0.93, col = CYAN;
    if (now < IN) { const u = now / IN, q = far + (near - far) * u; g.globalAlpha = Math.min(1, u * 3); packet(g, Math.cos(a) * q, Math.sin(a) * q, a + Math.PI, R * 0.3, R * 0.05, 0.11, now * 22, col, 7); }
    else if (now >= OUT_ && now < OUT_ + 1.4) { const u = (now - OUT_) / 1.4, q = near + (far - near) * u; g.globalAlpha = 1 - u * u; packet(g, -Math.cos(a) * q, -Math.sin(a) * q, a + Math.PI, R * 0.3, R * 0.05, 0.11, now * 22, col, 7); }
    g.restore(); g.globalAlpha = 1;
  }
  const countText = () => { const el = $("#counts"); if (el) el.textContent = `${R_.stored} stored, ${R_.read} read out (pretend)`; };

  // ── the bench: slow and stored light ─────────────────────────────────────
  /* tan²θ = g²n / Ω². The light part of the dark-state polariton is cos²θ, the atomic part sin²θ, and v_g = c·cos²θ. */
  const G2 = 2.16, A0 = 0.3, A1 = 0.72;              // coupling (chosen so the sliders' start gives a quarter of c), and where the cloud sits
  function mix(omega, n) { const light = omega <= 0 ? 0 : (omega * omega) / (omega * omega + G2 * n); return { light, atoms: 1 - light }; }
  const B = { x: 0.04, omega: 0.6, off: false, queued: false, absorbed: 0, held: false, t: 0, dots: null };
  const slider = () => +((($("#ctl") || {}).value) || 60) / 100;
  const density = () => +((($("#dens") || {}).value) || 50) / 100;
  const inside = (x) => clamp((x - A0 + 0.03) / 0.08, 0, 1) * clamp((A1 + 0.03 - x) / 0.08, 0, 1);
  function stepBench(dt) {
    B.t += dt;
    const centre = (A0 + A1) / 2;
    if (B.queued && B.x >= centre - 0.02 && B.x < A1 - 0.06 && !B.absorbed) { B.queued = false; B.off = true; }
    const target = B.off ? 0 : slider();
    B.omega += (target - B.omega) * Math.min(1, dt * 5.5);
    if (B.off && B.omega < 0.012) B.omega = 0;
    const m = mix(B.omega, density()), within = inside(B.x);
    B.held = B.off && B.omega === 0 && within > 0.9 && !B.absorbed;
    if (!B.absorbed && B.omega < 0.05 && !B.held && !B.off && B.x > A0 && B.x < A0 + 0.08) B.absorbed = 0.001;       // no control field when it arrives: opaque
    if (B.off && !B.held && !B.absorbed && B.x < A0 + 0.02 && B.x > A0 - 0.01) B.absorbed = 0.001;
    if (B.absorbed) { B.absorbed += dt; if (B.absorbed > 2.2) reset(); return; }
    const speed = 0.3 * (1 - within + within * m.light);
    B.x += speed * dt;
    if (B.x > 1.12) reset();
  }
  function reset() { B.x = -0.08; B.absorbed = 0; if (!B.off) B.omega = slider(); }
  function verdictText() {
    const m = mix(B.omega, density()), pc = (v) => `${Math.round(v * 100)}%`;
    if (B.absorbed) return ["The control field was off when the pulse arrived, so the cloud was opaque and swallowed it. Nothing to read out.", "bad"];
    if (B.held) return ["Stored. No light is left: the pulse is now a pattern across the atoms, a spin wave. Switch the control on to get it back.", "good"];
    if (B.queued) return ["Waiting for the pulse to be well inside the cloud…", "edge"];
    const s = slider(), want = mix(s, density());
    if (s < 0.03) return ["No control field: the cloud is opaque to the pulse.", "bad"];
    return [`Inside the cloud the polariton is ${pc(want.light)} light and ${pc(want.atoms)} atoms, so it moves at ${pc(want.light)} of c.` +
      (want.light < 0.12 ? " Mostly atoms: it crawls." : want.light > 0.6 ? " Mostly light: it barely notices the atoms." : ""), m.light ? "edge" : "good"];
  }
  let said = "";
  function showState() {
    const word = (v) => (v < 0.03 ? "off" : v < 0.35 ? "weak" : v < 0.7 ? "medium" : "strong");
    const c = $("#ctlout"), n = $("#densout"), store = $("#store"), rel = $("#release"), v = $("#verdict");
    if (c) c.textContent = B.off ? "off (switched)" : word(slider());
    if (n) n.textContent = density() < 0.35 ? "thin" : density() < 0.7 ? "medium" : "dense";
    if (store) store.disabled = B.off || B.queued || slider() < 0.03;
    if (rel) rel.disabled = !(B.off || B.queued);
    const [text, state] = verdictText();
    if (v && text !== said) { said = text; v.textContent = text; v.dataset.state = state; }
  }
  function drawBench() {
    const c = $("#spikes"), g = ctxOf(c);
    if (!g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = c.clientWidth || 640, H = c.clientHeight || 340;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = W * dpr; c.height = H * dpr; B.dots = null; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = "round";
    const css = getComputedStyle(document.documentElement), v = (n, d) => (css.getPropertyValue(n) || d).trim(), mut = v("--muted", "#99a"), ink = v("--ink", "#eee"), air = v("--air", CYAN), rose = v("--tiger", ROSE);
    const track = H * 0.4, x0 = A0 * W, x1 = A1 * W, top = H * 0.08, bottom = H * 0.7;
    if (!B.dots) {
      let seed = 5; const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      B.dots = Array.from({ length: 170 }, (_, i) => ({ u: (i + r()) / 170, v: (r() - 0.5) * 2, p: r() * TAU, order: r() }));
    }
    // the cloud
    g.globalAlpha = 0.12 + 0.2 * (B.omega ? Math.min(1, B.omega * 1.5) : 0); g.fillStyle = GOLD; g.fillRect(x0, top, x1 - x0, bottom - top);
    g.globalAlpha = 0.55; g.strokeStyle = mut; g.lineWidth = 1.5; g.setLineDash([5, 6]); g.strokeRect(x0, top, x1 - x0, bottom - top); g.setLineDash([]);
    const m = mix(B.omega, density()), within = inside(B.x), squeeze = 1 - within * (1 - Math.max(0.55, mix(B.off ? slider() : B.omega, density()).light));
    const sigma = 0.075 * squeeze * W, px = B.x * W, fade = B.absorbed ? Math.max(0, 1 - B.absorbed / 0.7) : 1;
    const n = Math.round(60 + density() * 110);
    for (let i = 0; i < 170; i++) {
      const q = B.dots[i];
      if (q.order * 170 > n) continue;
      const x = x0 + q.u * (x1 - x0), y = (top + bottom) / 2 + q.v * (bottom - top) * 0.45;
      const here = Math.exp(-((x - px) ** 2) / (2 * sigma * sigma)), ex = within * m.atoms * here * fade;
      g.globalAlpha = 0.55; oval(g, x, y, 2.6, 2.6, 0, mut);
      if (ex > 0.05) { g.globalAlpha = Math.min(1, ex); oval(g, x, y, 4 + 4 * ex, 4 + 4 * ex, 0, rose); g.globalAlpha = 1; oval(g, x, y, 2.6, 2.6, 0, "#fff5e6"); }
      if (B.absorbed && B.absorbed > 0.15 && q.order < 0.3) { const u = (B.absorbed - 0.15) / 1.4; if (u < 1) { g.globalAlpha = (1 - u) * 0.8; packet(g, x0 + 16 + q.u * 30 + Math.cos(q.p) * u * 120, track + Math.sin(q.p) * u * 120, q.p, 34, 4, 0.5, B.t * 12, air, 1.6); } }
    }
    // the light part of the pulse
    const light = 1 - within * (1 - m.light);
    if (light > 0.01 && fade > 0) {
      g.globalAlpha = fade * Math.min(1, 0.25 + light); g.strokeStyle = air; g.lineWidth = 2.8; g.beginPath();
      for (let x = Math.max(0, px - 3.2 * sigma); x <= Math.min(W, px + 3.2 * sigma); x += 2) {
        const y = track + Math.exp(-((x - px) ** 2) / (2 * sigma * sigma)) * Math.sqrt(light) * H * 0.2 * Math.sin((x - px) * 0.23);
        g[x === Math.max(0, px - 3.2 * sigma) ? "moveTo" : "lineTo"](x, y);
      }
      g.stroke();
    }
    // the control field, from above
    if (B.omega > 0.02) {
      g.globalAlpha = 0.25 + 0.6 * B.omega;
      for (let k = 0; k < 4; k++) packet(g, x0 + ((k + 0.5) / 4) * (x1 - x0), top + 2, Math.PI / 2, 30 + 14 * B.omega, 3 + 3 * B.omega, 0.5, -B.t * 14, GOLD, 2);
    }
    // how the polariton is made up, when it is in the cloud
    g.globalAlpha = 1; g.font = "600 12px Figtree, system-ui, sans-serif"; g.textBaseline = "middle";
    const shown = mix(B.off || B.queued ? B.omega : slider(), density()), by = H * 0.81, bw = W - 110;
    [["Light", shown.light, air], ["Atoms", shown.atoms, rose]].forEach(([name, val, col], i) => {
      const y = by + i * 24;
      g.fillStyle = ink; g.textAlign = "left"; g.fillText(name, 4, y);
      g.globalAlpha = 0.18; g.fillStyle = col; g.fillRect(56, y - 6, bw, 12); g.globalAlpha = 1; g.fillRect(56, y - 6, bw * val, 12);
      g.fillStyle = ink; g.textAlign = "right"; g.fillText(`${Math.round(val * 100)}%`, W - 4, y);
    });
    g.fillStyle = mut; g.textAlign = "center"; g.fillText("cloud of atoms", (x0 + x1) / 2, bottom + 12);
    g.fillStyle = GOLD; g.textAlign = "left"; if (B.omega > 0.02 && W > 420) g.fillText("control laser", x1 + 8, top + 10);
  }
  function bench() {
    if (still()) { B.omega = B.off ? 0 : slider(); B.x = (A0 + A1) / 2; B.held = B.off; B.absorbed = 0; }
    showState(); drawBench();
  }
  function bindBench() {
    for (const id of ["#ctl", "#dens"]) if ($(id)) $(id).addEventListener("input", () => { if (id === "#ctl" && B.off) { B.off = false; } bench(); });
    if ($("#store")) $("#store").addEventListener("click", () => {
      if (still()) B.off = true;
      else if (B.x > (A0 + A1) / 2 + 0.06 || B.absorbed) { reset(); B.x = A0 - 0.16; B.queued = true; }       // this pulse has passed: send another
      else B.queued = true;
      bench();
    });
    if ($("#release")) $("#release").addEventListener("click", () => { B.off = false; B.queued = false; bench(); });
  }

  // ── a flash of photons when something is saved ───────────────────────────
  function burst() {
    const c = $("#burst"), g = ctxOf(c);
    if (!g || still()) return;
    const W = (c.width = innerWidth), H = (c.height = innerHeight), bits = Array.from({ length: 34 }, (_, i) => ({ x: W / 2, y: H * 0.4, a: (i / 34) * TAU + rnd(-0.1, 0.1), v: rnd(7, 14), c: COLS[i % 5] }));
    let t = 0;
    (function step() {
      g.clearRect(0, 0, W, H); g.globalAlpha = Math.max(0, 1 - t / 46);
      for (const b of bits) { b.x += Math.cos(b.a) * b.v; b.y += Math.sin(b.a) * b.v; b.v *= 0.97; packet(g, b.x, b.y, b.a, 46, 7, 0.32, t * 0.9, b.c, 2.6); }
      if (++t < 48) requestAnimationFrame(step); else g.clearRect(0, 0, W, H);
    })();
  }

  // ── run ──────────────────────────────────────────────────────────────────
  let lastT = 0, frame = 0, benchSeen = true;
  function loop(t) {
    requestAnimationFrame(loop);
    if (document.hidden || t - lastT < 32) return;                                                              // about 30 frames a second
    const dt = Math.min(0.08, (t - lastT) / 1000); lastT = t; frame++;
    drawSky(dt);
    if (scrollY < innerHeight * 1.4) { stepRing(dt); drawRing(); if (frame % 12 === 0) countText(); }
    if (benchSeen) { stepBench(dt); drawBench(); if (frame % 4 === 0) showState(); }
  }
  function init() {
    buildRing(); avatar(); build();
    stepRing(0.05); for (let i = 0; i < 40; i++) stepRing(0.05);
    B.x = 0.2; drawSky(0); drawRing(); countText(); bindBench(); bench();
    const redraw = () => { drawSky(0); drawRing(); drawBench(); };
    const hero = $(".hero");
    if (hero) hero.addEventListener("pointerdown", (e) => { if (!e.target.closest("button, a")) flash(e.clientX, e.clientY, 6); });      // tap the sky, get light
    addEventListener("pointerdown", (e) => { const c = M.cat; if (c && e.clientY > M.h - 90 && (Math.abs(e.clientX - c.x) < 60 || Math.abs(e.clientX - c.x2) < 60)) look(); });
    let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (Math.abs(innerWidth - M.w) > 40 || innerHeight - M.h > 120) build(); redraw(); }, 200); });
    if (typeof MutationObserver !== "undefined") new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    if (typeof IntersectionObserver !== "undefined" && $("#spikes")) new IntersectionObserver((es) => { benchSeen = es[0].isIntersecting; }).observe($("#spikes"));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawBench);
    if (!still() && ctxOf($("#meadow"))) requestAnimationFrame(loop);
  }
  window.Scene = { burst, mix, bench, state: { M, B, R: R_ } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
