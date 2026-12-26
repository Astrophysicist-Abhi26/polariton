from bs4 import BeautifulSoup
import events as EV
import sources_web as W
from sources_feeds import fetch_rss
from sources_manual import fetch_issues, fetch_watchlist


def test_fens_rows_and_adverts(fake_http):
    jobs = W.fetch_fens({"name": "FENS", "url": "https://www.fens.org/careers/job-market", "topics": ["neuro.general"]})
    assert len(jobs) == 4
    a, b, pd, prof = jobs
    assert a["hints"]["kind"] == "project" and a["deadline"] == "2027-01-31" and a["org"] == "LMU Munich" and a["location"] == "Munich, Germany" and "Neuropixels" in a["description"] and "12 months" in a["description"]
    assert b["hints"]["kind"] == "phd" and b["deadline"] == "2027-01-11"
    assert pd["org"] == "University X" and prof["org"] == "University Y"
    read = [u for _, u in fake_http.calls if "/job/" in u]
    assert len(read) == 2                                    # adverts for postdocs and professors are not opened


def test_world_wide_leaves_the_year_out(fake_http):
    jobs = W.fetch_worldwide_jobs({"name": "WW", "url": "https://www.world-wide.org/neuro/jobs"})
    assert [(j["deadline"], j["org"], j["location"]) for j in jobs][:2] == [("2027-01-06", "University of Leeds", "Leeds, United Kingdom"), ("2027-02-12", "CENTURI", "Marseille, France")]
    evs = EV.run({"name": "WW", "kind": "worldwide", "url": "https://www.world-wide.org/neuro/conferences", "declared": ["neuroscience"]})
    assert [(e["start_date"], e["end_date"], e["deadline"], e["deadline_label"]) for e in evs] == [("2027-04-28", "2027-05-01", "2027-01-12", "Submit by"), ("2027-01-18", "2027-01-21", "2026-12-30", "Register by")]
    assert W.ww_date("Dec 25") == "2026-12-25" and W.ww_date("Dec 20") == "2027-12-20" and W.ww_date("soon") is None


def test_world_wide_dates():
    assert EV.ww_range("Dec 28 – Jan 3", "2026-12-27") == ("2026-12-28", "2027-01-03")
    assert EV.ww_range("Jun 1–21", "2027-03-07") == ("2027-06-01", "2027-06-21")
    assert EV.ww_range("Jan 18–21, 2028") == ("2028-01-18", "2028-01-21")
    assert EV.ww_range("May 5", "2027-02-01") == ("2027-05-05", "2027-05-05")
    assert EV.ww_range("dates to come") == (None, None)


def test_fens_calendar_skips_undated_and_past(fake_http):
    evs = EV.run({"name": "FENS cal", "kind": "fens_calendar", "url": "https://www.fens.org/news-activities/fens-and-societies-calendar-list"})
    assert [(e["title"], e["start_date"], e["raw_type"]) for e in evs] == [("Neurobiology of pain and touch", "2027-11-15", "workshop")]


def test_indiabioscience_events(fake_http):
    evs = EV.run({"name": "IB", "kind": "indiabioscience", "url": "https://indiabioscience.org/events"})
    a, b = evs
    assert (a["start_date"], a["end_date"], a["deadline"], a["url"], a["location"], a["raw_type"]) == ("2027-01-14", "2027-01-17", None, "https://snpnindia.org/events", "Pune, Maharashtra", "conference")
    assert (b["start_date"], b["deadline"], b["url"]) == ("2027-03-05", "2027-02-20", "https://indiabioscience.org/events/image-analysis")


def test_nature_feed(fake_http):
    jobs = fetch_rss({"name": "Nature", "parser": "madgex", "url": "https://www.nature.com/naturecareers/jobsrss/?keywords={q}", "queries": ["PhD quantum memory"]})
    assert jobs[0]["org"] == "Max Planck Institute of Quantum Optics" and jobs[0]["location"] == "Garching, Germany" and jobs[0]["deadline"] == "2027-02-28"


def test_added_by_hand(fake_http):
    assert all(j["pinned"] and j["hints"]["kind"] in ("postdoc", "internship", "fellowship") for j in fetch_watchlist())
    got = fetch_issues("example/polariton")
    assert [(j["title"], j["hints"]["kind"], j["deadline"]) for j in got] == [("Visiting student, cold atoms", "internship", "2027-02-28")]
    assert [e["title"] for e in EV.run({"name": "x", "kind": "issues"})] == ["Quantum optics workshop"]


def test_card_titles_in_a_header_are_read(fake_http):
    jobs = W.fetch_links({"name": "IB jobs", "url": "https://indiabioscience.org/jobs", "href": r"indiabioscience\.org/orgs/[^/]+/jobs/[^/?#]+"})
    j = [j for j in jobs if "olfaction" in j["title"]]
    assert j and j[0]["title"] == "Project Associate, olfaction lab" and j[0]["deadline"] == "2027-01-30"


def test_fens_advert_listed_under_a_web_address(monkeypatch):
    listing = '<table><tr><td><a href="/careers/job-market/job/1/">https://orcid.org/0000-0000</a></td><td>University X</td></tr></table>'
    advert = "<main><p>Position: Ph.D. Student</p><p>Institution: University of Bonn</p><p>Deadline: 31 January 2027</p></main>"
    monkeypatch.setattr(W, "_soup", lambda url, src: BeautifulSoup(advert if "/job/" in url else listing, "html.parser"))
    jobs = W.fetch_fens({"name": "FENS", "url": "https://www.fens.org/careers/job-market", "max_pages": 1})
    assert jobs[0]["title"] == "Ph.D. Student, University of Bonn"
