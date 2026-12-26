# Polariton

Postdoc positions, short projects, people to write to, meetings and the latest research for Avirup, a PhD student who works on
quantum memory, Rydberg atoms and light, and on machine learning for stars.

A polariton is light and matter travelling as one, and it can be held for a while and released when the moment is right. This site
holds on to openings and papers so they are there when wanted. Every morning a GitHub Action reads about 40 public job and event
sources and about 20 research feeds, keeps what is on topic, ranks it and publishes the page.

| Tab | What it shows |
|---|---|
| **Postdocs** | Live adverts, then postdoc fellowships to plan for |
| **Short projects** | A few months away during the PhD: visit and fellowship routes, then live adverts |
| **People to write to** | Researchers close to his work, a recent paper of each, and letters to adapt |
| **Latest research** | New preprints (arXiv), journal articles and research news by topic, with search and a reading list |
| **Events** | Conferences, workshops, schools and talks on a timeline, with abstract deadlines |
| **AI & stars** | Machine learning for astronomy |
| **My tracker** | Applications, letters sent, notes and documents, with calendar export. Stays on the device |
| **Search elsewhere** | Ready-made searches on sites that do not allow automatic reading |
| **Sources** | The health of every source and feed |

The *Rank for* menu switches between "Quantum first", "Astro & ML first", "Postdoc positions only" and "Short projects, visits and
schools first". Every card says why it scored what it did. PhD adverts, JRF and project posts and staff jobs are dropped
(`scraper/site.yaml`).

## The Latest research window

Feeds are listed in `scraper/news.yaml`. An item is kept when it falls in one of seven topics (quantum memory and QRAM; EIT, slow
light and polaritons; Rydberg and neutral atoms; quantum optics; quantum computing; AI for astronomy; stars). Preprints and journal
articles stay for 45 days, news for 21. "Close to your papers" is a word-overlap score against `scraper/cv/avirup.txt`, not a
judgement of quality. Titles, authors, a short excerpt and a link are shown; the full text is at the source. arXiv preprints are not
peer reviewed.

## Change it

| To change | Edit |
|---|---|
| name, avatar on or off, dropped position types | `scraper/site.yaml` |
| how things are ranked | `scraper/profiles.yaml`, or live in the site's **Tune** panel |
| the research description (public: no contact details or marks) | `scraper/cv/avirup.txt` |
| research feeds, how long items stay | `scraper/news.yaml` |
| short projects and postdoc fellowships | `scraper/programmes.yaml` |
| people to write to and the letter templates | `scraper/people.yaml` |
| job boards, institutes, companies | `scraper/sources.yaml`, `institutes.yaml`, `companies.yaml` |
| event calendars, meetings added by hand | `scraper/events.yaml` |
| topics and their keywords | `scraper/taxonomy.py` |
| the cartoon avatar, the icon | `tools/make_avatar.py`, `tools/make_art.py` |
| the one-liners in the speech bubble | `QUIPS` in `docs/scene.js` |

## Run it locally

```bash
pip install -r requirements.txt
python scraper/scrape.py                       # openings and events, live
python scraper/news.py                         # research feeds, live
python -m http.server 8000 -d docs             # then open http://localhost:8000
python -m pytest -q tests                      # offline tests
python scraper/doctor.py --only Quantiki       # test one source against the live site
```

First-time setup: [RUNBOOK.md](RUNBOOK.md). Sources: [SOURCES.md](SOURCES.md). Plain Python and plain JavaScript, no database, no build step.
Job and event pages are read only where robots.txt allows it; public feeds and APIs are read as feeds. Sites that forbid copying are only linked.

The animations are drawings and toy models with made-up numbers, not data.
