import datetime as dt
import hashlib
import os
import re

import yaml

import events as EV
import scrape as S
import taxonomy as T
from classify import EVENT_KINDS
from geo import COUNTRIES
from sources_ats import ADAPTERS, GROUP_SECTOR
from sources_feeds import PARSERS

SC = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scraper")


def load(name):
    with open(os.path.join(SC, name), encoding="utf-8") as f:
        return yaml.safe_load(f)


def _common(s):
    for k in ("include", "exclude", "skip_if", "href_filter", "href", "org_from_href"):
        if s.get(k):
            re.compile(s[k])
    assert all(t in T.NODES for t in s.get("topics") or []), s["name"]
    assert not s.get("country") or s["country"] in COUNTRIES
    assert "verified" in s, s["name"]


def test_sources():
    for s in load("sources.yaml")["sources"]:
        urls = s.get("urls") or [s["url"]]
        assert all(u.startswith("https://") for u in urls) and (s["type"] != "rss" or s["parser"] in PARSERS)
        assert not any("{q}" in u for u in urls) or s["queries"]
        _common(s)
    for s in load("institutes.yaml")["sources"]:
        _common(s)
    for c in load("companies.yaml")["companies"]:
        assert c["ats"] in ADAPTERS and c["group"] in GROUP_SECTOR and isinstance(c["verified"], bool)
    names = [s.name for s in S.build_sources(include_disabled=True)]
    assert len(names) == len(set(names))


def test_events():
    d = load("events.yaml")
    for s in d["sources"]:
        assert s["kind"] in EV.KINDS and s["url"].startswith("https://"), s["name"]
        _common(s)
    for e in d["curated"]:
        assert e["type"] in EVENT_KINDS and isinstance(e["start"], dt.date) and e["start"] <= e.get("end", e["start"]) and e["checked"], e["title"]
        assert not e.get("deadline") or e["deadline"] < e["start"], e["title"]


def test_programmes():
    ids = set()
    for p in load("programmes.yaml")["programmes"]:
        assert p["id"] not in ids and p["url"].startswith("https://") and p["kind"] in ("short", "fellowship") and p["side"] in ("stars", "quantum", "both"), p["id"]
        assert p["region"] in ("europe", "india", "global", "north-america", "asia-pacific", "latin-america") and p["who"] and p["fit"]
        ids.add(p["id"])
        for w in p.get("windows") or []:
            assert isinstance(w["deadline"], dt.date) and w["checked"] and p["verified"], p["id"]


STARS, QUANTUM = {"spectra", "bayes", "surveys"}, {"theory", "labs", "memory", "qram"}


def test_people_to_write_to():
    d, ids = load("people.yaml"), set()
    for p in d["people"]:
        assert p["id"] not in ids and p["page"].startswith(("https://", "http://")) and p["group"] in STARS | QUANTUM, p["id"]
        assert p["country"] in COUNTRIES and p["name"] and p["role"] and p["institute"] and p["city"] and p["why"] and p["idea"], p["id"]
        assert not p.get("paper") or (p["paper"]["title"] and p["paper"]["url"].startswith("https://") and p["paper"]["year"] <= dt.date.today().year + 1), p["id"]
        assert not re.search(r"[\w.+-]+@[\w-]+\.\w+", str(p)), p["id"]             # e-mail addresses stay on their own pages
        ids.add(p["id"])
    n = {k: [p for p in d["people"] if p["group"] in g] for k, g in (("stars", STARS), ("quantum", QUANTUM))}
    assert abs(len(n["stars"]) - len(n["quantum"])) <= 1                                     # his two halves get equal room
    assert sum(bool(p.get("start")) for p in n["stars"]) == sum(bool(p.get("start")) for p in n["quantum"]) >= 3
    assert all(t["id"] and t["subject"] and "[" in t["body"] for t in d["templates"])


def test_the_public_page_gives_only_a_first_name():
    site = load("site.yaml")
    assert " " not in site["person"].strip()
    html = open(os.path.join(SC, "..", "docs", "index.html"), encoding="utf-8").read()
    assert 'content="noindex' in html


def test_both_halves_have_equal_standing():
    d = load("profiles.yaml")
    w = d["profiles"][d["default"]]["interests"]
    assert d["default"] == "balanced" and {w[k] for k in ("astroml", "astro.stellar", "qmem.memory", "qmem.eit", "atoms.rydberg")} == {"top"}
    p = [x["side"] for x in load("programmes.yaml")["programmes"]]
    assert abs(p.count("stars") - p.count("quantum")) <= 2
    assert set(T.SIDES["stars"]) | set(T.SIDES["quantum"]) | {"phys"} == set(T.FIELDS)
    feeds = [s for s in load("news.yaml")["sources"] if s["type"] == "arxiv"]
    assert abs(sum(s["thread"] in ("astroml", "spectra", "trust", "stars") for s in feeds) * 2 - len(feeds)) <= 2


# Names and site names that must not appear, as fingerprints so that this file does not spell them out either.
OTHERS = {"0f65aeff4a", "5b45a16739", "777c15f3f0", "9f01eccbee", "c63da39ed1", "e5289e584b"}


def test_the_site_is_his_alone():
    """The page grew out of sites made for other people; none of their names may show here."""
    root = os.path.join(SC, "..")
    for base, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in (".git", "node_modules", "__pycache__", "build", "cache")]
        for f in files:
            if f == os.path.basename(__file__) or f in ("jobs.json", "news.json") or not f.endswith((".py", ".yaml", ".yml", ".md", ".html", ".js", ".css", ".svg", ".webmanifest", ".java", ".xml", ".txt")):
                continue
            text = open(os.path.join(base, f), encoding="utf-8").read()
            assert not OTHERS & {hashlib.sha1(w.encode()).hexdigest()[:10] for w in set(re.findall(r"[a-z]+", text.lower()))}, f
    html = open(os.path.join(root, "docs", "index.html"), encoding="utf-8").read()
    assert "<title>Avirup" in html


def test_no_contact_details_or_marks_in_the_repository():
    root = os.path.join(SC, "..")
    for base, dirs, files in os.walk(root):
        # "cache", jobs.json and news.json are downloaded public data that the daily run holds but never commits
        dirs[:] = [d for d in dirs if d not in (".git", "node_modules", "__pycache__", "fixtures", "build", "cache")]
        for f in files:
            if f in (os.path.basename(__file__), "jobs.json", "news.json") or not f.endswith((".py", ".yaml", ".yml", ".txt", ".md", ".html", ".js", ".json", ".svg")):
                continue
            text = open(os.path.join(base, f), encoding="utf-8").read()
            assert not re.search(r"\bCGPA\b|TOEFL iBT|\+91[ -]?\d{5}|[\w.]+@(gmail|students|bose)\.", text), f
            # people.yaml cites other researchers' papers. His own paper numbers are not written anywhere here.
            assert f == "people.yaml" or not re.search(r"arxiv\.org/abs/\d|doi\.org/10\.", text), f
