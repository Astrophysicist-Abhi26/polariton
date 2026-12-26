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
for (const f of ["score.js", "scene.js", "research.js", "app.js"]) w.eval(read(f));
const $ = (s) => d.querySelector(s), $$ = (s) => [...d.querySelectorAll(s)], tick = (n = 30) => new Promise((r) => setTimeout(r, n));
const ok = (c, m) => { if (c) console.log("  ok  " + m); else errors.push("FAIL: " + m); };
const click = async (el) => { el.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await tick(); };
const change = async (el, v) => { if (v !== undefined) el.value = v; el.dispatchEvent(new w.Event("change", { bubbles: true })); await tick(); };
const type = async (el, v) => { el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); await tick(220); };
const tab = (t) => click($(`.tabs [data-tab="${t}"]`)), cards = () => $$("#list .job"), job = (el) => data.jobs.find((j) => j.id === el.dataset.id), papers = () => $$("#rlist .paper");
(async () => {
  await tick(80);
  ok(/Avirup/.test($("#hello").textContent) && /PhD adverts? (is|are) open/.test($("#today").textContent), "hero greets him and sums up the day");
  ok(!$("#portrait").hidden && $("#portrait img").getAttribute("src") === "avirup.svg", "his avatar is shown");
  const q0 = $("#quip").textContent; await click($("#portrait")); ok(q0 && $("#quip").textContent !== q0, "tapping the avatar changes the line");
  const n0 = cards().length;
  ok(n0 >= 5 && cards().every((c) => job(c).kind === "phd"), `PhD tab (${n0} cards)`);
  ok(/memory/i.test(cards()[0].textContent) && /Why \d+/.test(cards()[0].textContent), "a quantum-memory PhD leads, with its reasons");
  await click($('#discs [data-preset="core"]'));
  ok(cards().length > 0 && cards().length < n0 && cards().every((c) => job(c).topics.some((t) => /qmem\.memory|qmem\.eit|atoms\.rydberg/.test(t))), "quick pick filters to memory and Rydberg");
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

  await change($("#profile"), "astro-ml"); await tab("ai"); ok(cards().length >= 1 && cards().every((c) => job(c).topics.some((t) => /^(astroml|astro|ml)\./.test(t))), "AI and stars tab"); await change($("#profile"), "quantum");
  await tab("events"); ok($$("#events .event").length >= 8, `events timeline (${$$("#events .event").length})`);
  await tab("programmes"); ok($$("#programmes .fcard").length === data.programmes.length, "all programmes shown");
  await tab("tracker"); ok($$("#board .tcard").length === 1, "tracker shows what was tracked");
  await tab("search"); ok($$("#search .lcard").length >= 8, "search elsewhere");
  await tab("sources"); ok($$("#sources tbody tr").length >= data.health.length, "sources table");
  await tab("phds"); const sc = () => w.Polariton.state.jobs.filter((j) => j.region === "europe")[0]._s, before = sc();
  await click($("#tune-btn")); await type($('[data-tune="regions.europe"]'), "-60"); ok(sc() < before, `tuning lowers Europe (${before} to ${sc()})`); await click($("#tune-reset")); await tick(120); ok(sc() === before, "reset puts it back");
  ok(w.Scene.mix(0, 0.5).light === 0 && w.Scene.mix(1, 0.1).light > w.Scene.mix(1, 0.9).light && w.Scene.mix(1, 0.5).light > w.Scene.mix(0.2, 0.5).light, "the polariton is more light with a stronger control field and thinner cloud");
  console.log(errors.length ? "\n" + errors.join("\n") : "\nAll checks passed, no script errors."); process.exit(errors.length ? 1 : 0);
})();
