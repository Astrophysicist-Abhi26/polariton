import json
import os
import shutil
import subprocess

import pytest

import profiles as P
import taxonomy as T
from classify import ALL_KINDS, LEVELS, SECTORS, VISA, WORKS, classify, classify_event
from geo import REGIONS

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def items():
    base = [("Postdoc in quantum memory", "Electromagnetically induced transparency and Rydberg atoms", "University of Stuttgart", "Stuttgart, Germany", {}),
            ("Quantum optics internship", "Six months, for PhD students.", "OIST", "Okinawa, Japan", {}),
            ("Postdoc in plant ecology", "Field work", "X", "Tucson, AZ", {}), ("Postdoc in quantum optics", "Only open to UK students.", "Y", "London, UK", {}),
            ("Postdoc: machine learning for stellar spectra", "Bayesian neural networks in Python for stellar parameters", "Uppsala University", "Uppsala, Sweden", {})]
    out = [classify({"title": t, "description": d, "org": o, "location": loc, "hints": h}) for t, d, o, loc, h in base]
    out[0]["cv"] = 0.62
    out[4]["pinned"] = True
    out.append(classify_event({"title": "Summer school on quantum optics", "start_date": "2027-05-01", "end_date": "2027-05-05", "location": "Pune, India"}))
    out[5]["cv"] = 0.3
    return out


def test_rankings_do_what_they_say():
    _, pr = P.load()
    j = items()
    s = {pid: [P.score(x, p)[0] for x in j] for pid, p in pr.items()}
    assert abs(s["balanced"][0] - s["balanced"][4]) <= 8 and min(s["balanced"][0], s["balanced"][4]) > 75       # a quantum-memory post and a stellar-spectra post count the same
    assert s["quantum"][0] > 80 and s["quantum"][0] > s["quantum"][3] and s["quantum"][0] > s["quantum"][2]
    assert s["astro-ml"][4] > s["astro-ml"][0]                          # the switch really does re-rank
    assert s["postdoc-only"][0] > 80 > s["postdoc-only"][1]
    assert s["short-stays"][1] > s["short-stays"][4] and s["short-stays"][5] > s["short-stays"][4]      # a visit and a school beat a postdoc


def test_browser_and_python_scores_agree():
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    _, pr = P.load()
    j = items()
    ctx = {"taxonomy": {"fields": T.FIELDS, "subfields": {k: {"label": v[0], "field": T.field_of(k)} for k, v in T.SUBFIELDS.items()}},
           "labels": {"kinds": ALL_KINDS, "sectors": SECTORS, "works": WORKS, "visa": VISA, "levels": LEVELS, "regions": REGIONS}, "soft_cap": P.SOFT_CAP, "pin_floor": P.PIN_FLOOR}
    script = ("const S=require(%s);const d=JSON.parse(require('fs').readFileSync(0,'utf8'));const c=S.makeContext(d.ctx);"
              "console.log(JSON.stringify(d.p.map(p=>d.j.map(j=>S.scoreJob(j,p,c)))));" % json.dumps(os.path.join(ROOT, "docs", "score.js")))
    out = subprocess.run([node, "-e", script], input=json.dumps({"j": j, "p": list(pr.values()), "ctx": ctx}), capture_output=True, text=True, check=True)
    for p, row in zip(pr.values(), json.loads(out.stdout)):
        for x, r in zip(j, row):
            score, why = P.score(x, p)
            assert r["score"] == score and [[a, round(b, 9)] for a, b in r["reasons"]] == [[a, round(b, 9)] for a, b in why], (p["id"], x["title"])
