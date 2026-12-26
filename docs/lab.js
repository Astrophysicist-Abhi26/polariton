/* Polariton: two small experiments from Avirup's own work. The third, stored light, lives in scene.js.
   #starbench  read a star from its spectrum: a made-up spectrum with noise, and the full posterior worked out on a grid
   #qrambench  a walker goes down a binary tree to a memory cell, takes one of two roads or both, and brings the data back
   Both are toy models. The first really does the Bayesian sum, so the uncertainty you see is computed, not drawn. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s), TAU = Math.PI * 2;
  const still = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const ctxOf = (c) => { try { return c && c.getContext ? c.getContext("2d") : null; } catch (e) { return null; } };
  const css = (n, d) => { try { return (getComputedStyle(document.documentElement).getPropertyValue(n) || d).trim() || d; } catch (e) { return d; } };
  function fit(c, h) {
    const g = ctxOf(c); if (!g) return null;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = c.clientWidth || 640, H = c.clientHeight || h;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = "round";
    return { g, W, H };
  }

  // ── a star and its spectrum ──────────────────────────────────────────────
  const N = 150, L0 = 380, L1 = 720, wl = Array.from({ length: N }, (_, i) => L0 + ((L1 - L0) * i) / (N - 1));       // nanometres
  const HYD = [[656.3, 4.2, 1.5], [486.1, 4, 1.7], [434, 3.8, 1.5]];                                                 // hydrogen: strongest near 9500 K
  const MET = [[393.4, 3, 2.2], [396.8, 3, 1.8], [438.4, 2.6, 0.8], [517.5, 3.4, 1.2], [527, 2.6, 0.8], [589.3, 2.6, 1.1]];   // calcium, iron, magnesium, sodium: strong in cool stars
  const TIO = [[617, 9, 1.1], [665, 10, 1.4], [710, 12, 1.6]];                                                       // molecules, only in the coolest
  const gauss = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));
  function spectrum(T, feh) {
    const h = Math.exp(-(((T - 9500) / 2300) ** 2)), m = Math.pow(10, 0.42 * feh) / (1 + Math.exp((T - 6900) / 750)), o = Math.pow(10, 0.3 * feh) / (1 + Math.exp((T - 3900) / 170));
    let mean = 0;
    const f = wl.map((x) => {
      const cont = 1 / (Math.pow(x / 550, 5) * (Math.exp(14387770 / (x * T)) - 1));
      let tau = 0;
      for (const [c, w, a] of HYD) tau += a * h * gauss(x, c, w);
      for (const [c, w, a] of MET) tau += a * m * gauss(x, c, w);
      for (const [c, w, a] of TIO) tau += a * o * gauss(x, c, w);
      const y = cont * Math.exp(-tau); mean += y / N; return y;
    });
    return f.map((y) => y / mean);
  }
  const NT = 57, NM = 26, gridT = Array.from({ length: NT }, (_, i) => 3200 + i * 120), gridM = Array.from({ length: NM }, (_, i) => -2 + i * 0.1);
  let bank = null;
  const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random());
  const A = { T: 5760, feh: 0, noise: 0.08, obs: null, post: null, sum: null };
  const num = (id, d) => { const e = $(id); return e ? +e.value : d; };
  function observe(eps) {
    A.T = num("#st", 5760); A.feh = num("#sm", 0) / 10; A.noise = num("#sn", 8) / 100;
    A.eps = eps || A.eps || wl.map(normal);
    const f = spectrum(A.T, A.feh); A.obs = f.map((y, i) => y + A.noise * A.eps[i]);
    infer();
  }
  /* Every star on the grid gets a weight exp(-chi²/2); nothing is assumed beforehand beyond the range of the grid. */
  function infer() {
    if (!bank) bank = gridT.map((T) => gridM.map((m) => spectrum(T, m)));
    const lp = new Float64Array(NT * NM), s2 = A.noise * A.noise; let best = -Infinity;
    for (let i = 0; i < NT; i++) for (let j = 0; j < NM; j++) { const f = bank[i][j]; let c = 0; for (let k = 0; k < N; k++) { const d = A.obs[k] - f[k]; c += d * d; } const v = -c / (2 * s2); lp[i * NM + j] = v; if (v > best) best = v; }
    let z = 0; for (let k = 0; k < lp.length; k++) { lp[k] = Math.exp(lp[k] - best); z += lp[k]; }
    let mT = 0, mM = 0, vT = 0, vM = 0;
    for (let i = 0; i < NT; i++) for (let j = 0; j < NM; j++) { const p = (lp[i * NM + j] /= z); mT += p * gridT[i]; mM += p * gridM[j]; }
    for (let i = 0; i < NT; i++) for (let j = 0; j < NM; j++) { const p = lp[i * NM + j]; vT += p * (gridT[i] - mT) ** 2; vM += p * (gridM[j] - mM) ** 2; }
    A.post = lp; A.sum = { T: mT, sT: Math.sqrt(vT + (120 * 120) / 12), feh: mM, sM: Math.sqrt(vM + 0.01 / 12) };          // the grid step adds its own small error
  }
  /* Roughly the colour of a glowing body at temperature T. */
  function tint(T) {
    const t = Math.max(0, Math.min(1, (T - 3200) / 6700)), stops = [[0, [255, 138, 84]], [0.28, [255, 205, 128]], [0.45, [255, 243, 214]], [0.7, [214, 228, 255]], [1, [158, 190, 255]]];
    for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [a, x] = stops[i - 1], [b, y] = stops[i], u = (t - a) / (b - a); return x.map((v, k) => Math.round(v + (y[k] - v) * u)); }
    return stops[4][1];
  }
  const rgb = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a == null ? 1 : a})`;
  const rainbow = (x) => `hsl(${Math.max(0, Math.min(280, (280 * (680 - x)) / 290))},85%,62%)`;
  function drawStar(time) {
    const v = fit($("#starbench"), 380); if (!v || !A.obs) return;
    const { g, W, H } = v, ink = css("--ink", "#eee"), mut = css("--muted", "#99a"), gold = css("--pollen", "#ffd166"), rose = css("--tiger", "#ff7ac6"), narrow = W < 460;
    const top = 26, sh = H * 0.42, x = (l) => 8 + ((l - L0) / (L1 - L0)) * (W - 16), peak = Math.max(1.35, ...A.obs) * 1.03, y = (f) => top + sh * (1 - Math.max(-0.05, f) / peak);
    g.font = "600 12px Figtree, system-ui, sans-serif"; g.textBaseline = "middle";
    for (let i = 0; i < N - 1; i++) { g.globalAlpha = 0.2; g.fillStyle = rainbow(wl[i]); const yy = y(bankAt(i)); g.fillRect(x(wl[i]), yy, (W - 16) / (N - 1) + 0.6, top + sh - yy); }
    g.globalAlpha = 0.85; g.fillStyle = gold; for (let i = 0; i < N; i++) g.fillRect(x(wl[i]) - 1.2, y(A.obs[i]) - 1.2, 2.4, 2.4);
    g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = 1.8; g.beginPath(); for (let i = 0; i < N; i++) g[i ? "lineTo" : "moveTo"](x(wl[i]), y(bankAt(i))); g.stroke();
    g.fillStyle = mut; g.textAlign = "left"; g.fillText("the spectrum: dots observed, line best fit", 8, 10);
    g.font = "500 11px Figtree, system-ui, sans-serif"; g.textAlign = "center"; for (const l of [400, 500, 600, 700]) g.fillText(l + " nm", Math.min(W - 24, x(l)), top + sh + 10);
    // the posterior, and the star itself
    const py = top + sh + 42, ph = H - py - 24, R = Math.min(ph * 0.42, W * 0.12), sx = R + 18, px = sx + R + (narrow ? 38 : 52), pw = W - px - 10;
    const c = tint(A.T), pulse = 1 + 0.025 * Math.sin((time || 0) * 1.7), cy = py + ph / 2;
    const glow = g.createRadialGradient(sx, cy, R * 0.3, sx, cy, R * 1.45); glow.addColorStop(0, rgb(c, 0.9)); glow.addColorStop(0.62, rgb(c, 0.35)); glow.addColorStop(1, rgb(c, 0));
    g.fillStyle = glow; g.beginPath(); g.arc(sx, cy, R * 1.45, 0, TAU); g.fill(); g.fillStyle = rgb(c); g.beginPath(); g.arc(sx, cy, R * 0.82 * pulse, 0, TAU); g.fill();
    const max = Math.max(...A.post), cw = pw / NT, ch = ph / NM;
    g.globalAlpha = 0.35; g.strokeStyle = mut; g.lineWidth = 1; g.strokeRect(px, py, pw, ph);
    for (let i = 0; i < NT; i++) for (let j = 0; j < NM; j++) { const p = A.post[i * NM + j] / max; if (p < 0.004) continue; g.globalAlpha = Math.min(1, 0.12 + 0.88 * Math.sqrt(p)); g.fillStyle = p > 0.6 ? gold : p > 0.13 ? rose : "#9484ff"; g.fillRect(px + i * cw, py + (NM - 1 - j) * ch, cw + 0.5, ch + 0.5); }
    const tx = px + ((A.T - gridT[0]) / 120 + 0.5) * cw, ty = py + (NM - 0.5 - (A.feh - gridM[0]) / 0.1) * ch;
    g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.arc(tx, ty, 7, 0, TAU); g.moveTo(tx - 11, ty); g.lineTo(tx - 4, ty); g.moveTo(tx + 4, ty); g.lineTo(tx + 11, ty); g.stroke();
    g.fillStyle = mut; g.font = "500 11px Figtree, system-ui, sans-serif"; g.textAlign = "left"; g.fillText("3200 K", px, py + ph + 12); g.textAlign = "right"; g.fillText("9900 K", px + pw, py + ph + 12);
    g.textAlign = "center"; g.fillText("temperature", px + pw / 2, py + ph + 12); g.textAlign = "left"; g.font = "600 12px Figtree, system-ui, sans-serif"; g.fillText(narrow ? "what it could be" : "which stars could have made it (ring: the true one)", px, py - 11);
    g.save(); g.translate(px - 11, py + ph / 2); g.rotate(-Math.PI / 2); g.textAlign = "center"; g.font = "500 11px Figtree, system-ui, sans-serif"; g.fillText("metals", 0, 0); g.restore();
  }
  let bf = null; const bankAt = (i) => bf[i];
  function showStar() {
    if (!$("#starbench") || !A.obs) return;
    const r = A.sum, k = $("#stout"), m = $("#smout"), n = $("#snout"), v = $("#starverdict"), T = Math.round(A.T / 10) * 10;
    bf = spectrum(r.T, r.feh);
    if (k) k.textContent = `${T} K`; if (m) m.textContent = A.feh === 0 ? "like the Sun" : `${Math.pow(10, A.feh).toPrecision(2)} × the Sun`; if (n) n.textContent = `${Math.round(A.noise * 100)}%`;
    const off = Math.max(Math.abs(r.T - A.T) / r.sT, Math.abs(r.feh - A.feh) / r.sM), s = (x) => (x < 0 ? "−" : "+") + Math.abs(x).toFixed(2);
    if (v) { v.textContent = `Answer: ${Math.round(r.T / 10) * 10} ± ${Math.max(10, Math.round(r.sT / 10) * 10)} K, metals ${s(r.feh)} ± ${r.sM.toFixed(2)} dex. ` +
      (off <= 1 ? "The true star is within one error bar." : off <= 2 ? "The true star is within two error bars, as it should be most of the time." : "The true star is more than two error bars away. That happens now and then: try a new exposure.") +
      (r.sM > 0.35 ? " Few metal lines are left to read, so the metals are poorly known." : ""); v.dataset.state = off <= 2 ? "good" : "edge"; }
    drawStar(clock);
  }
  const star = (eps) => { observe(eps); showStar(); };

  // ── a quantum memory you can ask two questions at once ───────────────────
  const Q = { ask: [0, 2, 1], data: [1, 0, 1, 1, 0, 1, 0, 0], u: 1, going: false, done: true };                        // ask: 0, 1 or 2 (both roads)
  const chosen = () => { const o = []; for (let a = 0; a < 8; a++) if ([4, 2, 1].every((b, i) => Q.ask[i] === 2 || Q.ask[i] === (a & b ? 1 : 0))) o.push(a); return o; };
  const bits = (a) => a.toString(2).padStart(3, "0");
  let spots = [];
  function drawTree() {
    const v = fit($("#qrambench"), 380); if (!v) return;
    const { g, W, H } = v, ink = css("--ink", "#eee"), mut = css("--muted", "#99a"), air = css("--air", "#6fe3ff"), rose = css("--tiger", "#ff7ac6"), gold = css("--pollen", "#ffd166"), panel = css("--panel-2", "#2a2661"), bg = css("--panel", "#1b1844");
    const pos = (d, k) => [W * ((k + 0.5) / (1 << d)), 30 + d * (H - 108) / 3], cells = chosen(), n = cells.length;
    const on = (d, k) => cells.some((a) => a >> (3 - d) === k), back = Q.u > 0.5, depth = Q.done ? 0 : back ? (1 - Q.u) * 2 * 3 : Q.u * 2 * 3;       // down for the first half, up for the second
    for (let d = 0; d < 3; d++) for (let k = 0; k < 1 << (d + 1); k++) {
      const [x0, y0] = pos(d, k >> 1), [x1, y1] = pos(d + 1, k), lit = on(d + 1, k) && (back || Q.done || depth > d), my = (y0 + y1) / 2;
      g.globalAlpha = lit ? 1 : 0.45; g.strokeStyle = lit ? (k % 2 ? rose : air) : mut; g.lineWidth = lit ? 3.4 : 1.6; g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0, my, x1, my, x1, y1); g.stroke();
    }
    g.globalAlpha = 1;
    for (let d = 0; d < 3; d++) for (let k = 0; k < 1 << d; k++) {                                                     // each fork is a cloud of Rydberg atoms
      const [x, y] = pos(d, k), lit = on(d, k), r = W < 460 ? 9 : 12;
      g.globalAlpha = lit ? 0.22 : 0.08; g.fillStyle = gold; g.beginPath(); g.arc(x, y, r * 1.7, 0, TAU); g.fill();
      g.globalAlpha = 1; g.fillStyle = bg; g.strokeStyle = lit ? gold : mut; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = lit ? gold : mut; for (let q = 0; q < 5; q++) { const a = (q * TAU) / 5 + clock * 0.5 * (lit ? 1 : 0) + k; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, 1.7, 0, TAU); g.fill(); }
    }
    spots = []; const [, cy] = pos(3, 0), size = Math.min(34, W / 8 - 8); g.textAlign = "center"; g.textBaseline = "middle";
    for (let a = 0; a < 8; a++) {
      const [x] = pos(3, a), hit = cells.includes(a) && (back || Q.done);
      g.fillStyle = hit ? (Q.data[a] ? gold : air) : panel; g.strokeStyle = cells.includes(a) ? ink : mut; g.lineWidth = 2; g.beginPath(); if (g.roundRect) g.roundRect(x - size / 2, cy, size, size, 8); else g.rect(x - size / 2, cy, size, size); g.fill(); g.stroke();
      g.fillStyle = hit ? "#141033" : ink; g.font = "700 15px 'Space Grotesk', system-ui, sans-serif"; g.fillText(Q.data[a], x, cy + size / 2 + 1); g.fillStyle = mut; g.font = `600 ${W < 460 ? 10 : 12}px Figtree, system-ui, sans-serif`; g.fillText(bits(a), x, cy + size + 13);
      spots.push([x, cy + size / 2, size / 2 + 5, a]);
    }
    if (!Q.done) {                                                                                                    // the walker, shared between the roads it takes
      const d = Math.min(2, Math.floor(depth)), f = Math.min(1, depth - d), seen = new Set();
      for (const a of cells) {
        const k1 = a >> (2 - d); if (seen.has(k1)) continue; seen.add(k1);
        const [x0, y0] = pos(d, k1 >> 1), [x1, y1] = pos(d + 1, k1), my = (y0 + y1) / 2, u = f, w = 1 - u;
        const x = w * w * w * x0 + 3 * w * w * u * x0 + 3 * w * u * u * x1 + u * u * u * x1, y = w * w * w * y0 + 3 * w * w * u * my + 3 * w * u * u * my + u * u * u * y1;
        const share = cells.filter((b) => b >> (2 - d) === k1).length / n, r = 5 + 9 * Math.sqrt(share), col = back && depth > 0 ? gold : "#8df28d";
        g.globalAlpha = 0.3; g.fillStyle = col; g.beginPath(); g.arc(x, y, r * 1.9, 0, TAU); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = "#141033"; g.lineWidth = 2.4; g.stroke();
      }
    }
    g.globalAlpha = 1;
  }
  function showTree() {
    const v = $("#qramverdict"), c = chosen(), n = c.length, name = Q.ask.map((x) => (x === 2 ? "?" : x)).join("");
    document.querySelectorAll("[data-bit]").forEach((b) => { const x = Q.ask[+b.dataset.bit]; b.textContent = x === 2 ? "0 and 1" : x; b.setAttribute("aria-label", `Address bit ${+b.dataset.bit + 1}: ${x === 2 ? "zero and one together" : x}`); b.classList.toggle("both", x === 2); });
    if (v) { v.textContent = Q.done ? (n === 1 ? `Address ${name}: one road, one cell. It holds ${Q.data[c[0]]}. An ordinary memory does this too.`
      : `Address ${name}: ${n} cells asked in one trip. What comes back is ${n > 4 ? "a sum over all eight" : c.map((a) => `|${bits(a)}⟩|${Q.data[a]}⟩`).join(" + ")}, each with probability 1/${n}. Look at it, and you get only one of them.`) : Q.u > 0.5 ? "Carrying the data back up by the same roads…" : "At each fork the atoms turn the walker left or right by its phase…"; v.dataset.state = Q.done ? "good" : "edge"; }
    drawTree();
  }
  function send() { if (still()) { Q.done = true; Q.u = 1; showTree(); return; } Q.u = 0; Q.done = false; showTree(); }

  // ── which experiment is on the bench ─────────────────────────────────────
  let shown = "star", clock = 0, last = 0, seen = true;
  function pick(id) {
    shown = id;
    document.querySelectorAll("[data-exp]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.exp === id)));
    document.querySelectorAll("[data-bench]").forEach((b) => { b.hidden = b.dataset.bench !== id; });
    if (id === "star") showStar(); if (id === "qram") showTree(); if (id === "light" && window.Scene) window.Scene.bench();
  }
  function loop(t) {
    requestAnimationFrame(loop);
    if (document.hidden || !seen || t - last < 40) return;
    const dt = Math.min(0.1, (t - last) / 1000); last = t; clock += dt;
    if (shown === "star") drawStar(clock);
    if (shown === "qram") { if (!Q.done) { const was = Q.u > 0.5; Q.u += dt / 4.4; if (Q.u >= 1) { Q.u = 1; Q.done = true; showTree(); } else if (was !== Q.u > 0.5) showTree(); } drawTree(); }
  }
  function init() {
    if (!$("#lab")) return;
    for (const id of ["#st", "#sm", "#sn"]) if ($(id)) $(id).addEventListener("input", () => star());
    if ($("#newspec")) $("#newspec").addEventListener("click", () => star(wl.map(normal)));
    if ($("#anystar")) $("#anystar").addEventListener("click", () => { $("#st").value = 3500 + Math.round(Math.random() * 60) * 100; $("#sm").value = -18 + Math.round(Math.random() * 22); star(wl.map(normal)); });
    document.querySelectorAll("[data-bit]").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.bit; Q.ask[i] = (Q.ask[i] + 1) % 3; send(); }));
    if ($("#askall")) $("#askall").addEventListener("click", () => { Q.ask = [2, 2, 2]; send(); });
    if ($("#sendq")) $("#sendq").addEventListener("click", send);
    if ($("#qrambench")) $("#qrambench").addEventListener("click", (e) => { const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, s = spots.find((p) => Math.abs(p[0] - x) < p[2] && Math.abs(p[1] - y) < p[2]); if (s) { Q.data[s[3]] ^= 1; showTree(); } });
    document.querySelectorAll("[data-exp]").forEach((b) => b.addEventListener("click", () => pick(b.dataset.exp)));
    star(); pick("star");
    let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (shown === "star") drawStar(clock); if (shown === "qram") drawTree(); }, 160); });
    if (typeof MutationObserver !== "undefined") new MutationObserver(() => { drawStar(clock); drawTree(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    if (typeof IntersectionObserver !== "undefined") new IntersectionObserver((es) => { seen = es[0].isIntersecting; }).observe($("#lab"));
    if (!still() && ctxOf($("#starbench"))) requestAnimationFrame(loop);
  }
  window.Lab = { spectrum, chosen, pick, star: A, qram: Q, observe: star };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
