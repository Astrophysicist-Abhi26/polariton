"""
Turns one raw posting into the features the site filters and ranks on.

  topics     sub-field ids from taxonomy.py
  kind       phd | project | internship | fellowship | scientist | other | postdoc | faculty
             (the kinds listed under drop_kinds in site.yaml are recognised so that the pipeline can drop them)
  now        True when a Master's (BS-MS) or Bachelor's degree is enough
  exam       True when an Indian post asks for NET, GATE or a similar national exam
  months     length of the stay or contract in months, when the text says
  enrolled   True when only currently enrolled students can apply
  sector     academic | industry | ai | nonprofit
  work       wet | hybrid | dry | unknown
  level      junior | mid | senior
  needs_phd  True when a doctorate is asked for
  visa       sponsors | restricted | unknown
  relevant   False for off-topic or non-research posts

Events (events.py) use the same topics, regions and scoring, with their own kinds (EVENT_KINDS).
Everything is keyword based and explainable: every card on the site says why it scored what it did.
"""

import datetime as dt
import os
import re

import yaml

import taxonomy as T
from geo import COUNTRIES, locate

KINDS = {"phd": "PhD position", "project": "Research assistant / JRF / project post", "internship": "Internship or lab visit",
         "fellowship": "Fellowship / scholarship", "scientist": "Scientist", "other": "Other research post", "postdoc": "Postdoc", "faculty": "Faculty / group leader"}
EVENT_KINDS = {"conference": "Conference", "workshop": "Workshop", "school": "School or course", "talk": "Seminar / talk", "programme": "Long programme"}
ALL_KINDS = {**KINDS, **EVENT_KINDS}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "site.yaml"), encoding="utf-8") as _f:
    SITE = yaml.safe_load(_f)
DROP_KINDS = set(SITE.get("drop_kinds") or [])
INTERNS_FOR = SITE.get("internships_for")
PHD_STUDENTS = re.compile(r"\b(ph\.?\s?d\.?|doctoral|graduate)[- ](students?|candidates?|researchers?|interns?|internships?|level)\b|\b(pursuing|enrolled (in|for)|working towards?|studying (for|towards)|completing) (a |an |your )?(ph\.?\s?d|doctora)"
                          r"|\b(m\.?s\.?|msc|master'?s?)\s*(/|or|and)\s*ph\.?\s?d\b|\bvisiting (ph\.?\s?d|doctoral|student|researcher|scholar)\w*|\bpre-?doctoral\b", re.I)
SECTORS = {"academic": "Universities & institutes", "industry": "Companies", "quantum": "Quantum companies", "ai": "AI labs", "nonprofit": "Foundations & non-profits"}
WORKS = {"wet": "Experiments", "hybrid": "Experiments + analysis", "dry": "Computational", "unknown": "Not stated"}
VISA = {"sponsors": "Visa support or all nationalities", "restricted": "May exclude Indian applicants", "unknown": "Not stated"}
LEVELS = {"junior": "Junior", "mid": "Mid-level", "senior": "Senior"}


def _rx(*parts, flags=re.I):
    return re.compile("|".join(parts), flags)


# ── what kind of position ──────────────────────────────────────────────────
POSTDOC = _rx(r"\bpost-?\s?docs?\b", r"\bpost-?\s?doctoral\b", r"\bpostdoktor\w*", r"\bpostdoctorant\w*", r"(?<!junior )(?<!senior )\bresearch fellow\b", r"\bproject scientist\b")
PHD_TITLE = _rx(r"\bph\.?\s?d\.?\b(?![- ]level)", r"(?<!post)(?<!post-)(?<!post )(?<!pre)(?<!pre-)\bdoctoral (candidate|student|researcher|position|scholarship|programme|program|fellow(ship)?|training|project)s?\b",
                r"\bstudentships?\b", r"\b(doktorand|doctorant|promovend)\w*", r"\bdphil\b", r"\bearly[- ]stage researcher\b")
INTERN = _rx(r"\bintern(ship)?s?\b", r"\bmaster'?s? (thesis|student|project)\b", r"\bundergraduate\b", r"\bsummer (student|research|program|programme|fellow|project)\w*\b", r"\btrainee(ship)?s?\b", r"\bco-?op\b",
             r"\bvisiting (ph\.?\s?d\.? |doctoral |graduate )?(student|scholar|researcher)s?\b", r"\bpraktik\w*", r"\bapprentice\w*", r"\bstudent assistant\b")
PROJECT = _rx(r"\bJRF\b|\bjunior research fellow", r"\bSRF\b|\bsenior research fellow", r"\bproject (associate|assistant|fellow|engineer|staff|trainee|technician)\b", r"\bresearch (assistant|technician|specialist)s?\b",
              r"\b(lab(oratory)? |technical )?(technicians?|assistant)\b", r"\bpre-?doctoral\b|\bpre-?doc\b", r"\blab(oratory)? (manager|assistant|specialist)\b", r"\bresearch associate[- ]?(i|1)\b", r"\bpost-?bac\w*", r"\bjunior (researcher|scientist)\b")
FACULTY = _rx(r"\bprofessor(ship)?s?\b", r"\blecturer\b", r"\btenure\w*\b", r"\bgroup leaders?\b", r"\bprincipal investigator\b", r"\bfaculty\b(?! of)", r"\bprofessur\b", r"\binstructor\b", r"\bdepartment head\b|\bhead of\b|\bchair\b|\bdirector\b|\bchief\b|\bdean\b")
FELLOWSHIP = _rx(r"\bfellowships?\b", r"\bfellows (program|programme)\b", r"\bcall for (applications|proposals|nominations)\b", r"\bgrants?\b", r"\bscholarships?\b")
SCIENTIST = _rx(r"\bscientists?\b", r"\b\w*biologists?\b", r"\bresearchers?\b", r"\bresearch (officer|engineer|associate)s?\b", r"\bbioinformaticians?\b", r"\bmember of (technical|scientific) staff\b", r"\bresearch associate\b")

NOT_RESEARCH = _rx(
    r"\baccount(ant|ing|s| executive| manager)\b", r"\bsales\b", r"\bmarketing\b", r"\brecruit(er|ing)\b", r"\btalent\b", r"\bhuman resources\b", r"\blegal\b|\bcounsel\b", r"\bfinanc(e|ial)\b", r"\bpayroll\b",
    r"\bprocurement\b|\bpurchase\b", r"\breceptionist\b", r"\bexecutive assistant\b", r"\badministrat(ive|or|ion)\b", r"\boffice manager\b", r"\bcommunications? (officer|manager|specialist)\b", r"\bdesigner\b",
    r"\bsoftware engineer\w*|\bdata engineer\b", r"\bfront-?end\b|\bback-?end\b|\bfull[- ]stack\b|\bdevops\b", r"\bsite reliability\b", r"\bsecurity engineer\b", r"\bproduct manager\b", r"\bprogram(me)? manager\b", r"\bcustomer\b",
    r"\bnurs(e|ing)\b|\bphysician\b|\bmedical officer\b|\bclinical fellow\b|\bveterinar\w+\b|\bdentist\w*", r"\bdriver\b|\bchef\b|\bcook\b", r"\blibrarian\b", r"\bpolicy\b", r"\bbusiness development\b", r"\btranslator\b", r"\bteaching (faculty|assistant)\b",
    r"\bteacher\b", r"\bmedical (science liaison|representative)\b", r"\bclinical (trial|research) (coordinator|associate)\b")
# Never a research opening for him, whatever else the title says
NOT_AN_OPENING = _rx(r"\binformation session\b|\bcareers? (fair|day|event)\b|\bwebinar\b", r"\bpupils?\b|sch[uü]lerprakti|\baudiovisual\b|\bmedia internship\b", r"\bscience (presenter|communication|journalism)\b|\bpublic outreach\b", r"\bresults? (of|for)\b.*\b(interview|exam)", r"\bexam (date|pattern|syllabus)\b", r"\bprize lectureship\b|\bcall for nominations\b",
                     r"\b(online|paid|certificate|certified) (course|training|internship program)\b|\bcertification\b", r"\badmit card\b|\bsyllabus\b|\bcut-?offs?\b", r"\bafter (12th|10th)\b",
                     r"\bAI (training|trainer|tutor)\b", r"\bremote AI\b|\bAI (research|expert) contract\b", r"\bREU\b|\bresearch experiences? for undergraduates\b", r"^master'?s (in|of|programme|program)\b", r"\bsummer teaching\b",
                     r"\b(mechanical|electrical|manufacturing|facilities) technician\b|\bproduct management\b|\bstaff\b[^,;:]{0,40}\bengineer\b")
# Fields next door that share his words (entanglement, inference) but not his work. Kept only when the title itself names something close.
FAR = _rx(r"\b(string theor\w+|strings|holograph\w*|quantum gravity|quantum fields?|lattice (gauge|field|QCD)|particle (theory|physics|phenomenology)|phenomenology|high[- ]energy (theory|theoretical|physics)|nuclear|neutrinos?|dark matter|colliders?|BSM|beyond the standard model)\b",
          r"\b(cosmolog\w*|early[- ]universe|weak[- ]lensing|galaxy clusters?|line[- ]intensity|gravitational[- ](waves?|physics)|black holes?|spacetime|relativity|AGN|active galactic|21[- ]?cm|theoretical high)\b")
# Subjects no wording can bring near his work: kept only if the title names stars or quantum light and memory as well.
HARD_FAR = _rx(r"\bneutrinos?\b|\bself-force\b|\bastroparticle\w*|\bparticle astrophysics\b|\bprimordial\b|\bheavy[- ]ions?\b|\b(TRIDENT|IceCube|KM3NeT)\b|\baccelerators?\b|\bhep(-\w+)?\b", r"\b(strong |quantum )?gravity\b|\bGWs?\w*\b",
               r"\b(health\w*|clinical|patholog\w*|cancer|medicine|biolog\w*|hydrogen production|cyber-?security|biometrics|ecology|robotics)\b", r"\bradiation (instrument|detector)\w*|\bdetector development\b|\bAMS\b|\bhigh[- ]energy astrophysics\b")
HARD_NEAR = {"qmem.memory", "qmem.eit", "atoms.rydberg", "atoms.neutral", "astro.stellar"}
# Meetings: open calendars list every corner of physics, so the title of a meeting has to say more
EVENT_FAR = _rx(r"\b(galax\w+|quasars?|black[- ]holes?|dark (matter|energy|universe|side|sector|ages?)|QFT|QCD|quantum chromo\w+|supersymmetr\w*|superstring|gravit\w+|cosm\w+|neutron stars?|pulsars?|baryon\w*|accret\w+|x-?ray|FRBs?|reioni\w+|lensing|axions?|LHC|flavou?r|proton\w*|"
                r"nucle\w+|top quark|fundamental physics|jets|LISA|KAGRA|SKA|ngVLA|multi-?messenger|relativistic|symmetries|solitons|lepton\w*|baryonic|high[- ]z|high[- ]redshift|little red dots|detectors?|beam|universe|heavy flavou?r|worldlines?|field theory|EUV)\b")
EVENT_NEAR = T.CLOSE - {"ml.ml", "ml.bayes", "astro.plasma", "qinfo.computing", "qinfo.hardware"}
EVENT_JUNK = _rx(r"\btesting\b$|\bunder construction\b|\bjournal club\b|\b(group|collaboration|users'?) meetings?\b|\busers'? (meeting|and affiliates)\b")


def far_title(title):
    near = {sid for sid, _ in T.tag(title or "", "")}
    return bool((FAR.search(title or "") and not T.CLOSE & near) or (HARD_FAR.search(title or "") and not HARD_NEAR & near))


def far_event(title, kind):
    near = {sid for sid, _ in T.tag(title or "", "")}
    if "ml.ml" in near and re.search(r"\bastro|\bgalax|\bcosmolog", title, re.I):
        near.add("astroml.ml")                          # "cosmology with simulations and machine learning"
    if EVENT_JUNK.search(title or "") or (kind == "talk" and not near - T.CONTEXT_ONLY):
        return True
    return far_title(title) and not EVENT_NEAR & near - {"ml.sci"} or bool(EVENT_FAR.search(title or "") and not EVENT_NEAR & near)


CHINA_ONLY = _rx(r"\bCSC (funding|scholarship)\b", r"\bChina Scholarship Council\b")

# ── experiments or computer ────────────────────────────────────────────────
WET = [re.compile(p, re.I) for p in (r"wet[- ]lab", r"\bbench\b", r"(cell|tissue) culture", r"\bin vivo\b", r"\bmice\b|\bmouse\b|\brodents?\b|\brats?\b", r"\banimal (work|models?|handling|experiments?|training)\b", r"electrophysiolog", r"patch-?clamp", r"microscop",
        r"immunohisto|\bIHC\b|histolog", r"optogenet", r"\bsurger(y|ies)\b|stereotax|perfusion", r"\bqPCR\b|western blot|\bcloning\b", r"\bexperiments?\b|\bexperimental\b", r"behaviou?ral (assays?|experiments?|testing)", r"zebrafish|drosophila|insects?\b", r"two-?photon|calcium imaging", r"field ?work")]
DRY = [re.compile(p, re.I) for p in (r"\bcomputational\b", r"bioinformatic", r"machine learning|deep learning|\bAI\b", r"data scien", r"\bsoftware\b", r"\bPython\b|\bMATLAB\b", r"\bprogramming\b|\bcoding skills\b", r"\bmodel(l)?ing\b|\bsimulations?\b", r"\btheor(y|etical)\b", r"\balgorithms?\b", r"\bstatistical\b", r"\bin silico\b")]
DRY_TITLE = _rx(r"machine learning", r"\bAI\b", r"computational", r"bioinformatic", r"data scien", r"modell?ing", r"theoretical", r"\bin silico\b")

SENIOR_TITLE = _rx(r"\b(senior|sr\.?|principal|staff|lead|head|director|chief|vice president|associate director)\b")
YEARS = re.compile(r"(\d{1,2})\+?\s*(?:-\s*\d{1,2}\s*)?(?:years|yrs)\b[^.]{0,60}?(post-?(?:doc\w*|ph\.?d)|experience)", re.I)
PHD_REQ = _rx(r"\b(ph\.?\s?d|doctorate|doctoral degree|dphil)\b[^.]{0,50}\b(required|essential|degree in|in (a|the)? ?\w+|or equivalent|completed|holder)", r"\b(must|should) (hold|have|possess)\b[^.]{0,40}\b(ph\.?\s?d|doctorate|doctoral degree)\b",
              r"\brecent ph\.?\s?d\b", r"\bph\.?\s?d\.? only\b", r"\bpost-?\s?docs?\b|\bpostdoctoral\b")
MASTERS_OK = re.compile(r"\b(m\.?\s?sc|m\.?\s?s\.?(?= (in|degree|or))|master'?s|masters?|m\.?\s?tech|bachelor'?s?|b\.?\s?sc|b\.?\s?tech|bs-?ms|undergraduate degree|graduate degree)\b", re.I)
EXAM = _rx(r"\bCSIR\b|\bUGC\b|\bNET\b(?![a-z-])|\bGATE\b|\bJGEEBILS\b|\bGPAT\b", r"\bnational[- ]level (examination|exam|test|eligibility)\b", flags=0)
ENROLLED = _rx(r"\b(currently |presently |must be )enrolled\b", r"\benrolled (in|at|as)\b[^.]{0,60}\b(bachelor|master|degree|university|programme|program|student)", r"\bcurrent (students?|undergraduates?)\b", r"\b(rising|returning) (junior|senior|to)\b", r"\bmandatory internship\b|\bpflichtpraktik\w*")
VISA_REFUSED = _rx(r"(unable|not able|cannot|can ?not|will not|won'?t|do(es)? not|don'?t|are not able) to (provide|offer|support|sponsor)\s+(visa |work |employment )?(sponsorship|visas?)",
                   r"(unable|not able|cannot|can ?not|will not|won'?t|do(es)? not|don'?t) sponsor\b", r"\bno (visa )?sponsorship\b", r"sponsorship (is )?not (available|provided|offered|possible)",
                   r"without (the need for )?(visa |current or future |employer )?sponsorship")
VISA_RESTRICTED = _rx(r"must (already )?(be|have) (legally )?(eligible|authori[sz]ed) to work", r"work authori[sz]ation (is )?required", r"\b(us|u\.s\.) (citizens?|citizenship)( (only|required|is required)| or permanent| and permanent)", r"security clearance",
                      r"(eu|eea) (citizenship|nationality|nationals?) (is )?(required|only|mandatory)", r"only (eu|eea) (citizens|nationals)", r"\b(home|uk) (fee[- ]status|fees? only|students? only|applicants? only|candidates? only)\b",
                      r"\bonly (open|available) to (uk|home|eu|us|domestic)\b", r"\bopen to (uk|home) (students|applicants)( only)?\b(?!.{0,20}international)", r"\b(australian|canadian) (citizens?|permanent residents?)\b[^.]{0,30}\bonly\b")
VISA_YES = _rx(r"visa sponsorship (is |may be )?(available|provided|offered|possible)", r"we (do |can |will )?sponsor (work )?visas?", r"eligible for (visa |skilled worker )?sponsorship", r"skilled worker (visa|route)",
               r"relocation (support|package|assistance|allowance)", r"international (applicants|candidates|students) (are )?(also )?(welcome|encouraged|eligible|can apply)", r"visa (support|assistance)", r"\bblue card\b",
               r"\b(any|all) nationalit(y|ies)\b", r"\bstudents worldwide\b", r"\bregardless of nationality\b", r"\bopen to (all nationalities|international)\b")

NONPROFIT = _rx(r"\bfoundation\b|\bnon-?profit\b|\bconvergent research\b|\bbiohub\b|\barc institute\b|\ballen institute\b")
COMPANY = _rx(r"\b(GmbH|Ltd\.?|Limited|Inc\.?|LLC|S\.?A\.?S?|B\.?V\.?|AG|A/S|AB|Pvt\.?|plc|Corp(oration)?\.?|SE|S\.?r\.?l\.?)\b", r"\btherapeutics\b|\bbiosciences?\b|\bpharma(ceuticals?)?\b|\bbiotech\b|\bdiagnostics\b|\bnovartis\b|\broche\b|\bbristol myers\b|\bcalico\b")


DURATION = re.compile(r"\b(\d{1,2}|one|two|three|four|five|six|nine|twelve|eighteen)(?:(?:\s*(?:months?|years?|weeks?))?\s*(?:-|–|up to|to|and)\s*(\d{1,2}|two|three|four|five|six|twelve))?[\s-]*(months?|years?|yrs?|weeks?)\b", re.I)
_NUM = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "nine": 9, "twelve": 12, "eighteen": 18}
_DUR_CUE = re.compile(r"duration|contract|appointment|position|fellowship|visit|stay|internship|tenure|term|period|residence|lasts?|up to|initial|funded|employment", re.I)
_DUR_NOT = re.compile(r"experience|within|since|after (the|your|obtaining)|before|post-?ph|old|\bage\b|ago|notice|past|last \d", re.I)


def months_of(title, text):
    """Length in months, as [min, max], from "4 to 6 months", "4-year contract", "6 months" ... or None."""
    for src in (title or "", (text or "")[:4000]):
        for m in DURATION.finditer(src):
            around = src[max(0, m.start() - 70): m.end() + 45]
            if src is not title and (not _DUR_CUE.search(around) or _DUR_NOT.search(src[max(0, m.start() - 25): m.end() + 30])):
                continue
            lo = _NUM.get(m.group(1).lower()) or (int(m.group(1)) if m.group(1).isdigit() else 0)
            hi = m.group(2)
            hi = lo if not hi else (_NUM.get(hi.lower()) or (int(hi) if hi.isdigit() else lo))
            unit = m.group(3).lower()
            f = 12 if unit.startswith("y") else (0.25 if unit.startswith("w") else 1)
            lo, hi = sorted((max(1, round(lo * f)), max(1, round(hi * f))))
            if 0 < hi <= 72:
                return [lo, hi]
    return None


def kind_of(title, text, hint=None, country="", sector=""):
    t = title or ""
    phd, pd = PHD_TITLE.search(t), POSTDOC.search(t)
    if FACULTY.search(t) and not phd and not re.search(r"\bfellowships?\b|\bintern", t, re.I):
        return "faculty"
    if re.search(r"\b(JRF|junior research fellow)", t, re.I) or (re.search(r"\b(SRF|senior research fellow)\b", t, re.I) and country == "IN"):
        return "project"
    if phd and pd:                                     # "PhD or postdoc position": take the half that is kept
        return "postdoc" if "phd" in DROP_KINDS else "phd"
    if INTERN.search(t) and not pd:
        return "internship"
    if phd:
        return "phd"
    if re.search(r"\bpre-?doc", t, re.I):
        return "project"
    if pd:
        return "postdoc"
    if PROJECT.search(t):
        return "project"
    if re.search(r"\bresearch associate\b", t, re.I) and (country == "IN" or (sector == "academic" and country not in ("US", "CA"))):
        return "postdoc"                               # India and Europe ask for a PhD; in the US and Canada it is often a bench post
    if hint in KINDS:
        return hint
    if FELLOWSHIP.search(t):
        return "fellowship"
    if SCIENTIST.search(t):
        return "scientist"
    if re.search(r"\bpost-?\s?doc(toral|s)?\b", (text or "")[:400], re.I):
        return "postdoc"
    return "other"


def sector_of(org, hint=None):
    if hint in SECTORS:
        return hint
    o = org or ""
    if NONPROFIT.search(o) and not re.search(r"universit", o, re.I):
        return "nonprofit"
    if COMPANY.search(o) and not re.search(r"universit|institut|hospital|\bcent(re|er)\b", o, re.I):
        return "industry"
    return "academic"


def work_of(title, text):
    d = f"{title or ''} {text or ''}"
    wet, dry = sum(1 for r in WET if r.search(d)), sum(1 for r in DRY if r.search(d))
    if DRY_TITLE.search(title or ""):
        dry += 3
    if wet >= 2 and dry >= 2:
        return "hybrid" if min(wet, dry) >= 0.4 * max(wet, dry) else ("wet" if wet > dry else "dry")
    if wet >= 2 or (wet and not dry and wet >= 1 and len(d) < 400):
        return "wet"
    return "dry" if dry >= 2 else "unknown"


def level_of(title, text, kind):
    if SENIOR_TITLE.search(title or "") and not re.search(r"senior research fellow|staff scientist", title or "", re.I):
        return "senior"
    years = [int(m.group(1)) for m in YEARS.finditer(text or "") if int(m.group(1)) < 30]
    if kind not in ("phd", "internship") and years and max(years) >= 5:
        return "senior"
    return "junior" if kind in ("phd", "internship", "project") else "mid"


def visa_of(text):
    """An explicit refusal beats everything; a welcome beats a generic work-permit line."""
    t = text or ""
    if VISA_REFUSED.search(t):
        return "restricted"
    if VISA_YES.search(t):
        return "sponsors"
    return "restricted" if VISA_RESTRICTED.search(t) else "unknown"


def relevant(title, topics, keep_untagged=False, ai_source=False, kind=""):
    if NOT_AN_OPENING.search(title or ""):
        return False
    if NOT_RESEARCH.search(title or "") and not re.search(r"scien|physic|quantum|astro|research", title or "", re.I):
        return False
    if re.search(r"\bsoftware engineer|\bdata engineer|\bdevops\b|\bfull[- ]stack|\bengineer trainee\b", title or "", re.I):
        return False
    core = [t for t in topics if t not in T.CONTEXT_ONLY]
    if not keep_untagged and far_title(title):
        return False
    if ai_source:                                      # a company board lists hundreds of posts: keep the junior ones
        return kind in ("internship", "project", "fellowship", "phd", "postdoc") and bool(core or T.AI_TOPICS & set(topics) or re.search(r"research|fellow", title or "", re.I))
    return bool(core) or keep_untagged


def classify(job):
    """Adds the feature fields to a normalised job dict in place and returns it."""
    title = job.get("title", "")
    text = " ".join(x for x in (job.get("description", ""), job.get("fields_text", "")) if x)
    both = title + " " + text
    hints = job.get("hints") or {}
    topics = [sid for sid, _ in T.tag(title, text[:6000])]
    if not topics or all(t in T.CONTEXT_ONLY for t in topics):
        topics += [t for t in hints.get("topics") or [] if t not in topics]
    where = locate(job.get("location", ""), job.get("org", ""), title)
    if not where["country"] and hints.get("country") in COUNTRIES:
        cc = hints["country"]
        where = {"country": cc, "region": COUNTRIES[cc][1], "remote": where["remote"]}
    if not where["country"] and hints.get("region"):
        where["region"] = hints["region"]
    sector = sector_of(job.get("org", ""), hints.get("sector"))
    kind = kind_of(title, text, hints.get("kind"), where["country"], sector)
    masters = bool(MASTERS_OK.search(both))
    for_phd = kind == "internship" and bool(PHD_STUDENTS.search(both))
    needs = not for_phd and (kind in ("postdoc", "faculty") or (kind != "phd" and bool(PHD_REQ.search(both)) and not masters) or bool(re.search(r"\bph\.?\s?d\.? only\b", title, re.I)))
    enrolled = kind == "internship" and bool(ENROLLED.search(both))
    job.update(
        topics=topics, passing=[] if hints.get("keep_untagged") else T.passing(title, text[:6000], topics), country=where["country"], region=where["region"], remote=where["remote"], sector=sector, kind=kind,
        work=work_of(title, text), level=level_of(title, text, kind), months=months_of(title, text) if kind != "faculty" else None,
        enrolled=enrolled, now=bool(masters and not needs and not enrolled and kind != "phd"), needs_phd=needs, visa=visa_of(both),
        exam=bool(where["country"] == "IN" and (EXAM.search(both) or re.search(r"\bJRF\b|junior research fellow", title, re.I))),
        relevant=relevant(title, topics, hints.get("keep_untagged", False), hints.get("sector") in ("ai", "quantum"), kind) and kind not in DROP_KINDS and not CHINA_ONLY.search(text)
        and not (needs and kind in ("internship", "scientist", "other"))
        and not (INTERNS_FOR == "phd" and kind == "internship" and not hints.get("keep_untagged") and not PHD_STUDENTS.search(both)))
    return job


# ── events ─────────────────────────────────────────────────────────────────
_EV_RULES = [
    ("school", _rx(r"\bschools?\b", r"\b(summer|winter|training|advanced|practical|hands-on) courses?\b", r"\bbootcamp\b|\bboot camp\b", r"\btutorials?\b", r"\btraining\b", r"\bMLSS\b", r"\bsummer program(me)?\b", r"\bacademy\b(?! of)")),
    ("talk", _rx(r"\bcolloqui\w+", r"\bseminars?\b(?! \(?GRS)", r"\bwebinars?\b", r"\bpublic lecture\b", r"\blectures?\b(?! school)", r"\bjournal club\b", r"^\s*talk\b")),
    ("workshop", _rx(r"\bworkshops?\b", r"\bhackathon\b|\bhack (day|week)\b", r"\bdiscussion meeting\b", r"\bhands-on\b")),
    ("conference", _rx(r"\bconferences?\b", r"\bsymposi\w+", r"\bcongress\b", r"\bmeetings?\b", r"\bassembly\b", r"\bGRC\b|\bGRS\b")),
]
# Meetings that sell acceptance: listed on open calendars, never worth a student's money
PREDATORY = _rx(r"\bmultidisciplinary (and|&|research)\b.*\bconference\b", r"\binternational conference on .*(engineering|management|humanities).*(science|technology)", r"\bCPD accredited\b", r"\bworld (congress|summit) on\b.*\b(webinar|expo)\b",
                r"\bscience,? engineering (and|&) (technology|management)\b")


def event_kind(title, raw_type, days):
    if raw_type in EVENT_KINDS and raw_type != "conference":
        if raw_type == "workshop" and _EV_RULES[0][1].search(title or ""):
            return "school"                            # calendars file summer schools under "workshops"
        return raw_type
    for text in (title or "", raw_type or ""):
        for k, rx in _EV_RULES:
            if rx.search(text):
                return "programme" if days > 70 and k not in ("talk", "school") else k
    return "programme" if days > 70 else "conference"


def classify_event(e):
    """Topics, region and kind for one event. Quantum and astronomy calendars keep events that name no sub-field."""
    title, text = e.get("title", ""), e.get("description") or ""
    topics = [sid for sid, _ in T.tag(title, text[:4000])]
    declared = " ".join(str(x) for x in e.get("declared") or [])
    quantum, astro, ai = (bool(re.search(p, declared, re.I)) for p in (r"quant|atom[-_ .]ph|optics", r"astro|gravitation|gr.qc", r"mlss|machine learning|data analysis"))
    core = [t for t in topics if t not in T.CONTEXT_ONLY]
    if quantum and not any(T.field_of(t) in ("qmem", "atoms", "qopt", "qinfo") for t in topics):
        topics.append("qinfo.general")
    if astro and not any(T.field_of(t) in ("astro", "astroml") for t in topics):
        topics.append("astro.general")
    if e.get("pinned") and not topics:
        topics.append("qinfo.general")
    if ai and not any(t.startswith("ml.") for t in topics):
        topics.append("ml.ml")
    where = locate(e.get("location") or "", "", title)
    if e.get("country") in COUNTRIES and not where["country"]:
        where = {"country": e["country"], "region": COUNTRIES[e["country"]][1], "remote": False}
    online = bool(e.get("online")) or bool(re.search(r"\b(online|virtual|zoom|hybrid)\b", f"{e.get('location') or ''} {title}", re.I))
    region = where["region"] if where["country"] else ("remote" if online else "unknown")
    a, b = e.get("start_date"), e.get("end_date") or e.get("start_date")
    days = (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days + 1 if a and b else 1
    kind = event_kind(title, e.get("raw_type"), days)
    e.update(topics=topics, passing=[] if e.get("pinned") else T.passing(title, text[:4000], topics), country=where["country"], region=region, online=online, kind=kind,
             relevant=bool(e.get("pinned") or ((core or quantum or astro or ai) and not PREDATORY.search(title) and not far_event(title, kind))))
    return e
