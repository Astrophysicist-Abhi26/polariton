import datetime as dt

import yaml

import news as N

TODAY = "2026-12-26"


def cfg():
    with open(N.CONFIG, encoding="utf-8") as f:
        return yaml.safe_load(f)


def collect(previous=None):
    return N.collect(cfg(), previous or {}, TODAY, pause=lambda s: None)


def test_config():
    d = cfg()
    names = [s["name"] for s in d["sources"]]
    assert len(names) == len(set(names))
    for s in d["sources"]:
        assert s["kind"] in N.SUMMARY and s["type"] in ("arxiv", "rss", "crossref"), s["name"]
        assert s["query"] if s["type"] == "arxiv" else s["issn"] if s["type"] == "crossref" else s["url"].startswith("https://"), s["name"]
        assert not s.get("thread") or s["thread"] in N.THREADS
        assert not s.get("match") or s["match"] in d["match"]


def test_threads():
    assert N.threads("Stored light in a Rydberg ensemble", "electromagnetically induced transparency and a quantum memory")[:3] == ["memory", "eit", "rydberg"]
    assert "astroml" in N.threads("Deep learning for stellar spectra", "neural networks estimate stellar parameters")
    assert N.threads("A new recipe for bread", "flour and water") == []
    assert N.threads("Untitled", "", "stars") == ["stars"]


def test_collect_keeps_what_is_on_topic(fake_http):
    items, health = collect()
    assert items and all(i["threads"] and i["url"].startswith("http") and i["date"] <= TODAY for i in items)
    assert len({i["id"] for i in items}) == len(items)                                 # one paper found by many searches is listed once
    assert {i["kind"] for i in items} == {"paper", "journal", "news"}
    assert not any("rheology" in (i["title"] + i["summary"]).lower() for i in items)
    assert all(len(i["summary"]) <= N.SUMMARY[i["kind"]] + 1 for i in items)
    assert all(0 <= i["mine"] <= 1 for i in items)
    assert {h["status"] for h in health} <= {"ok", "empty"}


def test_a_feed_that_fails_is_reported_and_keeps_its_items():
    def down(src):
        raise ValueError("not a feed")
    old = {"id": "n-old", "kind": "news", "title": "Quantum memory", "url": "https://a.org/1", "source": "A", "authors": "", "summary": "",
           "threads": ["memory"], "date": "2026-12-20", "first_seen": "2026-12-21"}
    items, health = N.collect(cfg(), {"items": [old]}, TODAY, reader=down, pause=lambda s: None)
    assert [i["id"] for i in items] == ["n-old"] and {h["status"] for h in health} == {"error"}


def test_yesterdays_items_stay_until_they_age_out(fake_http):
    old = {"id": "n-old", "kind": "journal", "title": "Quantum memory", "url": "https://a.org/1", "source": "A", "authors": "", "summary": "",
           "threads": ["memory"], "date": "2026-12-20", "first_seen": "2026-12-21"}
    stale = {**old, "id": "n-stale", "url": "https://a.org/2", "date": (dt.date.fromisoformat(TODAY) - dt.timedelta(days=200)).isoformat()}
    items, _ = collect({"items": [old, stale]})
    ids = {i["id"] for i in items}
    assert "n-old" in ids and "n-stale" not in ids
    assert next(i for i in items if i["id"] == "n-old")["first_seen"] == "2026-12-21"


def test_an_arxiv_error_entry_is_not_a_paper():
    xml = """<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>http://arxiv.org/api/errors#x</id><link href="http://arxiv.org/api/errors#x" rel="alternate"/>
    <title>Error</title><summary>incorrect id format</summary></entry></feed>"""
    assert N.parse_arxiv(xml) == []


def test_sample_data_is_never_reused(tmp_path):
    p = tmp_path / "news.json"
    p.write_text('{"sample": true, "items": [1]}')
    assert N.load_previous(str(p)) == {}


def test_crossref_list():
    data = {"message": {"items": [
        {"title": ["Quantum speedup in transfer of quantum states"], "URL": "https://example.org/x1", "author": [{"given": "A.", "family": "One"}, {"family": "Two"}],
         "created": {"date-parts": [[2026, 12, 22]]}, "published": {"date-parts": [[2027, 1]]}, "abstract": "<jats:title>Abstract</jats:title><jats:p>Qubits move.</jats:p>"},
        {"title": ["Author Correction: Something"], "URL": "https://example.org/x2", "created": {"date-parts": [[2026, 12, 22]]}},
        {"title": [], "URL": "https://example.org/x3"}]}}
    got = N.parse_crossref(data)
    assert got == [{"title": "Quantum speedup in transfer of quantum states", "url": "https://example.org/x1", "text": "Qubits move.", "authors": "A. One, Two", "date": "2026-12-22"}]


def test_both_halves_share_the_room():
    q = [{"id": f"q{i}", "threads": ["memory"]} for i in range(30)]
    a = [{"id": f"a{i}", "threads": ["spectra", "computing"]} for i in range(30)]
    out = N.share([x for p in zip(q, a) for x in p], 20)
    assert len(out) == 20 and sum(N.side(x) == "stars" for x in out) == 10
    out = N.share(q + a[:4], 20)
    assert len(out) == 20 and sum(N.side(x) == "stars" for x in out) == 4                 # unused room is not wasted
    assert set(N.SIDES["stars"]) | set(N.SIDES["quantum"]) == set(N.THREADS)
    assert "spectra" in N.threads("Stellar parameters of cool stars", "effective temperature from spectra") and "trust" in N.threads("Bayesian neural networks with calibrated errors", "")
