#!/usr/bin/env python3
"""
The "Latest research" window: new preprints, journal articles and research news in Avirup's fields.

  news.yaml lists the feeds  ->  read each one  ->  keep what is on topic  ->  file it under threads
  ->  compare with his research summary  ->  merge with what was there yesterday  ->  docs/news.json

Titles, authors, a short excerpt and a link are kept; the reading happens on the original page.
A feed that fails keeps the items it gave before, until they age out.

  python scraper/news.py                 all feeds
  python scraper/news.py --only arXiv    feeds whose name contains a word
"""

import argparse
import datetime as dt
import email.utils
import hashlib
import json
import os
import re
import sys
import time
import xml.etree.ElementTree as ET

import yaml

import common as C
import cvmatch
import taxonomy as T

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CONFIG = os.path.join(HERE, "news.yaml")
OUT = os.path.join(ROOT, "docs", "news.json")
ARXIV_API = "https://export.arxiv.org/api/query"
CROSSREF_API = "https://api.crossref.org/journals/{issn}/works"
ARXIV_GAP = float(os.environ.get("PL_ARXIV_GAP", "4"))     # arXiv asks for at least 3 seconds between calls
SUMMARY = {"paper": 620, "journal": 300, "news": 260}      # characters kept from each item

THREADS = {
    "astroml": "AI for astronomy",
    "spectra": "Stellar spectra & parameters",
    "trust": "Uncertainty & Bayesian networks",
    "stars": "Stars & astrophysics",
    "memory": "Quantum memory & QRAM",
    "eit": "EIT, slow light & polaritons",
    "rydberg": "Rydberg & neutral atoms",
    "optics": "Quantum optics & photonics",
    "computing": "Quantum computing & information",
}
SIDES = {"stars": ["astroml", "spectra", "trust", "stars"], "quantum": ["memory", "eit", "rydberg", "optics", "computing"]}      # the two halves of his work
_SPECTRA = re.compile(r"\bstellar (parameters?|labels?|spectr\w+|abundances?|atmospheres?)\b|\beffective temperatures?\b|\bsurface gravit\w+|\bspectroscopic surveys?\b", re.I)
_QUANTUM = ("qmem", "atoms", "qopt", "qinfo")


def threads(title, text, always=None):
    """Which threads an item belongs to. `always` is the feed's own thread."""
    tags = {sid for sid, _ in T.tag(title, text)}
    fields = {T.field_of(t) for t in tags}
    astro = bool(fields & {"astro", "astroml"})
    out = []
    if "qmem.memory" in tags:
        out.append("memory")
    if "qmem.eit" in tags:
        out.append("eit")
    if "atoms" in fields:
        out.append("rydberg")
    if "qopt.optics" in tags or "qmem.network" in tags:
        out.append("optics")
    if fields & {"qinfo"}:
        out.append("computing")
    if "astroml.ml" in tags or (astro and fields & {"ml"}):
        out.append("astroml")
    elif astro and not fields & set(_QUANTUM):
        out.append("stars")
    if astro and _SPECTRA.search(f"{title} {text}"):
        out.append("spectra")
    if "ml.sci" in tags and not fields & set(_QUANTUM):
        out.append("trust")
    if always and always not in out:
        out.insert(0, always)
    return out


# ── reading feeds ──────────────────────────────────────────────────────────
def _local(tag):
    return tag.rsplit("}", 1)[-1].lower()


def _children(node, *names):
    return [c for c in node if _local(c.tag) in names]


def _first(node, *names):
    for name in names:
        for c in node:
            if _local(c.tag) == name and ((c.text or "").strip() or len(c) or c.get("href")):
                return c
    return None


def _textof(node):
    return "" if node is None else "".join(node.itertext()).strip()


def to_date(value):
    """ISO date from an RFC 822 ("Fri, 25 Dec 2026 10:00:00 GMT") or ISO 8601 string, else ""."""
    v = (value or "").strip()
    if not v:
        return ""
    m = re.match(r"(\d{4}-\d{2}-\d{2})", v)
    if m:
        return m.group(1)
    try:
        return email.utils.parsedate_to_datetime(v).date().isoformat()
    except (TypeError, ValueError, IndexError):
        return ""


def _authors(names):
    names = [C.clean(n) for n in names if C.clean(n)]
    return ", ".join(names[:6]) + (" et al." if len(names) > 6 else "")


_APS = re.compile(r"^\s*Author\(s\):\s*(.+?)(?:\n|<br\s*/?>|</p>)", re.I | re.S)
_NATURE = re.compile(r"^\s*Nature[^;]{0,60}, Published online: [^;]+;\s*(?:doi:\S+)?\s*", re.I)
_NOTICE = re.compile(r"^(author |publisher |addendum:? )?(correction|erratum|retraction)\b", re.I)
_TAIL = re.compile(r"\s*(\[Phys(?:ics|\. Rev\.)[^\]]*\][^\n]*$|The post .{0,200} appeared first on .*$|Read more\s*(?:…|\.\.\.)?$)", re.I | re.S)


def parse_feed(xml, src):
    """RSS 2.0, RDF (APS, Nature) or Atom -> raw items. Raises ValueError when it is not a feed."""
    try:
        root = ET.fromstring(xml.strip() if isinstance(xml, str) else xml)
    except ET.ParseError as e:
        raise ValueError(f"not a feed: {e}") from e
    nodes = [n for n in root.iter() if _local(n.tag) in ("item", "entry")]
    out = []
    for n in nodes:
        title = C.html_text(_textof(_first(n, "title")))
        link = ""
        for ln in _children(n, "link"):
            if ln.get("href") and ln.get("rel", "alternate") == "alternate":
                link = ln.get("href")
                break
            link = link or (ln.text or "").strip()
        body = _textof(_first(n, "description", "summary", "encoded", "content"))
        authors = [_textof(_first(a, "name")) or _textof(a) for a in _children(n, "author", "creator")]
        aps = _APS.search(body)
        if aps:
            authors = authors or [C.html_text(aps.group(1))]
            body = body[aps.end():]
        text = C.clean(C.html_text(body))
        text = _TAIL.sub("", _NATURE.sub("", text)).strip()
        date = to_date(_textof(_first(n, "published", "pubdate", "date", "publicationdate", "updated")))
        if title and link.startswith("http"):
            out.append({"title": title, "url": link.strip(), "text": text, "authors": _authors(authors), "date": date})
    return out


def parse_arxiv(xml):
    out = []
    for it in parse_feed(xml, {}):
        m = re.search(r"arxiv\.org/abs/(.+?)(v\d+)?$", it["url"])
        if not m:
            continue                                        # the API reports errors as an entry too
        it.update(arxiv=m.group(1), url=f"https://arxiv.org/abs/{m.group(1)}")
        out.append(it)
    return out


def parse_crossref(data):
    """Crossref's works list (the public index publishers deposit to) -> raw items. Abstracts are often missing."""
    out = []
    for w in ((data or {}).get("message") or {}).get("items") or []:
        title = C.clean(C.html_text(" ".join(w.get("title") or [])))
        if not title or _NOTICE.search(title) or not str(w.get("URL", "")).startswith("http"):
            continue
        day = ""
        for key in ("published-online", "published", "created"):
            parts = ((w.get(key) or {}).get("date-parts") or [[]])[0]
            if len(parts) >= 3:                              # a month alone says too little
                day = f"{parts[0]:04d}-{parts[1]:02d}-{parts[2]:02d}"
                break
        authors = [" ".join(x for x in (a.get("given"), a.get("family")) if x) for a in w.get("author") or []]
        text = C.clean(C.html_text(w.get("abstract") or ""))
        out.append({"title": title, "url": w["URL"], "text": re.sub(r"^Abstract\s+", "", text), "authors": _authors(authors), "date": day})
    return out


def read(src):
    if src["type"] == "arxiv":
        r = C.get(ARXIV_API, feed=True, timeout=60, params={"search_query": src["query"], "sortBy": "submittedDate", "sortOrder": "descending",
                                                            "start": 0, "max_results": int(src.get("max", 25))})
        return parse_arxiv(r.text)
    if src["type"] == "crossref":
        r = C.get(CROSSREF_API.format(issn=src["issn"]), feed=True, timeout=60,
                  params={"rows": int(src.get("max", 40)), "sort": "created", "order": "desc", "filter": "type:journal-article",
                          "select": "title,URL,author,created,published,published-online,abstract"})
        return parse_crossref(r.json())
    return parse_feed(C.get(src["url"], feed=True, timeout=45).content, src)


# ── filtering and merging ──────────────────────────────────────────────────
def item_id(raw):
    return "ax-" + raw["arxiv"] if raw.get("arxiv") else "n-" + hashlib.sha1(raw["url"].split("?")[0].encode()).hexdigest()[:14]


def shape(raw, src, match, today):
    """A raw feed item -> what the site shows, or None when it is off topic or too old."""
    kind = src["kind"]
    hay = raw["title"] + " " + raw["text"]
    if src.get("match") and not re.search(match[src["match"]], hay, re.I):
        return None
    found = threads(raw["title"], raw["text"][:3000], src.get("thread"))
    if not found:
        return None
    date = raw["date"] or today
    date = min(date, today)                                  # journals sometimes carry a future issue date
    return {"id": item_id(raw), "kind": kind, "title": raw["title"][:300], "url": raw["url"], "source": src["name"],
            "authors": raw["authors"][:300], "date": date, "summary": C.truncate(raw["text"], SUMMARY[kind]), "threads": found,
            **({"arxiv": raw["arxiv"]} if raw.get("arxiv") else {})}


def side(item):
    """Which half of his work an item is for. One that touches both counts for the stars, where fewer papers appear."""
    return "stars" if set(item["threads"]) & set(SIDES["stars"]) else "quantum"


def share(items, limit):
    """At most `limit` items, half for each side. Room that one side does not need goes to the other. `items` come newest first."""
    halves = {k: [i for i in items if side(i) == k] for k in SIDES}
    small = min(halves, key=lambda k: len(halves[k]))
    n = min(len(halves[small]), limit // 2)
    keep = {id(i) for k, h in halves.items() for i in h[:n if k == small else limit - n]}
    return [i for i in items if id(i) in keep]


def merge(new, old, keep_days, limit, today):
    """Yesterday's items plus today's, de-duplicated, aged out and capped per kind."""
    t = dt.date.fromisoformat(today)
    seen = {i["id"]: dict(i) for i in old or []}
    fresh = {}
    for i in new:
        if i["id"] in fresh:                                 # two searches found the same paper
            have = fresh[i["id"]]
            have["threads"] += [x for x in i["threads"] if x not in have["threads"]]
        else:
            fresh[i["id"]] = i
    for k, i in fresh.items():
        was = seen.get(k)
        i["first_seen"] = (was or {}).get("first_seen") or today
        if was and not i.get("date"):
            i["date"] = was["date"]
        seen[k] = i
    alive = [i for i in sorted(seen.values(), key=lambda x: (x["date"], x.get("first_seen", ""), x["id"]), reverse=True)
             if (t - dt.date.fromisoformat(i["date"])).days <= keep_days.get(i["kind"], 30)]
    kept = {id(i) for kind in {i["kind"] for i in alive} for i in share([i for i in alive if i["kind"] == kind], limit.get(kind, 200))}
    return [i for i in alive if id(i) in kept]


def rank(items):
    """How close each item is to his own papers, 0-1."""
    path = os.path.join(HERE, "cv", "avirup.txt")
    if not items or not os.path.exists(path):
        return items
    with open(path, encoding="utf-8") as f:
        cv = f.read()
    for i, sim in zip(items, cvmatch.similarity(cv, [f"{i['title']} {i['title']} {i['summary']}" for i in items])):
        i["mine"] = sim
    return items


def collect(cfg, previous, today, only=None, reader=read, pause=time.sleep):
    """-> (items, health). One feed at a time: arXiv asks callers not to hurry."""
    new, health, last_arxiv = [], [], None
    old_health = {h["name"]: h for h in previous.get("health") or []}
    for src in cfg["sources"]:
        if only and only.lower() not in src["name"].lower():
            continue
        if src["type"] == "arxiv":
            if last_arxiv is not None:
                pause(max(0.0, ARXIV_GAP - (time.monotonic() - last_arxiv)))
        error, kept = "", []
        try:
            raw = reader(src)
            kept = [s for s in (shape(r, src, cfg["match"], today) for r in raw) if s]
            status = "ok" if raw else "empty"
        except Exception as e:                              # noqa: BLE001 — one bad feed must not stop the rest
            raw, status, error = [], "error", f"{type(e).__name__}: {str(e)[:160]}"
        if src["type"] == "arxiv":
            last_arxiv = time.monotonic()
        new.extend(kept)
        health.append({"name": src["name"], "kind": src["kind"], "status": status, "read": len(raw), "kept": len(kept), "error": error,
                       "last_ok": today if status == "ok" else (old_health.get(src["name"]) or {}).get("last_ok")})
        print(f"  {status:6s} {src['name']} — {len(raw)} read, {len(kept)} on topic {error}", flush=True)
    items = merge(new, previous.get("items"), cfg.get("keep_days", {}), cfg.get("limit", {}), today)
    return rank(items), health


def load_previous(path=OUT):
    try:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
        return d if isinstance(d, dict) and not d.get("sample") else {}
    except (OSError, ValueError):
        return {}


def main(argv=None):
    ap = argparse.ArgumentParser(description="Collect new research for the 'Latest research' window.")
    ap.add_argument("--only")
    ap.add_argument("--offline", action="store_true", help="read tests/fixtures instead of the internet (sample data)")
    ap.add_argument("--out", default=OUT)
    args = ap.parse_args(argv)
    with open(CONFIG, encoding="utf-8") as f:
        cfg = yaml.safe_load(f)
    if args.offline:
        import offline
        offline.install()
        global ARXIV_GAP
        ARXIV_GAP = 0
    today = C.today().isoformat()
    previous = {} if args.offline else load_previous(args.out)
    print(f"Latest research — {len(cfg['sources'])} feeds, today {today}")
    items, health = collect(cfg, previous, today, args.only)
    data = {"generated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "today": today, "threads": THREADS, "sides": SIDES,
            "items": items, "health": health, **({"sample": True} if args.offline else {})}
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    ok = sum(h["status"] == "ok" for h in health)
    print(f"{len(items)} items kept; {ok} of {len(health)} feeds answered -> {os.path.relpath(args.out, ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
