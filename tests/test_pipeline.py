import json

import common as C
import events as EV
import offline
import scrape as S


def run(tmp_path, monkeypatch, name="jobs.json"):
    monkeypatch.setattr(C, "HTTP", C.HTTP)
    monkeypatch.setattr(C, "HOST_GAP", 0)
    out = tmp_path / name
    assert S.main(["--offline", "--out", str(out), "--notify", str(tmp_path / "notify"), "--workers", "4"]) == 0
    return out, json.loads(out.read_text())


def test_offline_run_builds_the_site_data(tmp_path, monkeypatch):
    _, d = run(tmp_path, monkeypatch)
    titles = [j["title"] for j in d["jobs"]]
    assert d["sample"] is True and d["profiles"]["default"] == "balanced" and d["programmes"]
    assert {j["kind"] for j in d["jobs"]} <= {"postdoc", "internship", "fellowship"}
    assert "Postdoctoral researcher in quantum networks" in titles
    for gone in ("PhD position in quantum optics", "PhD position in optical quantum memory", "Postdoc in cancer immunology"):
        assert gone not in titles, gone
    cold = [j for j in d["jobs"] if j["title"] == "Postdoc in quantum memory with cold atoms"]
    assert len(cold) == 1 and len(cold[0]["sources"]) == 2                                   # found twice, shown once
    visit = next(j for j in d["jobs"] if j["title"] == "Visiting student, cold atoms")
    assert visit["pinned"] and visit["deadline"] == "2027-02-28"
    assert len(d["people"]) >= 15 and d["templates"]
    assert len(d["health"]) == len(S.build_sources())
    assert (tmp_path / "notify" / "digest.md").read_text().startswith("### ")
    assert all(e.get("topics") for e in d["events"])
    assert [e["start"] for e in d["events"]] == sorted(e["start"] for e in d["events"])
    assert "Lattice field theory" not in [e["title"] for e in d["events"]]


def test_a_broken_source_keeps_its_entries(tmp_path, monkeypatch):
    out, d = run(tmp_path, monkeypatch)
    d["sample"] = False
    e0 = next(e for e in d["events"] if e["title"] == "Quantum Light and Matter 2027")
    e0["first_seen"] = "2026-12-01"
    out.write_text(json.dumps(d))
    monkeypatch.setattr(offline, "ROUTES", [("GET", r"inspirehep\.net/api/conferences|quantiki\.org/job-type", "missing.html")] + offline.ROUTES)
    _, d2 = run(tmp_path, monkeypatch)
    h = {x["name"]: x for x in d2["health"]}
    assert h["INSPIRE conferences"]["status"] == "error" and h["INSPIRE conferences"]["carried"] >= 1
    assert h["Quantiki postdoc positions"]["status"] == "error" and h["Quantiki postdoc positions"]["carried"] >= 2
    e = next(e for e in d2["events"] if e["title"] == "Quantum Light and Matter 2027")
    assert e["carried"] and e["first_seen"] == "2026-12-01"
    assert any(j.get("carried") for j in d2["jobs"])


def test_same_meeting_from_two_calendars():
    a = {"title": "XRISM 2027: 2nd International Conference", "url": "https://a.org/x", "start_date": "2027-06-01", "end_date": "2027-06-04", "source": "A"}
    b = {**a, "title": "The 2nd XRISM International Conference 2027", "url": "https://b.org/y", "source": "B"}
    c = {**a, "title": "Stellar winds 2027", "url": "https://c.org/z", "source": "C"}
    assert EV.same(a, b) and not EV.same(a, c)
    assert len(EV.dedupe([dict(a), dict(b), dict(c)])) == 2


def test_a_stuck_source_does_not_hold_up_the_run():
    import time
    slow = S.Source("Slow", lambda c: time.sleep(5), {}, "x", "rss")
    fast = S.Source("Fast", lambda c: [{"title": "a"}], {}, "x", "rss")
    t0 = time.monotonic()
    raw, evs, health = S.run_sources([slow, fast], [], workers=2, deadline_s=0.6)
    assert time.monotonic() - t0 < 3 and len(raw) == 1 and [h["status"] for h in health] == ["error", "ok"]


def test_one_title_that_continues_another_is_the_same_post():
    a = {"id": "1", "title": "Elaine P. Snowden Fellowship in Astronomy/Astrophysics", "org": "Canterbury", "deadline": "2027-01-05", "sources": ["A"]}
    b = {"id": "2", "title": "Elaine P. Snowden Fellowship in Astronomy/Astrophysics, Christchurch, New Zealand", "deadline": "2027-01-05", "sources": ["B"]}
    c = {"id": "3", "title": "Elaine P. Snowden Fellowship in Astronomy/Astrophysics, Christchurch, New Zealand", "deadline": "2028-01-05", "sources": ["B"]}
    assert len(S.dedupe_titles([dict(a), dict(b), dict(c)])) == 2
