/* Polariton: Avirup's postdoc openings, short projects, people to write to, events and research. Plain JavaScript, no framework, no build step.
   Data: jobs.json, written every morning by scraper/scrape.py. Ranking: score.js (shared with the tests). The research window is research.js.
   Everything personal (tracker, hidden items, tuning) stays in this browser's localStorage. */
(function () {
  "use strict";

  // ── helpers ──────────────────────────────────────────────────────────────
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const href = (u) => (/^https?:\/\//i.test(u || "") ? esc(u) : "#");
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const store = {
    get(k, d) { try { const v = localStorage.getItem("po." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("po." + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
    del(k) { try { localStorage.removeItem("po." + k); } catch (e) { /* ignore */ } },
  };
  const DAY = 86400000, pad = (n) => String(n).padStart(2, "0");
  const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function date(s) { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return y ? new Date(y, (m || 1) - 1, d || 1) : null; }
  const daysUntil = (s) => { const d = date(s); return d ? Math.round((d - midnight()) / DAY) : null; };
  const fmt = (s, o) => { const d = date(s); return d ? d.toLocaleDateString("en-GB", o || { day: "numeric", month: "short", year: "numeric" }) : ""; };
  const plural = (n, w, many) => `${n} ${n === 1 ? w : many || w + "s"}`;
  const left = (d) => (d === 0 ? "today" : d === 1 ? "tomorrow" : `${d} days left`);
  function ago(s) { const n = -daysUntil(s); return n <= 0 ? "today" : n === 1 ? "yesterday" : n < 45 ? `${n} days ago` : `${Math.round(n / 30)} months ago`; }
  const flag = (cc) => (/^[A-Z]{2}$/.test(cc || "") ? String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "");
  const signed = (p) => (p > 0 ? "+" : p < 0 ? "−" : "") + Math.abs(Math.round(p));
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  function download(name, text, type) {
    if (window.AndroidBridge && window.AndroidBridge.saveFile) { window.AndroidBridge.saveFile(name, type, text); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  const celebrate = () => { if (window.Scene) window.Scene.burst(); };

  // ── state ────────────────────────────────────────────────────────────────
  const ARR = ["kind", "sector", "work", "region", "field", "sub"], BOOL = ["now", "short", "novisa", "noexam", "fresh", "hidden"];
  const BLANK = { kind: [], sector: [], work: [], region: [], field: [], sub: [], country: "", deadline: "any", min: 0, now: false, short: false, novisa: false, noexam: false, fresh: false, hidden: false };
  const S = { data: null, jobs: [], events: [], byId: new Map(), ctx: null, profiles: {}, pid: null, prof: null, f: copy(BLANK), q: "", sort: "match", tab: "postdocs", shown: 30,
    tracker: store.get("tracker", {}), hidden: new Set(store.get("hidden", [])), prev: store.get("lastVisit", null), open: new Set(), term: 0, place: 0, preset: null,
    side: "all", ef: { type: "all", where: "all", mine: false, abs: false }, eq: "", esort: "date" };
  /* The two halves of his work. A posting belongs to the half of its strongest topic; plain machine learning counts for the stars, plain physics for both. */
  const SIDES = [["stars", "Stars & AI", "Stellar spectra, Bayesian networks, machine learning"], ["quantum", "Quantum light & matter", "Quantum memory, Rydberg atoms, polaritons, QRAM"]];
  const FIELD_SIDE = { astroml: "stars", astro: "stars", qmem: "quantum", atoms: "quantum", qopt: "quantum", qinfo: "quantum" };
  const sideOf = (j) => j._side || (j._side = ((T) => FIELD_SIDE[T.find((f) => FIELD_SIDE[f])] || (T.includes("ml") ? "stars" : "both"))((j.topics || []).map((t) => t.split(".")[0])));
  const onSide = (x) => S.side === "all" || x === S.side || x === "both";
  const personSide = (p) => (/^(spectra|bayes|surveys)$/.test(p.group) ? "stars" : "quantum");
  /* One from each half in turn, each half best first, so neither pushes the other down the page. */
  function turns(list, side = sideOf) {
    const a = list.filter((x) => side(x) === "stars"), b = list.filter((x) => side(x) === "quantum"), c = list.filter((x) => side(x) === "both"), out = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) out.push(a[i]); if (b[i]) out.push(b[i]); }
    return out.concat(c);
  }
  const equal = () => S.side === "all" && S.data && S.pid === S.data.profiles.default;
  const TABS = {
    postdocs: { head: "Postdoc positions", sub: "Nearly all ask for a finished PhD by the start date: apply to those that start when you will be done, and use the rest to learn which groups are hiring.", test: (j) => j.kind === "postdoc" },
  };
  const LIST = new Set(Object.keys(TABS));

  function readURL() {
    const u = new URLSearchParams(location.search);
    S.pid = u.get("p"); S.q = u.get("q") || ""; S.sort = u.get("sort") || "match"; S.tab = u.get("tab") || "postdocs"; S.side = u.get("side") || "all";
    if (S.tab === "ai") { S.tab = "postdocs"; S.side = "stars"; }                       // an address from before the two halves were joined
    if (!/^(all|stars|quantum)$/.test(S.side)) S.side = "all";
    for (const k of ARR) S.f[k] = (u.get(k) || "").split(",").filter(Boolean);
    for (const k of BOOL) S.f[k] = u.get(k) === "1";
    S.f.country = u.get("country") || ""; S.f.deadline = u.get("deadline") || "any"; S.f.min = +u.get("min") || 0;
  }
  function writeURL() {
    const u = new URLSearchParams();
    if (S.data && S.pid !== S.data.profiles.default) u.set("p", S.pid);
    if (S.tab !== "postdocs") u.set("tab", S.tab);
    if (S.side !== "all") u.set("side", S.side);
    if (S.q) u.set("q", S.q);
    if (S.sort !== "match") u.set("sort", S.sort);
    for (const k of ARR) if (S.f[k].length) u.set(k, S.f[k].join(","));
    for (const k of BOOL) if (S.f[k]) u.set(k, "1");
    if (S.f.country) u.set("country", S.f.country);
    if (S.f.deadline !== "any") u.set("deadline", S.f.deadline);
    if (S.f.min) u.set("min", S.f.min);
    const qs = u.toString();
    try { history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "")); } catch (e) { /* file:// */ }
  }

  // ── ranking ──────────────────────────────────────────────────────────────
  function tuned(id) {
    const p = copy(S.profiles[id]), t = store.get("tune." + id, null);
    if (!t) return p;
    for (const [path, v] of Object.entries(t.set || {})) { const [a, b] = path.split("."); if (b) { p[a] = p[a] || {}; p[a][b] = v; } else p[a] = v; }
    for (const [field, x] of Object.entries(t.scale || {})) for (const n of Object.keys(p.interests)) if (n.split(".")[0] === field && p.interests[n] > 0) p.interests[n] *= x;
    return p;
  }
  function rescore() {
    S.prof = tuned(S.pid);
    for (const j of [...S.jobs, ...S.events]) { const r = LHScore.scoreJob(j, S.prof, S.ctx); j._s = r.score; j._r = r.reasons; }
  }

  // ── filtering ────────────────────────────────────────────────────────────
  const L = () => S.data.labels;
  const topicLabel = (t) => (S.data.taxonomy.subfields[t] || {}).label || t;
  const isNew = (j) => !!(S.prev && j.first_seen && j.first_seen > S.prev.slice(0, 10));
  const open = (j) => { const d = daysUntil(j.deadline); return d === null || d >= 0; };
  const hay = (j) => j._h || (j._h = [j.title, j.org, j.location, j.summary, j.speaker, L().countries[j.country], L().kinds[j.kind], ...(j.topics || []).map(topicLabel)].join(" ").toLowerCase());
  const matches = (j, q) => q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay(j).includes(w));
  function passes(j, skip, f = S.f, q = S.q, tab = S.tab, side = S.side) {
    if (side !== "all" && sideOf(j) !== side && sideOf(j) !== "both") return false;
    if (LIST.has(tab) && !TABS[tab].test(j)) return false;
    if (!f.hidden && S.hidden.has(j.id)) return false;
    if (!open(j)) return false;
    for (const k of ["kind", "sector", "work", "region"]) if (skip !== k && f[k].length && !f[k].includes(j[k])) return false;
    if (skip !== "country" && f.country && j.country !== f.country) return false;
    const T = j.topics || [];
    if (skip !== "field" && f.field.length && !T.some((t) => f.field.includes(t.split(".")[0]))) return false;
    if (skip !== "sub" && f.sub.length && !T.some((t) => f.sub.includes(t))) return false;
    if (f.now && !j.now) return false;
    if (f.short && !(j.months && j.months[0] <= 12)) return false;
    if (f.novisa && j.visa === "restricted") return false;
    if (f.noexam && j.exam) return false;
    if (f.fresh && !isNew(j)) return false;
    const d = daysUntil(j.deadline);
    if (f.deadline === "has" && d === null) return false;
    if (/^\d+$/.test(f.deadline) && !(d !== null && d <= +f.deadline)) return false;
    if (f.min && j._s < f.min) return false;
    return !q || matches(j, q);
  }
  const byDeadline = (a, b) => String(a.deadline || "9999").localeCompare(String(b.deadline || "9999"));
  const SORTS = {
    match: (a, b) => b._s - a._s || byDeadline(a, b) || a.title.localeCompare(b.title), deadline: (a, b) => byDeadline(a, b) || b._s - a._s,
    newest: (a, b) => String(b.posted || b.first_seen || "").localeCompare(String(a.posted || a.first_seen || "")) || b._s - a._s,
    org: (a, b) => String(a.org || "~").localeCompare(String(b.org || "~")) || b._s - a._s,
  };
  function counts(skip, vals) { const c = {}; for (const j of S.jobs) if (passes(j, skip)) for (const v of vals(j)) c[v] = (c[v] || 0) + 1; return c; }
  const countIn = (tab, f, side) => S.jobs.filter((j) => passes(j, null, { ...copy(BLANK), ...f }, "", tab, side || S.side)).length;

  // ── header and hero ─────────────────────────────────────────────────────
  function applyTheme(m) {
    if (m === "light" || m === "dark") document.documentElement.dataset.theme = m; else delete document.documentElement.dataset.theme;
    $("#theme-btn").title = "Theme: " + (m === "light" || m === "dark" ? m : "automatic");
  }
  const first = () => (S.data.site || {}).first_name || "Avirup";
  const progs = (k) => (S.data.programmes || []).filter((p) => p.kind === k);
  const nextWindow = (p) => (p.windows || []).filter((w) => daysUntil(w.deadline) >= 0).sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
  const CLOSE = { stars: ["astroml.ml", "astro.stellar", "ml.sci"], quantum: ["qmem.memory", "qmem.eit", "atoms.rydberg", "atoms.neutral", "qopt.optics"] };
  const PRESETS = [
    { id: "core", label: "Closest to your work", tab: "postdocs", f: { sub: [...CLOSE.stars, ...CLOSE.quantum] } },
    { id: "soon", label: "Closing in 2 weeks", tab: "postdocs", f: { deadline: "14" } },
    { id: "eu", label: "Europe", tab: "postdocs", f: { region: ["europe"] } },
    { id: "in", label: "India", tab: "postdocs", f: { region: ["india"] } },
    { id: "ap", label: "Asia–Pacific", tab: "postdocs", f: { region: ["asia-pacific"] } },
    { id: "na", label: "North America", tab: "postdocs", f: { region: ["north-america"] } },
    { id: "new", label: "New since last visit", tab: "postdocs", f: { fresh: true } },
  ];
  const folk = () => S.data.people || [];
  function renderHeader() {
    const d = S.data, sel = $("#profile");
    sel.innerHTML = d.profiles.list.map((p) => `<option value="${esc(p.id)}">${esc(p.label)}</option>`).join("");
    sel.value = S.pid;
    sel.title = S.profiles[S.pid].blurb || "";
    const h = new Date().getHours();
    $("#hello").textContent = `${h < 5 ? "Still in the lab" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}, ${first()}${h < 5 ? "?" : "!"}`;
    const on = (side) => (x) => x === side || x === "both", soonest = S.events.filter((e) => e.kind !== "talk" && (e.end || e.start) >= isoOf(midnight()));
    const nr = window.Research ? Research.newCount() : 0, abs = soonest.filter((e) => e.deadline && open(e)).length, fresh = [...S.jobs, ...S.events].filter(isNew).length;
    const pd = countIn("postdocs", {}, "all");
    $("#today").textContent = `${plural(pd, "postdoc advert")} ${pd === 1 ? "is" : "are"} open, from both halves of your work: the stars you read with neural networks, and the light you store in atoms. ` +
      `${plural(folk().length, "person", "people")} to write to, ${plural(progs("short").length, "route")} to a short project, ${plural(soonest.length, "meeting")} ahead${abs ? `, ${abs} with a deadline still open` : ""}.` +
      (fresh ? ` ${fresh} new since your last visit.` : "") + (nr ? ` ${nr} new papers and stories.` : "");
    $("#halves").innerHTML = SIDES.map(([k, name, what]) => {
      const row = [["postdocs", countIn("postdocs", {}, k), "postdocs"], ["people", folk().filter((p) => personSide(p) === k).length, "people"], ["short", progs("short").filter((p) => on(k)(p.side)).length, "stays"],
        ["research", window.Research ? Research.sideCount(k) : 0, "papers"], ["events", soonest.filter((e) => on(k)(sideOf(e))).length, "meetings"]];
      return `<section class="half ${k}"><h2>${name}</h2><p>${what}</p><div class="nums">${row.map(([t, n, l]) => `<button data-go="${t}" data-side="${k}"><b>${n}</b><small>${l}</small></button>`).join("")}</div></section>`;
    }).join("");
    $("#discs").innerHTML = PRESETS.map((p) => [p, countIn(p.tab, p.f, "all")]).filter(([, n]) => n).map(([p, n]) => `<button class="disc" data-preset="${p.id}" aria-pressed="${S.preset === p.id}">${esc(p.label)} <small>${n}</small></button>`).join("");
    const gen = d.generated ? new Date(d.generated) : null, ok = (d.health || []).filter((x) => x.status === "ok" || x.status === "low").length;
    $("#status").innerHTML = d.sample ? '<span class="banner">Sample data for testing.</span>' : d.snapshot
      ? `<span class="banner">Checked by hand on ${esc(fmt(d.snapshot))}.</span> The live job boards join after the first morning run.`
      : `Updated ${esc(gen ? gen.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "recently")}. ${ok} of ${(d.health || []).length} sources answered.` +
        (gen && Date.now() - gen > 2.5 * DAY ? ' <span class="banner">This is more than two days old. Check the Actions tab on GitHub.</span>' : "");
    if (d.site && d.site.portrait === "") $("#portrait").hidden = true;
    const repo = (d.site || {}).repo;
    if (repo) {
      const gh = "https://github.com/" + repo, inApp = /PolaritonApp/.test(navigator.userAgent || "");
      $("#repo-link").href = gh;
      $("#addpos-link").href = $("#addpos-foot").href = gh + "/issues/new?template=add-position.yml";
      $("#appbtn").href = $("#app-link").href = gh + "/releases/latest/download/Polariton.apk";
      const ua = navigator.userAgent || "", ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
      const installed = inApp || navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
      $("#appbtn").hidden = installed || (!ios && !!d.snapshot);
      $("#app-link").hidden = installed || ios || !!d.snapshot; $("#ios-link").hidden = installed;
      if (ios) { $("#appbtn").textContent = "Get the app"; $("#appbtn").href = "#"; $("#appbtn").onclick = (e) => { e.preventDefault(); iosHelp(); }; }
      $("#ios-link").onclick = iosHelp;
    }
    renderNext();
  }
  function iosHelp() {
    const d = $("#ios"), shut = () => (d.close ? d.close() : d.removeAttribute("open"));
    $("#ios-close").onclick = shut; d.onclick = (e) => { if (e.target === d) shut(); };       // a tap outside closes it too
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  }
  function renderNext() {
    const seen = new Set(), items = [
      ...(S.data.programmes || []).map((p) => [p, nextWindow(p)]).filter(([, w]) => w).map(([p, w]) => ({ t: p.name, u: p.url, d: w.deadline, s: p.kind === "short" ? 96 : 88, w: p.funder, side: p.side || "both" })),
      ...S.jobs.filter((j) => j.deadline && open(j) && !S.hidden.has(j.id)).map((j) => ({ t: j.title, u: j.url, d: j.deadline, s: j._s, w: `${L().kinds[j.kind]}${j.org ? ", " + j.org : ""}`, side: sideOf(j) })),
      ...S.events.filter((e) => e.deadline && open(e)).map((e) => ({ t: e.title, u: e.url, d: e.deadline, s: e._s + 3, w: `${e.deadline_label || "Deadline"}, event on ${fmt(e.start, { day: "numeric", month: "short" })}`, side: sideOf(e) })),
    ].filter((x) => daysUntil(x.d) <= 45 && x.s >= 60 && !seen.has(x.u) && seen.add(x.u));
    const best = items.sort((a, b) => b.s - a.s), take = (k, n) => best.filter((x) => x.side === k).slice(0, n), both = take("both", 2);
    const top = [...both, ...take("stars", 3), ...take("quantum", 3)].sort((a, b) => a.d.localeCompare(b.d));
    $("#next").innerHTML = top.map((x) => { const n = daysUntil(x.d); return `<a class="due-card ${x.side}${n <= 7 ? " hot" : ""}" href="${href(x.u)}" target="_blank" rel="noopener"><span class="n">${n}<small>${n === 1 ? "day" : "days"}</small></span><b>${esc(x.t)}</b><span class="what">${esc(x.w)}</span></a>`; }).join("");
    $(".next").hidden = !top.length;
  }

  // ── filters panel ───────────────────────────────────────────────────────
  function options(key, labels, c) {
    return Object.keys(labels).filter((k) => c[k] || S.f[key].includes(k)).map((k) => `<label class="opt"><input type="checkbox" data-f="${key}" value="${esc(k)}"${S.f[key].includes(k) ? " checked" : ""}><span>${esc(labels[k])}</span><small>${c[k] || 0}</small></label>`).join("") || '<p class="muted">None</p>';
  }
  const toggle = (k, t) => `<label class="opt"><input type="checkbox" data-f="${k}"${S.f[k] ? " checked" : ""}><span>${t}</span></label>`;
  function renderFilters() {
    const tax = S.data.taxonomy, cF = counts("field", (j) => [...new Set((j.topics || []).map((t) => t.split(".")[0]))]), cS = counts("sub", (j) => j.topics || []), cC = counts("country", (j) => (j.country ? [j.country] : []));
    const fields = Object.keys(tax.fields).filter((f) => cF[f] || S.f.field.includes(f)).map((f) => {
      const subs = Object.keys(tax.subfields).filter((s) => tax.subfields[s].field === f && (cS[s] || S.f.sub.includes(s)));
      return `<details class="fld" data-field="${f}"${S.open.has(f) || subs.some((s) => S.f.sub.includes(s)) ? " open" : ""}><summary><label class="opt"><input type="checkbox" data-f="field" value="${f}"${S.f.field.includes(f) ? " checked" : ""}><span>${esc(tax.fields[f])}</span><small>${cF[f] || 0}</small></label></summary>` +
        subs.map((s) => `<label class="opt sub"><input type="checkbox" data-f="sub" value="${s}"${S.f.sub.includes(s) ? " checked" : ""}><span>${esc(tax.subfields[s].label)}</span><small>${cS[s] || 0}</small></label>`).join("") + "</details>";
    }).join("");
    const cc = Object.keys(cC).sort((a, b) => cC[b] - cC[a]);
    if (S.f.country && !cc.includes(S.f.country)) cc.unshift(S.f.country);
    $("#filters").innerHTML = `<div class="fhead"><b>Filters</b><button class="link" data-act="reset">Reset all</button></div>
      <fieldset><legend>Quick picks</legend>${toggle("short", "A year or shorter")}${toggle("novisa", "Hide posts that may exclude Indians")}${toggle("fresh", "New since my last visit")}</fieldset>
      <fieldset><legend>Field</legend>${fields || '<p class="muted">None</p>'}</fieldset>
      <fieldset><legend>Region</legend>${options("region", L().regions, counts("region", (j) => [j.region]))}
        <select data-f="country" aria-label="Country"><option value="">All countries</option>${cc.map((c) => `<option value="${c}"${S.f.country === c ? " selected" : ""}>${flag(c)} ${esc(L().countries[c] || c)} (${cC[c] || 0})</option>`).join("")}</select></fieldset>
      <fieldset><legend>Type</legend>${options("kind", L().kinds, counts("kind", (j) => [j.kind]))}</fieldset>
      <fieldset><legend>Kind of work</legend>${options("work", L().works, counts("work", (j) => [j.work]))}</fieldset>
      <fieldset><legend>Where</legend>${options("sector", L().sectors, counts("sector", (j) => [j.sector]))}</fieldset>
      <fieldset><legend>Deadline</legend>${[["any", "Any"], ["14", "Within 2 weeks"], ["30", "Within a month"], ["60", "Within 2 months"], ["has", "Has a deadline"]].map(([v, t]) => `<label class="opt"><input type="radio" name="deadline" data-f="deadline" value="${v}"${S.f.deadline === v ? " checked" : ""}><span>${t}</span></label>`).join("")}</fieldset>
      <fieldset><legend>Minimum match <output id="minout">${S.f.min}</output></legend><input type="range" min="0" max="90" step="5" data-f="min" value="${S.f.min}" aria-label="Minimum match"></fieldset>
      ${toggle("hidden", `Show what I hid (${S.hidden.size})`)}`;
  }

  // ── cards ───────────────────────────────────────────────────────────────
  const place = (j) => [flag(j.country), j.location || L().countries[j.country] || ""].filter(Boolean).join(" ");
  const chips = (j) => (j.topics || []).slice(0, 4).map((t) => `<button class="topic" data-sub="${esc(t)}" title="Show only this topic">${esc(topicLabel(t))}</button>`).join("");
  const reasons = (j) => ((j._r || []).length ? `<details class="why"><summary>Why ${j._s}?</summary><ul>${j._r.map((r, i) => `<li>${esc(r[0])} <span>${i ? signed(r[1]) : Math.round(r[1])}</span></li>`).join("")}</ul></details>` : "");
  const ring = (j) => `<div class="score${j._s >= 78 ? " hi" : ""}" style="--s:${j._s}" title="Match for this ranking">${j._s}</div>`;
  function length(m) { if (!m) return ""; const [a, b] = m, y = (n) => (n % 12 === 0 && n >= 24 ? `${n / 12} years` : n === 1 ? "1 month" : `${n} months`); return a === b ? y(a) : `${a} to ${y(b)}`; }
  function card(j) {
    const t = S.tracker[j.id], d = daysUntil(j.deadline), B = [`<span class="b">${esc(L().kinds[j.kind] || j.kind)}</span>`];
    if (j.now) B.push('<span class="b go">Master’s or Bachelor’s accepted</span>');
    if (j.months) B.push(`<span class="b">${esc(length(j.months))}</span>`);
    if (j.enrolled) B.push('<span class="b warn">For enrolled students</span>');
    if (j.exam) B.push('<span class="b warn">May need NET or GATE</span>');
    if (j.sector === "ai" || j.sector === "industry") B.push(`<span class="b">${esc(L().sectors[j.sector])}</span>`);
    if (j.work && j.work !== "unknown") B.push(`<span class="b">${esc(L().works[j.work])}</span>`);
    if (j.visa === "sponsors") B.push('<span class="b go">All nationalities or visa support</span>');
    if (j.visa === "restricted") B.push('<span class="b bad">May exclude Indian applicants</span>');
    if (j.level === "senior") B.push('<span class="b warn">Senior</span>');
    if (isNew(j)) B.push('<span class="b new">New</span>');
    if (j.carried) B.push('<span class="b warn">Source down today, last known</span>');
    const dl = j.deadline ? `<span class="dl ${d <= 7 ? "urgent" : d <= 21 ? "soon" : ""}">Closes ${esc(fmt(j.deadline))}, ${left(d)}</span>` : '<span class="dl none">No deadline given</span>';
    return `<article class="job ${sideOf(j)}${S.hidden.has(j.id) ? " dim" : ""}" data-id="${esc(j.id)}">${ring(j)}
      <div><h3><a href="${href(j.url)}" target="_blank" rel="noopener">${esc(j.title)}</a></h3>
        <p class="meta">${j.org ? `<span class="org">${esc(j.org)}</span>` : ""}${place(j) ? `<span>${esc(place(j))}</span>` : ""}</p>
        <p class="badges">${B.join("")}${chips(j)}</p>
        ${j.summary && j.summary.length > 30 ? `<p class="summary">${esc(j.summary)}</p>` : ""}
        <p class="dates">${dl}${j.posted ? `<span>Posted ${esc(ago(j.posted))}</span>` : ""}<span>via ${esc((j.sources || []).join(", "))}</span></p>${reasons(j)}</div>
      <div class="actions"><a class="btn" href="${href(j.apply || j.url)}" target="_blank" rel="noopener">Open advert</a>
        <button class="btn ghost${t ? " on" : ""}" data-act="track">${t ? "★ " + esc(status(t.status)) : "☆ Track"}</button>
        <button class="btn ghost" data-act="hide">${S.hidden.has(j.id) ? "Unhide" : "Hide"}</button></div></article>`;
  }
  function renderList() {
    const T = TABS[S.tab], all = S.jobs.filter((j) => T.test(j) && open(j) && onSide(sideOf(j))).length, sorted = S.jobs.filter((j) => passes(j)).sort(SORTS[S.sort] || SORTS.match);
    const list = S.sort === "match" && equal() ? turns(sorted) : sorted;
    $("#listhead").textContent = T.head; $("#listsub").textContent = (S.sort === "match" && equal() ? "Best matches first, with stars and quantum taking turns. " : "") + T.sub;
    $("#count").textContent = `${list.length === all ? plural(all, "opening") : `${list.length} of ${plural(all, "opening")}`}${S.q ? ` matching “${S.q}”` : ""}`;
    $("#list").innerHTML = list.length ? list.slice(0, S.shown).map(card).join("") : `<p class="empty">${all ? "Nothing matches. Remove a filter or shorten the search." : "Nothing live here today. Polariton looks again tomorrow morning."}</p>`;
    $("#more").hidden = list.length <= S.shown; $("#more").textContent = `Show more (${list.length - S.shown})`;
    const ex = (S.tab === "postdocs" ? [["Postdoc fellowships to plan for", "You apply together with a host. Talk to the host well before the call closes.", progs("fellowship")]] : []).filter((x) => x[2].length);
    $("#extra").innerHTML = ex.map((x) => `<h2>${x[0]}</h2><p class="muted">${x[1]}</p><div class="fgrid">${x[2].filter((p) => onSide(p.side)).sort(byWindow).map(prog).join("")}</div>`).join("");
  }
  const byWindow = (a, b) => ((nextWindow(a) || {}).deadline || "9999").localeCompare((nextWindow(b) || {}).deadline || "9999");
  function update() { S.shown = 30; writeURL(); renderFilters(); renderList(); $$("#discs .disc").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.preset === S.preset))); }

  // ── events ──────────────────────────────────────────────────────────────
  function span(e) {
    const a = date(e.start), b = date(e.end || e.start), M = (d) => d.toLocaleDateString("en-GB", { month: "short" });
    if (+a === +b) return `${a.getDate()}<small>${M(a)} ${a.getFullYear()}</small>`;
    return a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() ? `${a.getDate()}–${b.getDate()}<small>${M(a)} ${a.getFullYear()}</small>` : `${a.getDate()}<small>${M(a)} to ${b.getDate()} ${M(b)}</small>`;
  }
  function eventCard(e) {
    const t = S.tracker[e.id], d = daysUntil(e.deadline), B = [`<span class="b">${esc(L().kinds[e.kind] || e.kind)}</span>`];
    if (e.online) B.push('<span class="b go">Online</span>');
    if (isNew(e)) B.push('<span class="b new">New</span>');
    const lab = e.deadline_label || "Deadline";
    const dl = e.deadline ? (d >= 0 ? `<span class="dl ${d <= 7 ? "urgent" : d <= 21 ? "soon" : ""}">${esc(lab)}: ${esc(fmt(e.deadline))}, ${left(d)}</span>` : `<span class="dl past">${esc(lab)} passed on ${esc(fmt(e.deadline))}</span>`) : '<span class="dl none">Check the page for deadlines</span>';
    return `<article class="event ${sideOf(e)}${e.pinned ? " pick" : ""}" data-id="${esc(e.id)}"><div class="day">${span(e)}</div>
      <div><h3><a href="${href(e.url)}" target="_blank" rel="noopener">${esc(e.title)}</a></h3>
        <p class="meta">${place(e) ? `<span>${esc(place(e))}</span>` : ""}<span>match ${e._s}</span></p><p class="badges">${B.join("")}${chips(e)}</p>
        ${e.why ? `<p class="why-line">${esc(e.why)}</p>` : e.summary && e.summary.length > 90 ? `<p class="summary">${esc(e.summary)}</p>` : ""}
        <p class="dates">${dl}<span>${e.checked ? `dates checked ${esc(fmt(e.checked))}` : `via ${esc((e.sources || []).join(", "))}`}</span></p>${reasons(e)}</div>
      <div class="actions"><button class="btn ghost${t ? " on" : ""}" data-act="track">${t ? "★ Tracked" : "☆ Track"}</button></div></article>`;
  }
  const HIS = (e) => (e.topics || []).some((t) => CLOSE.stars.includes(t) || CLOSE.quantum.includes(t));
  function eventList(f = S.ef) {
    return S.events.filter((e) => (e.end || e.start) >= isoOf(midnight()) && !S.hidden.has(e.id) && onSide(sideOf(e)) &&
      (f.type === "all" ? e.kind !== "talk" : e.kind === f.type) && (f.where === "all" || (f.where === "remote" ? e.online || e.region === "remote" : e.region === f.where)) &&
      (!f.mine || HIS(e)) && (!f.abs || (e.deadline && open(e))) && (!S.eq || matches(e, S.eq)));
  }
  function renderEvents() {
    const f = S.ef, n = (o) => eventList({ ...f, ...o }).length, btn = (k, v, t) => { const c = n({ [k]: v }); return c || f[k] === v ? `<button data-ek="${k}" data-ev="${v}" aria-pressed="${f[k] === v}">${t} <small>${c}</small></button>` : ""; };
    $("#echips").innerHTML = btn("type", "all", "All meetings") + ["conference", "workshop", "school", "programme"].map((k) => btn("type", k, { conference: "Conferences", workshop: "Workshops", school: "Schools", programme: "Long programmes" }[k])).join("") + btn("type", "talk", "Seminars and talks");
    $("#echips").innerHTML += `<span style="flex-basis:100%"></span>` + btn("where", "all", "Anywhere") + btn("where", "india", "India") + btn("where", "remote", "Online") + btn("where", "europe", "Europe") + btn("where", "north-america", "North America") + btn("where", "asia-pacific", "Asia–Pacific") +
      `<button data-ek="mine" aria-pressed="${f.mine}">Closest to your work <small>${n({ mine: true })}</small></button><button data-ek="abs" aria-pressed="${f.abs}">Deadline still open <small>${n({ abs: true })}</small></button>`;
    const list = eventList();
    $("#ecount").textContent = plural(list.length, "event");
    let html = "";
    if (S.esort === "date") {
      let m = "";
      for (const e of list.sort((a, b) => a.start.localeCompare(b.start))) { const k = fmt(e.start < isoOf(midnight()) ? isoOf(midnight()) : e.start, { month: "long", year: "numeric" }); if (k !== m) { html += `<h3 class="month">${esc(k)}</h3>`; m = k; } html += eventCard(e); }
    } else html = (S.esort === "match" && equal() ? turns : (x) => x)(list.sort(S.esort === "match" ? (a, b) => b._s - a._s || a.start.localeCompare(b.start) : (a, b) => (open(b) && b.deadline ? 1 : 0) - (open(a) && a.deadline ? 1 : 0) || byDeadline(a, b))).map(eventCard).join("");
    $("#events").innerHTML = html || '<p class="empty">No events match. Try “All meetings” and “Anywhere”.</p>';
  }

  // ── programmes ──────────────────────────────────────────────────────────
  const REGION = { europe: "Europe", india: "India", global: "Worldwide", "north-america": "North America", "asia-pacific": "Asia–Pacific", "latin-america": "Latin America" };
  function prog(p) {
    const w = nextWindow(p), t = S.tracker["p-" + p.id];
    const win = w ? `<p class="window open">${esc(w.label)}: ${daysUntil(w.opens) > 0 ? `opens ${esc(fmt(w.opens))}, closes` : "closes"} ${esc(fmt(w.deadline))}, ${left(daysUntil(w.deadline))} <small class="muted">(checked ${esc(fmt(w.checked))})</small></p>`
      : `<p class="window muted">${(p.windows || []).length ? "Last known deadline has passed. " : ""}Dates are on the official page${p.verified ? "." : ". Details not checked yet."}</p>`;
    return `<article class="fcard ${esc(p.side || "both")}" data-pid="${esc(p.id)}"><h3><a href="${href(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a></h3><p class="muted">${esc(p.funder)}, ${esc(REGION[p.region] || p.region)}</p>
      <p class="badges">${p.side === "stars" || p.side === "quantum" ? `<span class="b half-b">${esc(SIDES.find((x) => x[0] === p.side)[1])}</span>` : '<span class="b">Either half</span>'}${p.length ? `<span class="b">${esc(p.length)}</span>` : ""}${p.final ? '<span class="b go">Final-year students can apply</span>' : ""}</p>${win}<p>${esc(p.who)}</p><p><b>For ${esc(first())}:</b> ${esc(p.fit)}</p>
      <button class="btn ghost${t ? " on" : ""}" data-act="track-p">${t ? "★ Tracked" : "☆ Track"}</button></article>`;
  }
  function renderShort() {
    const ads = S.jobs.filter((j) => (j.kind === "internship" || j.kind === "fellowship") && open(j) && !S.hidden.has(j.id) && onSide(sideOf(j))).sort(SORTS.match);
    $("#short").innerHTML = `<h2>Short projects and visits</h2><p class="muted">A few months on a real problem with another group, during your PhD. Those with a date come first; the coloured edge shows which half of your work each one serves. Agree it with your supervisor before you apply.</p>
      <div class="fgrid">${progs("short").filter((p) => onSide(p.side)).sort(byWindow).map(prog).join("")}</div>
      <h2>Live adverts: visits, internships and fellowships</h2>${ads.length ? (equal() ? turns(ads) : ads).slice(0, 40).map(card).join("") : '<p class="empty">None live today. The boards are read again tomorrow morning.</p>'}`;
  }
  const GROUPS = [["spectra", "Neural networks that read stellar spectra"], ["bayes", "Honest uncertainties: Bayesian and generative networks for stars"], ["surveys", "Stellar spectroscopy, star quakes and cool stars"],
    ["memory", "Quantum memory and EIT"], ["qram", "Quantum random access memory"], ["theory", "Rydberg photons and gates: theory"], ["labs", "Rydberg quantum optics: experiments"]];
  function person(p) {
    const t = S.tracker["w-" + p.id], where = [p.city, L().countries[p.country] || p.country].filter(Boolean).join(", ");
    return `<article class="fcard person ${personSide(p)}" data-wid="${esc(p.id)}"><h3><a href="${href(p.page)}" target="_blank" rel="noopener">${esc(p.name)}</a></h3>
      <p class="muted">${esc(p.role)}, ${esc(p.institute)}. ${flag(p.country)} ${esc(where)}</p>${p.start ? '<p class="badges"><span class="b go">Write to first</span></p>' : ""}
      <p>${esc(p.why)}</p><p><b>You could:</b> ${esc(p.idea)}</p>
      ${p.paper ? `<p class="read">Read first: <a href="${href(p.paper.url)}" target="_blank" rel="noopener">${esc(p.paper.title)}</a> (${esc(p.paper.year)})</p>` : ""}
      <div class="row"><a class="btn ghost" href="${href(p.page)}" target="_blank" rel="noopener">Their page</a><button class="btn ghost${t ? " on" : ""}" data-act="track-w">${t ? "★ Tracked" : "☆ Track"}</button></div></article>`;
  }
  function renderPeople() {
    const names = (k) => folk().filter((p) => p.start && personSide(p) === k).map((p) => esc(p.name)).join(", ");
    const groups = (k) => GROUPS.map(([g, h]) => [h, folk().filter((p) => p.group === g && personSide(p) === k)]).filter(([, l]) => l.length);
    const letters = (S.data.templates || []).map((t) => `<article class="panel tpl"><h3>${esc(t.name)}</h3><p class="muted">Subject: ${esc(t.subject)}</p><pre>${esc(t.body)}</pre><button class="btn ghost" data-act="copy" data-tpl="${esc(t.id)}">Copy letter</button></article>`).join("");
    $("#people").innerHTML = `<h2>People to write to</h2><p class="muted">Groups whose recent or best-known work sits next to yours, anywhere in the world. Posts change, so confirm on their page before you write.</p>
      <ol class="steps"><li>Tell your supervisor before you propose anything to another group.</li><li>Read one recent paper of theirs and ask one specific question.</li><li>Keep it under 200 words, with one request and, if you can, one figure.</li><li>Take the e-mail address from their own page. Attach an up-to-date CV.</li><li>No reply in ten days? One short follow-up, then move on.</li></ol>` +
      SIDES.filter(([k]) => onSide(k)).map(([k, name]) => `<section class="people-half ${k}"><h2>${name} <small>${folk().filter((p) => personSide(p) === k).length}</small></h2>${names(k) ? `<p class="muted">Start with ${names(k)}.</p>` : ""}` +
        groups(k).map(([h, l]) => `<h3 class="month">${esc(h)}</h3><div class="fgrid">${l.map(person).join("")}</div>`).join("") + "</section>").join("") + (letters ? `<h2>Letters to adapt</h2><p class="muted">Replace everything in square brackets. A letter that could go to anyone usually gets no answer.</p><div class="letters">${letters}</div>` : "");
  }

  // ── tracker ─────────────────────────────────────────────────────────────
  const STATUS = [["saved", "Saved"], ["preparing", "Preparing"], ["applied", "Applied"], ["interview", "Interview"], ["offer", "Offer / accepted"], ["closed", "Closed"]];
  const DOCS = [["cv", "CV"], ["letter", "Motivation letter"], ["marks", "Transcript"], ["english", "English proof"], ["refs", "Referees asked"], ["mail", "Wrote to the lab"], ["abstract", "Abstract"]];
  const status = (k) => (STATUS.find((s) => s[0] === k) || STATUS[0])[1];
  function save() { store.set("tracker", S.tracker); const n = Object.keys(S.tracker).length; $("#tcount").textContent = n || ""; }
  function track(id, o) { if (S.tracker[id]) delete S.tracker[id]; else { S.tracker[id] = { id, org: "", location: "", deadline: "", status: "saved", added: isoOf(new Date()), followup: "", notes: "", docs: {}, ...o }; celebrate(); } save(); }
  function tcard(t) {
    const d = daysUntil(t.deadline);
    return `<article class="tcard" data-tid="${esc(t.id)}"><a href="${href(t.url)}" target="_blank" rel="noopener">${esc(t.title)}</a><span class="muted">${esc([t.org, t.location].filter(Boolean).join(", "))}</span>
      <span class="dl ${d === null ? "none" : d < 0 ? "past" : d <= 7 ? "urgent" : ""}">${t.deadline ? (d < 0 ? `Closed ${esc(fmt(t.deadline))}` : `${esc(fmt(t.deadline))}, ${left(d)}`) : "No deadline set"}</span>
      <label>Status <select data-t="status">${STATUS.map(([k, l]) => `<option value="${k}"${t.status === k ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      <label>Deadline <input type="date" data-t="deadline" value="${esc(t.deadline || "")}"></label><label>Follow up on <input type="date" data-t="followup" value="${esc(t.followup || "")}"></label>
      <div class="docs">${DOCS.map(([k, l]) => `<label><input type="checkbox" data-doc="${k}"${t.docs && t.docs[k] ? " checked" : ""}> ${l}</label>`).join("")}</div>
      <textarea data-t="notes" rows="2" aria-label="Notes" placeholder="Notes: contact, what to stress">${esc(t.notes || "")}</textarea><button class="link" data-act="untrack">Remove</button></article>`;
  }
  function renderTracker() {
    const items = Object.values(S.tracker);
    $("#board").innerHTML = items.length ? STATUS.map(([k, l]) => { const c = items.filter((t) => (t.status || "saved") === k).sort(byDeadline); return `<section class="col"><h3>${l} <small>${c.length}</small></h3>${c.map(tcard).join("")}</section>`; }).join("")
      : '<p class="empty">Nothing tracked yet. Press ☆ Track on any opening, event, programme or person.</p>';
  }
  function ics() {
    const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Polariton//Tracker//EN", "CALSCALE:GREGORIAN"], stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const e = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/[,;]/g, (c) => "\\" + c).replace(/\r?\n/g, "\\n");
    const add = (uid, from, to, sum, t, alarm) => out.push("BEGIN:VEVENT", `UID:${uid}@polariton`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${from.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${isoOf(new Date(+date(to) + 1.5 * DAY)).replace(/-/g, "")}`,
      `SUMMARY:${e(sum)}`, `URL:${t.url || ""}`, `DESCRIPTION:${e([t.url, t.notes].filter(Boolean).join("\n"))}`, ...(alarm ? ["BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-P3D", `DESCRIPTION:${e(sum)}`, "END:VALARM"] : []), "END:VEVENT");
    for (const t of Object.values(S.tracker)) {
      if (t.deadline) add(t.id + "-d", t.deadline, t.deadline, "Deadline: " + t.title, t, true);
      if (t.followup) add(t.id + "-f", t.followup, t.followup, "Follow up: " + t.title, t, false);
      if (t.start) add(t.id + "-e", t.start, t.end || t.start, t.title + (t.location ? `, ${t.location}` : ""), t, false);
    }
    return out.concat("END:VCALENDAR").join("\r\n");
  }

  // ── search elsewhere, sources ───────────────────────────────────────────
  function renderSearch() {
    const s = (S.prof && S.prof.search) || {}, terms = (s.terms || []).length ? s.terms : ["postdoc stellar spectroscopy machine learning"], places = (s.places || []).length ? s.places : ["Europe"];
    const q = terms[S.term] || terms[0], p = places[S.place] || places[0], e = encodeURIComponent, bare = q.replace(/^postdoc /, "");
    const links = [["Quantiki postdocs", "https://www.quantiki.org/job-type/postdoc", "The quantum community's own job board"], ["AAS job register", "https://aas.org/jobregister", "The main list of astronomy postdocs. It is not read automatically, so look every week"], ["EAS job directory", "https://eas.unige.ch/jobs.jsp", "European astronomy posts"], ["INSPIRE jobs", "https://inspirehep.net/jobs", "Physics and astronomy postdocs"],
      ["EURAXESS", `https://euraxess.ec.europa.eu/jobs/search?keywords=${e(q)}`, "European research jobs, including fellowships with a host"], ["Academic Positions", "https://academicpositions.com/jobs/position/post-doc/field/quantum-physics", "Postdoc posts in Europe"],
      ["LinkedIn jobs", `https://www.linkedin.com/jobs/search/?keywords=${e(q)}&location=${e(p)}&f_TPR=r2592000`, "Adverts from the last month"], ["LinkedIn posts", `https://www.linkedin.com/search/results/content/?keywords=${e(q)}&sortBy=%22date_posted%22`, "Group leaders announcing openings"],
      ["Google jobs", `https://www.google.com/search?q=${e(q + " " + p)}&ibp=htl;jobs`, "Many job boards at once"], ["arXiv: stars, new today", "https://arxiv.org/list/astro-ph.SR/new", "Every new preprint on stars"], ["arXiv: quantum, new today", "https://arxiv.org/list/quant-ph/new", "Every new quantum physics preprint"],
      ["SciRate", "https://scirate.com/arxiv/quant-ph", "What quantum researchers are reading this week"], ["Google Scholar", `https://scholar.google.com/scholar?q=${e(bare)}&scisbd=1`, "Newest papers, and so who is hiring"]];
    $("#search").innerHTML = `<h2>Search elsewhere</h2><p class="muted">Some of these sites do not allow automatic reading, so the buttons take you there instead. When something looks good, add it to the tracker.</p>
      <div class="chips">${terms.map((t, i) => `<button data-term="${i}" aria-pressed="${t === q}">${esc(t)}</button>`).join("")}</div><div class="chips">${places.map((t, i) => `<button data-place="${i}" aria-pressed="${t === p}">${esc(t)}</button>`).join("")}</div>
      <div class="links">${links.map(([n, u, d]) => `<a class="lcard" href="${esc(u)}" target="_blank" rel="noopener"><b>${esc(n)}</b><small>${esc(d)}</small></a>`).join("")}</div>`;
  }
  const STAT = { ok: "OK", low: "Fewer than usual", empty: "Nothing found", error: "Error", robots: "Asked not to be read", unverified: "Unconfirmed address failing", pending: "Waiting for the first run" };
  function renderSources() {
    const g = {};
    for (const h of S.data.health || []) (g[h.group] = g[h.group] || []).push(h);
    $("#sources").innerHTML = `<h2>Where everything comes from</h2><p class="muted">${(S.data.health || []).length} sources, read once a day. A source that fails keeps its last good entries for up to 10 days.</p>` +
      Object.entries(g).map(([n, hs]) => `<h3 class="month">${esc(n)}</h3><div class="tablewrap"><table class="health"><thead><tr><th>Source</th><th>Status</th><th>Kept</th><th>Notes</th></tr></thead><tbody>${hs.map((h) => `<tr><td>${/^https?:/.test(h.url || "") ? `<a href="${href(h.url)}" target="_blank" rel="noopener">${esc(h.name)}</a>` : esc(h.name)}${h.verified ? "" : ` <small class="muted">(${esc(h.verification)})</small>`}</td><td><span class="st ${esc(h.status)}">${esc(STAT[h.status] || h.status)}</span></td><td>${h.kept || 0}${h.carried ? ` <small class="muted">(${h.carried} from the last run)</small>` : ""}</td><td class="muted">${esc(h.error || h.note || "")}</td></tr>`).join("")}</tbody></table></div>`).join("") + (window.Research ? Research.healthHTML() : "");
  }

  // ── tune ────────────────────────────────────────────────────────────────
  const TUNE = [["kinds.postdoc", "Postdoc positions"], ["kinds.internship", "Visits and internships"], ["kinds.fellowship", "Fellowships"], ["kinds.school", "Schools"], ["kinds.conference", "Conferences"], ["short", "A year or shorter"],
    ["regions.india", "India"], ["regions.europe", "Europe"], ["regions.north-america", "North America"], ["regions.asia-pacific", "Asia–Pacific"], ["works.wet", "Experiments"], ["works.hybrid", "Experiments and theory"], ["works.dry", "Theory and computation"]];
  function renderTune() {
    const t = store.get("tune." + S.pid, { set: {}, scale: {} }), p = S.profiles[S.pid], base = (k) => { const [a, b] = k.split("."); return b ? (p[a] || {})[b] || 0 : p[a] || 0; };
    $("#tune-body").innerHTML = `<h4>Bonus points</h4><div class="tune-grid">${TUNE.map(([k, l]) => { const v = k in (t.set || {}) ? t.set[k] : base(k); return `<label>${esc(l)} <output>${signed(v)}</output><input type="range" min="-60" max="40" data-tune="${k}" value="${v}"></label>`; }).join("")}</div>
      <h4>How much each field counts</h4><div class="tune-grid">${Object.entries(S.data.taxonomy.fields).map(([f, l]) => { const v = Math.round(100 * ((t.scale || {})[f] == null ? 1 : t.scale[f])); return `<label>${esc(l)} <output>${v}%</output><input type="range" min="0" max="200" step="10" data-scale="${f}" value="${v}"></label>`; }).join("")}</div>`;
  }
  const refresh = debounce(() => { rescore(); RENDER[S.tab](); renderNext(); }, 60);

  // ── tabs and events ─────────────────────────────────────────────────────
  const listView = () => { renderFilters(); renderList(); };
  const renderResearch = () => { if (window.Research) Research.render(); };
  const RENDER = { postdocs: listView, short: renderShort, people: renderPeople, research: renderResearch, events: renderEvents, tracker: renderTracker, search: renderSearch, sources: renderSources };
  const SIDED = new Set(["postdocs", "short", "people", "research", "events"]);
  function renderSide() {
    const box = $("#side"); box.hidden = !SIDED.has(S.tab);
    box.innerHTML = [["all", "Both halves"], ...SIDES].map(([k, l]) => `<button class="${k}" data-sideto="${k}" aria-pressed="${S.side === k}">${l}</button>`).join("");
  }
  function setSide(k) { S.side = k; if (window.Research) Research.setSide(k); }
  function show(tab) {
    if (!RENDER[tab]) tab = "postdocs";
    S.tab = tab; S.shown = 30;
    $$(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    $$(".view").forEach((v) => { v.hidden = v.id !== "view-" + (LIST.has(tab) ? "positions" : tab); });
    renderSide(); RENDER[tab](); writeURL();
  }
  function copyLetter(b) {
    const t = (S.data.templates || []).find((x) => x.id === b.dataset.tpl), pre = b.parentElement.querySelector("pre");
    const select = () => { const r = document.createRange(), sel = window.getSelection(); r.selectNodeContents(pre); sel.removeAllRanges(); sel.addRange(r); b.textContent = "Selected: now copy it"; };
    if (!t) return;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(`Subject: ${t.subject}\n\n${t.body}`).then(() => { b.textContent = "Copied"; }, select);
    else select();
  }
  function onCard(e) {
    const chip = e.target.closest("[data-sub]");
    if (chip) {
      if (S.tab === "events") { S.eq = topicLabel(chip.dataset.sub); $("#eq").value = S.eq; renderEvents(); } else { S.f.sub = [chip.dataset.sub]; update(); }
      return;
    }
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "track-p") {
      const box = b.closest("[data-pid]"), p = S.data.programmes.find((x) => x.id === box.dataset.pid), w = nextWindow(p);
      track("p-" + p.id, { title: p.name, org: p.funder, url: p.url, deadline: w ? w.deadline : "" }); box.outerHTML = prog(p); return;
    }
    if (b.dataset.act === "track-w") {
      const box = b.closest("[data-wid]"), p = folk().find((x) => x.id === box.dataset.wid);
      track("w-" + p.id, { title: "Write to " + p.name, org: p.institute, url: p.page, location: [p.city, L().countries[p.country] || p.country].join(", ") }); box.outerHTML = person(p); return;
    }
    if (b.dataset.act === "copy") { copyLetter(b); return; }
    const box = b.closest("[data-id]"), j = box && S.byId.get(box.dataset.id);
    if (!j) return;
    if (b.dataset.act === "track") track(j.id, { title: j.title, org: j.org || "", url: j.url, deadline: open(j) ? j.deadline || "" : "", location: j.location || L().countries[j.country] || "", ...(j.start ? { start: j.start, end: j.end } : {}) });
    if (b.dataset.act === "hide") { if (S.hidden.has(j.id)) S.hidden.delete(j.id); else S.hidden.add(j.id); store.set("hidden", [...S.hidden]); if (S.tab === "short") renderShort(); else { renderFilters(); renderList(); } return; }
    box.outerHTML = j.start ? eventCard(j) : card(j);
  }
  function bind() {
    $(".tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) { S.preset = null; show(b.dataset.tab); } });
    $("#side").addEventListener("click", (e) => { const b = e.target.closest("[data-sideto]"); if (b) { setSide(b.dataset.sideto); show(S.tab); } });
    $("#halves").addEventListener("click", (e) => {
      const go = e.target.closest("[data-go]");
      if (go) { S.preset = null; S.f = copy(BLANK); setSide(go.dataset.side); show(go.dataset.go); if ($(".tabs").scrollIntoView) $(".tabs").scrollIntoView({ behavior: "smooth", block: "start" }); }
    });
    $("#discs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-preset]"), p = b && PRESETS.find((x) => x.id === b.dataset.preset);
      if (!p) return;
      const off = S.preset === p.id;
      S.f = { ...copy(BLANK), ...(off ? {} : copy(p.f)) }; S.q = ""; $("#q").value = ""; S.preset = off ? null : p.id; setSide("all");
      show(p.tab); update();
      if ($(".tabs").scrollIntoView) $(".tabs").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#profile").addEventListener("change", (e) => { S.pid = e.target.value; if (window.Research) Research.setProfile(S.pid); rescore(); renderHeader(); if (!$("#tune").hidden) renderTune(); RENDER[S.tab](); writeURL(); });
    $("#theme-btn").addEventListener("click", () => { const o = ["dark", "light", "auto"], n = o[(o.indexOf(store.get("theme", "dark")) + 1) % 3]; store.set("theme", n); applyTheme(n); });
    const tune = (o) => { $("#tune").hidden = !o; $("#tune-btn").setAttribute("aria-expanded", String(o)); if (o) renderTune(); };
    $("#tune-btn").addEventListener("click", () => tune($("#tune").hidden));
    $("#tune-close").addEventListener("click", () => tune(false));
    $("#tune-reset").addEventListener("click", () => { store.del("tune." + S.pid); renderTune(); refresh(); });
    $("#tune").addEventListener("input", (e) => {
      const el = e.target, t = store.get("tune." + S.pid, { set: {}, scale: {} });
      if (el.dataset.tune) { t.set[el.dataset.tune] = +el.value; el.previousElementSibling.textContent = signed(+el.value); }
      if (el.dataset.scale) { t.scale[el.dataset.scale] = +el.value / 100; el.previousElementSibling.textContent = el.value + "%"; }
      store.set("tune." + S.pid, t); refresh();
    });
    const F = $("#filters");
    F.addEventListener("change", (e) => {
      const el = e.target, k = el.dataset.f;
      if (!k) return;
      S.preset = null;
      if (ARR.includes(k)) { const s = new Set(S.f[k]); if (el.checked) s.add(el.value); else s.delete(el.value); S.f[k] = [...s]; }
      else if (BOOL.includes(k)) S.f[k] = el.checked; else S.f[k] = k === "min" ? +el.value : el.value;
      update();
    });
    F.addEventListener("input", (e) => { if (e.target.dataset.f === "min") $("#minout").textContent = e.target.value; });
    F.addEventListener("click", (e) => {
      if (e.target.closest("[data-act=reset]")) { S.f = copy(BLANK); S.q = ""; $("#q").value = ""; S.preset = null; update(); return; }
      const s = e.target.closest("summary");
      if (s && !e.target.closest("input")) { const f = s.parentElement.dataset.field; if (S.open.has(f)) S.open.delete(f); else S.open.add(f); }
    });
    $("#ftoggle").addEventListener("click", () => F.classList.toggle("open"));
    const go = debounce(() => { S.shown = 30; writeURL(); renderList(); }, 140), eg = debounce(renderEvents, 140);
    $("#q").addEventListener("input", (e) => { S.q = e.target.value.trim(); go(); });
    $("#eq").addEventListener("input", (e) => { S.eq = e.target.value.trim(); eg(); });
    $("#sort").addEventListener("change", (e) => { S.sort = e.target.value; writeURL(); renderList(); });
    $("#esort").addEventListener("change", (e) => { S.esort = e.target.value; renderEvents(); });
    $("#echips").addEventListener("click", (e) => { const b = e.target.closest("[data-ek]"); if (!b) return; const k = b.dataset.ek; S.ef[k] = b.dataset.ev || !S.ef[k]; renderEvents(); });
    $("#more").addEventListener("click", () => { S.shown += 30; renderList(); });
    for (const id of ["#list", "#events", "#extra", "#short", "#people"]) $(id).addEventListener("click", onCard);
    const B = $("#board"), of = (el) => { const a = el.closest("[data-tid]"); return a && S.tracker[a.dataset.tid]; };
    B.addEventListener("change", (e) => { const el = e.target, t = of(el); if (!t) return; if (el.dataset.t) t[el.dataset.t] = el.value; if (el.dataset.doc) { t.docs = t.docs || {}; t.docs[el.dataset.doc] = el.checked; } save(); if (el.dataset.t === "status" || el.dataset.t === "deadline") renderTracker(); });
    B.addEventListener("click", (e) => { const t = e.target.closest("[data-act=untrack]") && of(e.target); if (t) { delete S.tracker[t.id]; save(); renderTracker(); } });
    $("#add-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const o = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, String(v).trim()]));
      if (!o.title) return;
      track("m-" + Date.now(), o); e.target.reset(); renderTracker();
    });
    $("#ics").addEventListener("click", () => download("polariton-deadlines.ics", ics(), "text/calendar"));
    $("#export").addEventListener("click", () => download(`polariton-backup-${isoOf(new Date())}.json`, JSON.stringify({ tracker: S.tracker, hidden: [...S.hidden], saved: window.Research ? Research.exportSaved() : {} }, null, 1), "application/json"));
    $("#import").addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try { const d = JSON.parse(await f.text()); if (!d.tracker) throw new Error("no tracker"); Object.assign(S.tracker, d.tracker); (d.hidden || []).forEach((id) => S.hidden.add(id)); store.set("hidden", [...S.hidden]); if (window.Research) Research.importSaved(d.saved); save(); renderTracker(); } catch (err) { alert("That file is not a Polariton backup."); }
      e.target.value = "";
    });
    $("#search").addEventListener("click", (e) => { const b = e.target.closest("[data-term],[data-place]"); if (!b) return; if (b.dataset.term) S.term = +b.dataset.term; else S.place = +b.dataset.place; renderSearch(); });
    document.addEventListener("keydown", (e) => { if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "")) { e.preventDefault(); (S.tab === "events" ? $("#eq") : S.tab === "research" ? $("#rq") : $("#q")).focus(); } });
  }

  async function init() {
    applyTheme(store.get("theme", "dark"));
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
    readURL(); bind();
    $("#q").value = S.q; $("#sort").value = S.sort;
    const research = window.Research ? Research.load() : Promise.resolve();
    let d;
    try {
      const r = await fetch("jobs.json?v=" + Date.now(), { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      d = await r.json();
    } catch (err) {
      $("#today").textContent = "No data yet. The first run on GitHub writes it, and takes about ten minutes.";
      $("#list").innerHTML = '<p class="empty">See RUNBOOK.md, step 1. If the site worked before, check your connection and reload.</p>';
      $(".next").hidden = true;
      await research;
      show("research");
      return;
    }
    S.data = d; S.jobs = d.jobs || []; S.events = d.events || [];
    S.byId = new Map([...S.jobs, ...S.events].map((x) => [x.id, x]));
    S.ctx = LHScore.makeContext({ taxonomy: d.taxonomy, labels: d.labels, soft_cap: d.profiles.soft_cap, pin_floor: d.profiles.pin_floor });
    for (const p of d.profiles.list) S.profiles[p.id] = p;
    if (!S.profiles[S.pid]) S.pid = d.profiles.default;
    if (window.Research) { Research.setProfile(S.pid); Research.setSide(S.side); }
    rescore(); renderHeader(); save(); show(S.tab);
    research.then(() => { renderHeader(); if (S.tab === "research" || S.tab === "sources") RENDER[S.tab](); });
    store.set("lastVisit", new Date().toISOString());
    window.Polariton = { state: S };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
