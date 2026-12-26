// Clicks through the whole site in a headless DOM and fails on any script error.
//   npm install jsdom@24
//   python scraper/scrape.py --offline --out /tmp/jobs.json && python scraper/news.py --offline --out /tmp/news.json
//   node tests/ui/ui_smoke.js /tmp/jobs.json /tmp/news.json
const fs = require("fs"), path = require("path"), { JSDOM, VirtualConsole } = require("jsdom");
const DOCS = path.join(__dirname, "..", "..", "docs"), read = (f) => fs.readFileSync(path.join(DOCS, f), "utf8");
const data = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), news = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const errors = [], vc = new VirtualConsole();
vc.on("jsdomError", (e) => { if (!/Not implemented/.test(e.message)) errors.push(e.message); });
vc.on("error", (e) => errors.push(String(e)));
const dom = new JSDOM(read("index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { url: "https://example.org/polariton/", runScripts: "outside-only", pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window, d = w.document;
const RealDate = w.Date, T0 = RealDate.parse("2026-12-26T09:00:00");
w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(T0); } static now() { return T0; } };
w.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(JSON.stringify(/news\.json/.test(url) ? news : data)) });
for (const f of ["score.js", "scene.js", "lab.js", "research.js", "app.js"]) w.eval(read(f));
const $ = (s) => d.querySelector(s), $$ = (s) => [...d.querySelectorAll(s)], tick = (n = 30) => new Promise((r) => setTimeout(r, n));
const ok = (c, m) => { if (c) console.log("  ok  " + m); else errors.push("FAIL: " + m); };
const click = async (el) => { el.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await tick(); };
const change = async (el, v) => { if (v !== undefined) el.value = v; el.dispatchEvent(new w.Event("change", { bubbles: true })); await tick(); };
const type = async (el, v) => { el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); await tick(220); };
const tab = (t) => click($(`.tabs [data-tab="${t}"]`)), cards = () => $$("#list .job"), job = (el) => data.jobs.find((j) => j.id === el.dataset.id), papers = () => $$("#rlist .paper");
(async () => {
  await tick(80);
  ok(/Avirup/.test($("#hello").textContent) && /postdoc adverts? (is|are) open/.test($("#today").textContent), "hero greets him and sums up the day");
  ok(!$("#portrait").hidden && $("#portrait img").getAttribute("src") === "avirup.svg", "his avatar is shown");
  const q0 = $("#quip").textContent; await click($("#portrait")); ok(q0 && $("#quip").textContent !== q0, "tapping the avatar changes the line");
  const n0 = cards().length;
  ok(n0 >= 5 && cards().every((c) => job(c).kind === "postdoc"), `Postdoc tab (${n0} cards)`);
  const sides = () => cards().map((c) => (c.classList.contains("stars") ? "stars" : c.classList.contains("quantum") ? "quantum" : "both")).join(" ");
  ok(/^stars quantum stars quantum/.test(sides()) && /Why \d+/.test(cards()[0].textContent), "stars and quantum take turns at the top, with reasons");
  ok($$("#halves .half").length === 2 && $$("#halves .nums button").length === 10 && /Avirup/.test(d.title), "two equal halves in the header, and only his name");
  await click($('#side [data-sideto="stars"]')); ok(cards().length > 0 && !/quantum/.test(sides()), "the switch shows the stars half");
  await click($('#side [data-sideto="quantum"]')); ok(cards().length > 0 && !/stars/.test(sides()), "and the quantum half"); await click($('#side [data-sideto="all"]'));
  ok($$("#extra .fcard").length === data.programmes.filter((x) => x.kind === "fellowship").length, "postdoc fellowships sit under the adverts");
  await click($('#discs [data-preset="core"]'));
  ok(cards().length > 0 && cards().length <= n0 && cards().every((c) => job(c).topics.some((t) => /^(qmem\.(memory|eit)|atoms\.|qopt\.optics|astroml\.ml|astro\.stellar|ml\.sci)/.test(t))), "quick pick keeps what is closest to his work");
  await click($('#filters [data-act="reset"]'));
  await type($("#q"), "rydberg stuttgart"); ok(cards().length === 1, "search works"); await type($("#q"), "");
  await change($("#sort"), "deadline"); const dl = cards().map((c) => job(c).deadline).filter(Boolean); ok(dl.join() === [...dl].sort().join(), "deadline sort is in order"); await change($("#sort"), "match");
  await click(cards()[0].querySelector('[data-act="track"]')); ok($("#tcount").textContent === "1", "tracking an opening");
  const hid = cards()[1].dataset.id; await click(cards()[1].querySelector('[data-act="hide"]')); ok(!cards().some((c) => c.dataset.id === hid), "hiding an opening");

  await tab("research");
  ok(!$("#view-research").hidden && papers().length === news.items.length, `latest research (${papers().length} items)`);
  await click($('#rkinds [data-rkind="paper"]')); ok(papers().length === news.items.filter((i) => i.kind === "paper").length, "preprints only");
  await click($('#rkinds [data-rkind="all"]'));
  await type($("#rq"), "no such words anywhere"); ok(papers().length === 0, "research search can come up empty"); await type($("#rq"), "");
  await change($("#rsort"), "newest"); const dates = papers().map((p) => news.items.find((i) => i.id === p.dataset.rid).date); ok(dates.join() === [...dates].sort().reverse().join(), "newest first");
  await click(papers()[0].querySelector('[data-ract="save"]')); await click($('#rkinds [data-rkind="saved"]')); ok(papers().length === 1, "reading list keeps a saved item");
  ok(Object.keys(JSON.parse(w.localStorage.getItem("po.saved"))).length === 1, "and stores it");
  await click($('#rkinds [data-rkind="all"]'));

  await change($("#profile"), "astro-ml"); await tab("postdocs"); ok(/^stars/.test(sides()), "ranking for stars first"); await change($("#profile"), "balanced");
  await tab("events"); ok($$("#events .event").length >= 8, `events timeline (${$$("#events .event").length})`);
  await tab("short"); const shorts = data.programmes.filter((x) => x.kind === "short").length;
  ok(!$("#view-short").hidden && $$("#short .fcard").length === shorts && $$("#short .job").length >= 1, `short projects (${shorts} routes, ${$$("#short .job").length} live adverts)`);
  await tab("people");
  ok(!$("#view-people").hidden && $$("#people .person").length === data.people.length && $$("#people .tpl").length === data.templates.length, `people to write to (${$$("#people .person").length})`);
  ok($$("#people .person a").every((a) => /^https?:\/\//.test(a.href)), "every link on the people page is a web address");
  await click($('#people [data-wid="petrosyan"] [data-act="track-w"]')); ok($("#tcount").textContent === "2" && /Tracked/.test($('#people [data-wid="petrosyan"]').textContent), "a person can be tracked");
  await click($('#people [data-wid="petrosyan"] [data-act="track-w"]')); ok($("#tcount").textContent === "1", "and untracked");
  await click($('#people [data-act="copy"]')); ok(/Selected|Copied/.test($('#people [data-act="copy"]').textContent), "a letter can be copied");
  await tab("tracker"); ok($$("#board .tcard").length === 1, "tracker shows what was tracked");
  await tab("search"); ok($$("#search .lcard").length >= 8, "search elsewhere");
  await tab("sources"); ok($$("#sources tbody tr").length >= data.health.length, "sources table");
  await tab("postdocs"); const sc = () => w.Polariton.state.jobs.filter((j) => j.region === "europe")[0]._s, before = sc();
  await click($("#tune-btn")); await type($('[data-tune="regions.europe"]'), "-60"); ok(sc() < before, `tuning lowers Europe (${before} to ${sc()})`); await click($("#tune-reset")); await tick(120); ok(sc() === before, "reset puts it back");
  const L = w.Lab, dip = (T, m, nm) => { const f = L.spectrum(T, m), i = Math.round(((nm - 380) / 340) * 149); return f[i] / f[i + 5]; };
  ok(dip(9500, 0, 656.3) < dip(5000, 0, 656.3) && dip(4800, 0, 517.5) < dip(4800, -1.8, 517.5), "hydrogen lines deepen in hot stars, metal lines with more metals");
  $("#st").value = 5760; $("#sm").value = 0; $("#sn").value = 5; L.observe(); const tight = L.star.sum.sT; $("#sn").value = 40; L.observe();
  ok(Math.abs(L.star.post.reduce((a, b) => a + b, 0) - 1) < 1e-9 && L.star.sum.sT > tight, `more noise, wider answer (${Math.round(tight)} K to ${Math.round(L.star.sum.sT)} K)`);
  let hit = 0; for (let k = 0; k < 120; k++) { $("#sn").value = 20; L.star.eps = null; L.observe(); if (Math.abs(L.star.sum.T - L.star.T) < 2 * L.star.sum.sT) hit++; } ok(hit >= 104, `error bars are honest: ${hit} of 120 stars within two of them`);
  await click($('[data-exp="qram"]')); ok(!$('[data-bench="qram"]').hidden && $('[data-bench="star"]').hidden && L.chosen().length === 2, "the quantum memory bench asks two cells at once");
  await click($("#askall")); ok(L.chosen().length === 8, "or all eight");
  ok(w.Scene.mix(0, 0.5).light === 0 && w.Scene.mix(1, 0.1).light > w.Scene.mix(1, 0.9).light && w.Scene.mix(1, 0.5).light > w.Scene.mix(0.2, 0.5).light, "the polariton is more light with a stronger control field and thinner cloud");
  console.log(errors.length ? "\n" + errors.join("\n") : "\nAll checks passed, no script errors."); process.exit(errors.length ? 1 : 0);
})();
