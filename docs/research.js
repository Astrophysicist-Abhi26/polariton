/* Polariton: the "Latest research" window. New preprints, journal papers and research news in Avirup's fields.
   Data: news.json, written every morning by scraper/news.py. Saved papers and what has been seen stay in this browser.
   Everything from the feeds is someone else's text, so all of it is escaped before it is shown. */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const href = (u) => (/^https?:\/\//i.test(u || "") ? esc(u) : "#");
  const store = {
    get(k, d) { try { const v = localStorage.getItem("po." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("po." + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
  const DAY = 86400000;
  const date = (s) => { const [y, m, d] = String(s || "").slice(0, 10).split("-").map(Number); return y ? new Date(y, (m || 1) - 1, d || 1) : null; };
  const age = (s) => { const d = date(s), t = new Date(); t.setHours(0, 0, 0, 0); return d ? Math.max(0, Math.round((t - d) / DAY)) : 999; };
  const fmt = (s) => { const d = date(s); return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""; };
  const when = (s) => { const n = age(s); return n === 0 ? "today" : n === 1 ? "yesterday" : n < 8 ? `${n} days ago` : fmt(s); };
  const plural = (n, w, many) => `${n} ${n === 1 ? w : many || w + "s"}`;
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /* arXiv titles and abstracts carry a little TeX. Turn the common pieces into plain characters. */
  const TEX = { alpha: "α", beta: "β", gamma: "γ", Gamma: "Γ", delta: "δ", Delta: "Δ", epsilon: "ε", varepsilon: "ε", zeta: "ζ", eta: "η", theta: "θ", kappa: "κ", lambda: "λ", Lambda: "Λ", mu: "μ", nu: "ν",
    xi: "ξ", Xi: "Ξ", pi: "π", rho: "ρ", sigma: "σ", Sigma: "Σ", tau: "τ", phi: "φ", varphi: "φ", Phi: "Φ", chi: "χ", psi: "ψ", Psi: "Ψ", omega: "ω", Omega: "Ω", times: "×", sim: "~", approx: "≈",
    leq: "≤", le: "≤", geq: "≥", ge: "≥", to: "→", rightarrow: "→", pm: "±", otimes: "⊗", rangle: "⟩", langle: "⟨", infty: "∞", ell: "ℓ", hbar: "ħ", cdot: "·", propto: "∝", ll: "≪", gg: "≫" };
  const tex = (s) => String(s || "").replace(/\$([^$]{1,160})\$/g, (_, m) => m.replace(/\\(?:mathrm|mathbf|mathit|mathcal|text|textrm|textit|rm|it|bf|operatorname|left|right)(?![A-Za-z])/g, "")
    .replace(/\\([A-Za-z]+)/g, (x, n) => TEX[n] || n).replace(/\\[,;! ]/g, " ").replace(/[{}]/g, "").replace(/\s+/g, " ").trim()).replace(/\\(?:textit|emph|textbf)\{([^}]*)\}/g, "$1").replace(/``|''/g, '"');

  /* How much each thread counts, by ranking profile. */
  const WEIGHTS = {
    balanced: { astroml: 1, spectra: 1, trust: 0.9, stars: 0.6, memory: 1, eit: 1, rydberg: 0.95, optics: 0.7, computing: 0.45 },
    quantum: { memory: 1, eit: 1, rydberg: 0.95, optics: 0.8, computing: 0.55, astroml: 0.5, spectra: 0.5, trust: 0.45, stars: 0.3 },
    "astro-ml": { astroml: 1, spectra: 1, trust: 0.9, stars: 0.7, memory: 0.45, eit: 0.45, rydberg: 0.45, optics: 0.35, computing: 0.35 },
  };
  const KINDS = [["all", "Everything"], ["paper", "Preprints"], ["journal", "Journal papers"], ["news", "News"], ["saved", "Reading list"]];
  const KIND = { paper: "Preprint", journal: "Journal", news: "News" };
  const CLOSE = 0.55;

  const S = { data: null, failed: false, items: [], profile: "balanced", side: "all", kind: "all", thread: "", q: "", sort: "foryou", fresh: false, shown: 25, open: new Set(),
    saved: store.get("saved", {}), seen: null, newIds: new Set(), bound: false };

  const weights = () => WEIGHTS[S.profile] || WEIGHTS.balanced;
  const threadOrder = () => Object.keys((S.data || {}).threads || weights()).sort((a, b) => (weights()[b] || 0) - (weights()[a] || 0));
  const label = (t) => ((S.data || {}).threads || {})[t] || t;
  const worth = (i) => 40 * Math.max(0, ...i.threads.map((t) => weights()[t] || 0)) + 40 * Math.min(1, i.mine || 0) + 20 * Math.max(0, 1 - age(i.date) / 30);
  const byDate = (a, b) => b.date.localeCompare(a.date) || (b.mine || 0) - (a.mine || 0);
  const SORTS = { foryou: (a, b) => worth(b) - worth(a) || byDate(a, b), newest: byDate, mine: (a, b) => (b.mine || 0) - (a.mine || 0) || byDate(a, b) };

  /* The two halves of his work. In "For you" they take turns, each best first. */
  const starThreads = () => new Set((((S.data || {}).sides || {}).stars) || ["astroml", "spectra", "trust", "stars"]);
  const sideOf = (i) => (i.threads.some((t) => starThreads().has(t)) ? "stars" : "quantum");
  function turns(list) {
    const a = list.filter((i) => sideOf(i) === "stars"), b = list.filter((i) => sideOf(i) === "quantum"), out = [];
    for (let k = 0; k < Math.max(a.length, b.length); k++) { if (a[k]) out.push(a[k]); if (b[k]) out.push(b[k]); }
    return out;
  }

  /* The reading list keeps its own copy of each item, so it survives the item ageing out of the feeds. */
  const pool = () => (S.kind === "saved" ? Object.values(S.saved) : S.items.filter((i) => S.side === "all" || sideOf(i) === S.side));
  const pool0 = () => S.items.filter((i) => S.side === "all" || sideOf(i) === S.side);
  const hay = (i) => i._h || (i._h = [i.title, i.authors, i.summary, i.source, ...i.threads.map(label)].join(" ").toLowerCase());
  const passes = (i, skip) => (S.kind === "all" || S.kind === "saved" || i.kind === S.kind) && (skip === "thread" || !S.thread || i.threads.includes(S.thread)) &&
    (!S.fresh || S.newIds.has(i.id)) && (!S.q || S.q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay(i).includes(w)));

  async function load() {
    try {
      const r = await fetch("news.json?v=" + Date.now(), { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      S.data = await r.json();
      S.items = (S.data.items || []).filter((i) => i && i.id && i.title && Array.isArray(i.threads));
      const seen = store.get("seen", null);
      S.seen = seen ? new Set(seen) : null;
      S.newIds = new Set(seen ? S.items.filter((i) => !S.seen.has(i.id)).map((i) => i.id) : []);   // nothing is "new" on the first visit
      if (!seen) store.set("seen", S.items.map((i) => i.id));
    } catch (e) {
      S.failed = true;
    }
    badge();
  }
  function badge(n) {
    const el = $("#rcount");
    if (el) el.textContent = (n === undefined ? S.newIds.size : n) || "";
  }
  /* Opening the window counts as seeing what is in it; the "New" labels stay until the page is reloaded. */
  function markSeen() {
    if (!S.items.length) return;
    store.set("seen", S.items.map((i) => i.id));
    badge(0);
  }

  function card(i) {
    const saved = !!S.saved[i.id], isOpen = S.open.has(i.id), B = [];
    if (S.newIds.has(i.id)) B.push('<span class="b new">New</span>');
    if ((i.mine || 0) >= CLOSE) B.push('<span class="b close">Close to your papers</span>');
    B.push(...i.threads.slice(0, 3).map((t) => `<button class="topic" data-thread="${esc(t)}" title="Show only this topic">${esc(label(t))}</button>`));
    const text = tex(i.summary);
    return `<article class="paper ${sideOf(i)} k-${esc(i.kind)}" data-rid="${esc(i.id)}">
      <p class="src"><span class="kind">${esc(KIND[i.kind] || i.kind)}</span><span>${esc(i.source.replace(/^arXiv · /, "arXiv, "))}</span><span>${esc(when(i.date))}</span></p>
      <h3><a href="${href(i.url)}" target="_blank" rel="noopener">${esc(tex(i.title))}</a></h3>
      ${i.authors ? `<p class="authors">${esc(i.authors)}</p>` : ""}
      ${text ? `<p class="excerpt${isOpen ? " open" : ""}">${esc(text)}</p>${text.length > 240 ? `<button class="link more" data-ract="more">${isOpen ? "Show less" : "Read more"}</button>` : ""}` : ""}
      <p class="badges">${B.join("")}</p>
      <div class="acts"><a class="btn" href="${href(i.url)}" target="_blank" rel="noopener">${i.kind === "news" ? "Read" : "Open"}</a>
        ${/^[\w./-]+$/.test(i.arxiv || "") ? `<a class="btn ghost" href="https://arxiv.org/pdf/${esc(i.arxiv)}" target="_blank" rel="noopener">PDF</a>` : ""}
        <button class="btn ghost${saved ? " on" : ""}" data-ract="save" aria-pressed="${saved}">${saved ? "★ Saved" : "☆ Save"}</button></div></article>`;
  }

  function summaryLine() {
    const week = S.items.filter((i) => age(i.date) <= 7), n = (k) => week.filter((i) => i.kind === k).length;
    const parts = [plural(n("paper"), "preprint"), plural(n("journal"), "journal paper"), plural(n("news"), "news story", "news stories")];
    const gen = S.data.generated ? new Date(S.data.generated) : null;
    return `In the last seven days: ${parts.join(", ")}.` + (gen ? ` Updated ${gen.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.` : "") +
      (gen && Date.now() - gen > 2.5 * DAY ? " This is more than two days old; check the Actions tab on GitHub." : "");
  }

  function render() {
    const root = $("#view-research");
    if (!root) return;
    bind();
    if (S.failed || !S.data) {
      $("#rsub").textContent = S.failed ? "No research data yet. The first run on GitHub writes it." : "Loading…";
      $("#rkinds").innerHTML = $("#rthreads").innerHTML = $("#rcountline").textContent = "";
      $("#rlist").innerHTML = ""; $("#rmore").hidden = true;
      if (S.failed && Object.keys(S.saved).length) $("#rlist").innerHTML = Object.values(S.saved).sort(byDate).map(card).join("");
      return;
    }
    $("#rsub").textContent = summaryLine();
    const nSaved = Object.keys(S.saved).length, inKind = (k) => (k === "saved" ? nSaved : pool0().filter((i) => k === "all" || i.kind === k).length);
    $("#rkinds").innerHTML = KINDS.map(([k, l]) => `<button data-rkind="${k}" aria-pressed="${S.kind === k}">${l} <small>${inKind(k)}</small></button>`).join("") +
      (S.newIds.size ? `<button data-ract="fresh" aria-pressed="${S.fresh}">New since last visit <small>${S.newIds.size}</small></button>` : "");
    const base = pool().filter((i) => passes(i, "thread"));
    $("#rthreads").innerHTML = `<button data-thread="" aria-pressed="${!S.thread}">All topics <small>${base.length}</small></button>` +
      threadOrder().map((t) => [t, base.filter((i) => i.threads.includes(t)).length]).filter(([t, n]) => n || S.thread === t)
        .map(([t, n]) => `<button data-thread="${esc(t)}" aria-pressed="${S.thread === t}">${esc(label(t))} <small>${n}</small></button>`).join("");
    const sorted = pool().filter((i) => passes(i)).sort(SORTS[S.sort] || SORTS.foryou), list = S.sort === "foryou" && S.side === "all" && S.profile === "balanced" && !S.thread ? turns(sorted) : sorted;
    $("#rcountline").textContent = `${plural(list.length, "item")}${S.q ? ` matching “${S.q}”` : ""}`;
    $("#rlist").innerHTML = list.slice(0, S.shown).map(card).join("") || `<p class="empty">${S.kind === "saved" && !nSaved ? "Nothing saved yet. Press ☆ Save on anything you want to read later." : "Nothing matches. Choose “All topics” or shorten the search."}</p>`;
    $("#rmore").hidden = list.length <= S.shown;
    $("#rmore").textContent = `Show more (${list.length - S.shown})`;
    markSeen();
  }

  function toggleSave(id) {
    const item = S.items.find((i) => i.id === id) || S.saved[id];
    if (!item) return false;
    if (S.saved[id]) delete S.saved[id];
    else {
      const { _h, ...keep } = item;
      S.saved[id] = keep;
    }
    store.set("saved", S.saved);
    return !!S.saved[id];
  }

  function bind() {
    if (S.bound) return;
    S.bound = true;
    const reset = () => { S.shown = 25; render(); };
    $("#view-research").addEventListener("click", (e) => {
      const t = e.target.closest("[data-thread]"), k = e.target.closest("[data-rkind]"), a = e.target.closest("[data-ract]");
      if (k) { S.kind = k.dataset.rkind; S.thread = ""; S.fresh = false; return reset(); }
      if (t) { S.thread = t.dataset.thread === S.thread ? "" : t.dataset.thread; return reset(); }
      if (e.target.closest("#rmore")) { S.shown += 25; return render(); }
      if (!a) return;
      if (a.dataset.ract === "fresh") { S.fresh = !S.fresh; return reset(); }
      const box = a.closest("[data-rid]");
      if (!box) return;
      const id = box.dataset.rid;
      if (a.dataset.ract === "more") {
        if (S.open.has(id)) S.open.delete(id); else S.open.add(id);
        box.querySelector(".excerpt").classList.toggle("open", S.open.has(id));
        a.textContent = S.open.has(id) ? "Show less" : "Read more";
      }
      if (a.dataset.ract === "save") {
        const now = toggleSave(id);
        if (now && window.Scene) window.Scene.burst();
        if (S.kind === "saved") return render();
        a.classList.toggle("on", now); a.setAttribute("aria-pressed", String(now)); a.textContent = now ? "★ Saved" : "☆ Save";
        const n = document.querySelector('#rkinds [data-rkind="saved"] small');
        if (n) n.textContent = Object.keys(S.saved).length;
      }
    });
    const search = debounce(reset, 140);
    $("#rq").addEventListener("input", (e) => { S.q = e.target.value.trim(); search(); });
    $("#rsort").addEventListener("change", (e) => { S.sort = e.target.value; reset(); });
  }

  function healthHTML() {
    const h = (S.data || {}).health || [];
    if (!h.length) return "";
    const WORD = { ok: "OK", empty: "Nothing found", error: "Error" };
    return `<h3 class="month">Latest research feeds</h3><div class="tablewrap"><table class="health"><thead><tr><th>Feed</th><th>Status</th><th>On topic</th><th>Notes</th></tr></thead><tbody>` +
      h.map((x) => `<tr><td>${esc(x.name)}</td><td><span class="st ${esc(x.status)}">${esc(WORD[x.status] || x.status)}</span></td><td>${x.kept || 0}</td><td class="muted">${esc(x.error || (x.status !== "ok" && x.last_ok ? "Last answered " + fmt(x.last_ok) : ""))}</td></tr>`).join("") +
      "</tbody></table></div>";
  }

  window.Research = {
    load, render, healthHTML,
    setProfile(id) { S.profile = WEIGHTS[id] ? id : "balanced"; },
    setSide(k) { if (S.side !== k) { S.side = k; S.thread = ""; S.shown = 25; } },
    sideCount: (k) => S.items.filter((i) => age(i.date) <= 7 && sideOf(i) === k).length,
    newCount: () => S.newIds.size,
    weekCount: () => S.items.filter((i) => age(i.date) <= 7).length,
    focus: () => $("#rq").focus(),
    exportSaved: () => S.saved,
    importSaved(o) {
      for (const [id, i] of Object.entries(o || {})) if (i && typeof i.title === "string" && Array.isArray(i.threads)) S.saved[id] = { ...i, id, date: String(i.date || ""), source: String(i.source || "") };
      store.set("saved", S.saved);
    },
    state: S,
  };
})();
