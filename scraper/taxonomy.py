"""
The taxonomy: Avirup's two halves with equal standing. AI for stars (his PhD) and quantum light and matter.

A sub-field id is "<field>.<name>" (qmem.memory). Patterns are case-insensitive regular expressions.
  "!..."  strong: one mention in the description is enough to tag the sub-field
  "~..."  generic: never tags on its own, even in a title; it only counts towards the two-pattern rule
  "@..."  read in the title only, and strong there
Otherwise a sub-field is tagged when the title matches, or when two different patterns match the text.

A posting belongs on the site only if it has a topic outside CONTEXT_ONLY: machine learning, statistics and
general physics need a quantum or astronomy topic beside them. The field filter and every ranking profile
use these ids; tests/test_config.py fails on an unknown one.
"""

import re

FIELDS = {
    "qmem": "Quantum memory & slow light",
    "atoms": "Rydberg & cold atoms",
    "qopt": "Quantum optics & photonics",
    "qinfo": "Quantum computing & information",
    "astroml": "AI for astronomy",
    "astro": "Stars & astrophysics",
    "ml": "Machine learning & statistics",
    "phys": "Physics (general)",
}

SUBFIELDS = {
    # ── his quantum work ───────────────────────────────────────────────────
    "qmem.memory": ("Quantum memory & QRAM", [r"!\bquantum (optical )?memor(y|ies)\b", r"!\bQRAM\b|\bquantum random[- ]access\b", r"!\bquantum repeaters?\b", r"!\b(photon(ic)?|light|quantum state) storage\b|\bstorage of (light|photons)\b"]),
    "qmem.eit": ("EIT, slow light & polaritons", [r"!\belectromagnetically[- ]induced transparency\b", r"!\bdark[- ]state polariton\w*", r"!\bslow light\b|\bstopped light\b", r"!\bcoherent population trapping\b", r"!\bpolariton\w*", r"!\bcoherent (light[- ]atom|atom[- ]light)\b"]),
    "qmem.network": ("Quantum networks & communication", [r"!\bquantum (network\w*|internet|communication\w*|cryptography)\b", r"!\bQKD\b|\bquantum key distribution\b", r"!\bentanglement (distribution|swapping)\b"]),
    "atoms.rydberg": ("Rydberg physics", [r"!\brydberg\b"]),
    "atoms.neutral": ("Neutral & cold atoms", [r"!\bneutral[- ]atoms?\b", r"!\b(ultra[- ]?cold|cold) (atom\w*|molecul\w*|quantum gas\w*)\b", r"!\boptical (tweezers?|lattices?)\b", r"!\batomic ensembles?\b", r"!\blaser[- ]cool\w*", r"!\batom arrays?\b", r"!\bBose[- ]Einstein condens\w*", r"!\batomic(,)? (molecular|physics)\b|\bAMO\b"]),
    "qopt.optics": ("Quantum optics & photonics", [r"!\bquantum optic\w*", r"!\bsingle[- ]photons?\b", r"!\bquantum photonic\w*|\bintegrated photonics\b", r"!\bcavity (QED|quantum electrodynamics)\b", r"!\blight[- ]matter (interaction|coupling)\w*", r"!\bnon-?linear optic\w*", r"!\bphoton[- ]photon\b", r"\b(nano-?)?photonics?\b", r"\blasers?\b", r"~\boptic(s|al)\b"]),
    "qinfo.computing": ("Quantum computing & algorithms", [r"!\bquantum comput\w*", r"!\bquantum algorithm\w*", r"!\bqubits?\b", r"!\bquantum (logic )?gates?\b", r"!\bquantum error[- ]correct\w*|\bfault[- ]tolerant quantum\b", r"!\bquantum (circuit|simulat)\w*", r"!\bquantum machine learning\b"]),
    "qinfo.hardware": ("Superconducting, ion & solid-state qubits", [r"!\bsuperconducting (qubit|circuit|quantum)\w*", r"!\btrapped[- ]ions?\b|\bion traps?\b", r"!\bspin qubits?\b|\bsilicon qubits?\b", r"!\bcolou?r cent(re|er)s?\b|\bNV cent(re|er)s?\b|\bnitrogen[- ]vacancy\b", r"!\bquantum dots?\b", r"!\bquantum (devices?|hardware|engineering)\b"]),
    "qinfo.theory": ("Quantum information & foundations", [r"!\bquantum information\b", r"!\b(quantum foundations|foundations of quantum)\b", r"!\b(quantum )?entanglement\b", r"!\bquantum (thermodynamics|metrology|sensing|sensors?|measurement|control)\b", r"!\bopen quantum systems?\b"]),
    "qinfo.general": ("Quantum science (general)", [r"!\bquantum (technolog\w*|science\w*|physics|research|phenomena|matter|materials)\b", r"@\bquantum\b(?! chemistry)", r"~\bquantum\b"]),
    # ── AI for stars ───────────────────────────────────────────────────────
    "astroml.ml": ("Machine learning in astronomy", [r"!\b(machine|deep) learning (for|in|and) (astro\w*|cosmolog\w*|stellar)\b", r"!\bastro-?informatics\b", r"!\bastro-?statistics\b", r"!\b(machine|deep) learning\b[^.]{0,40}\b(stars?|stellar|galax\w+|exo-?planets?|spectr\w+|telescopes?|astronom\w+)\b", r"!\b(astro\w*|cosmolog\w*) (and|&|with) (machine learning|artificial intelligence|AI|data science)\b", r"!\b(AI|artificial intelligence) (for|in) (astro\w*|cosmolog\w*)", r"!\bsimulation[- ]based inference\b"]),
    "astro.stellar": ("Stars & stellar parameters", [r"!\bstellar (parameters?|astrophysics|physics|spectr\w+|evolution|populations?|structure|activity|atmospheres?|abundances?|ages?|labels?|astronomy)\b", r"!\b(young|cool|low-mass|massive|variable|binary) stars?\b|\b(white|brown|M|ultracool) dwarfs?\b", r"!\bgalactic archa?eolog\w*", r"!\b(4MOST|SDSS-V|LAMOST|APOGEE|GALAH|Gaia-ESO)\b", r"!\bcepheids?\b|\bRR Lyrae\b", r"!\bastero-?seismolog\w*", r"!\bvariable stars?\b", r"!\bGaia (DR\d|data|mission|spectr\w+)\b", r"\bstars?\b", r"\bspectroscop(y|ic) surveys?\b"]),
    "astro.exoplanets": ("Exoplanets", [r"!\bexo-?planet\w*"]),
    "astro.plasma": ("Plasma, solar & MHD", [r"!\bmagneto-?hydrodynamic\w*|\bMHD\b", r"!\bsolar physics\b|\bheliophysics\b", r"!\bplasma (physics|astrophysics)\b", r"\bplasmas?\b"]),
    "astro.general": ("Astronomy & astrophysics", [r"!\bastronom\w*", r"!\bastro-?physic\w*", r"!\bcosmolog\w*", r"!\bgalax(y|ies)\b", r"!\btelescopes?\b", r"!\b(gravitational waves?|black holes?|neutron stars?)\b"]),
    # ── methods ────────────────────────────────────────────────────────────
    "ml.ml": ("AI & machine learning", [r"!\bmachine learning\b", r"!\bdeep learning\b", r"!\bartificial intelligence\b", r"!\bneural networks?\b", r"\bAI\b", r"\bfoundation models?\b", r"\breinforcement learning\b", r"\b(NeurIPS|ICML|ICLR|MLSS)\b"]),
    "ml.sci": ("AI for science & trustworthy ML", [r"!\bbayesian (neural networks?|deep learning)\b", r"!\bscientific machine learning\b", r"!\b(AI|artificial intelligence|machine learning) for (science|physics|the physical sciences)\b", r"!\bphysics[- ]informed (neural|machine|deep)\w*", r"!\bprobabilistic machine learning\b",
                                                      r"@\buncertainty quantification\b", r"@\btrustworthy (AI|machine learning)\b"]),
    "ml.bayes": ("Bayesian & statistical inference", [r"!\bbayesian (neural networks?|inference|deep learning|methods)\b", r"!\buncertainty quantification\b", r"!\bstatistical (methods|inference|learning)\b", r"\bbayesian\b", r"~\bdata science\b"]),
    # ── general ────────────────────────────────────────────────────────────
    "phys.general": ("Physics (general)", [r"!\bphysics\b", r"!\btheoretical physics\b", r"!\bcondensed matter\b", r"!\bquantum field theory\b"]),
}


def field_of(node):
    return node.split(".", 1)[0]


CONTEXT_ONLY = {"ml.ml", "ml.bayes", "phys.general"}
AI_TOPICS = {"astroml.ml", "ml.ml", "ml.bayes", "ml.sci"}
# The two halves of his work, for the site's switch and for taking turns in the lists.
SIDES = {"stars": ("astroml", "astro", "ml"), "quantum": ("qmem", "atoms", "qopt", "qinfo")}
# Close enough to his work that a title from particle theory or cosmology is still worth showing.
CLOSE = {"qmem.memory", "qmem.eit", "qmem.network", "atoms.rydberg", "atoms.neutral", "qopt.optics", "qinfo.computing", "qinfo.hardware", "astroml.ml", "astro.stellar", "astro.exoplanets", "astro.plasma", "ml.sci", "ml.ml", "ml.bayes"}

def _compile(pattern):
    title_only = pattern.startswith("@")
    return (pattern.startswith("!") or title_only, pattern.startswith("~"), title_only,
            re.compile(pattern.lstrip("!~@"), re.I))


# Patterns made only of acronyms are matched case-sensitively, so "ai" or "eeg" inside ordinary words do not count.
def _cased(p):
    words = re.findall(r"[A-Za-z]+", re.sub(r"\\[a-zA-Z]", " ", p))
    return bool(words) and all(w.isupper() for w in words)


def _build(p):
    strong, generic, title_only, rx = _compile(p)
    return strong, generic, title_only, re.compile(rx.pattern) if _cased(p) else rx


COMPILED = {sid: [_build(p) for p in pats] for sid, (_, pats) in SUBFIELDS.items()}
NODES = set(FIELDS) | set(SUBFIELDS)


def label(node):
    return SUBFIELDS[node][0] if node in SUBFIELDS else FIELDS.get(node, node)


def passing(title, text, topics):
    """The topics a posting mentions once in its text and never in its title: a list of a big institute's interests, not the job."""
    out = []
    for sid in topics:
        pats = COMPILED.get(sid) or []
        if not any(rx.search(title or "") for _, _, _, rx in pats) and sum(len(rx.findall(text or "")) for _, generic, only, rx in pats if not generic and not only) <= 1:
            out.append(sid)
    return out


def tag(title, text):
    """Sub-fields found in a posting, strongest first, as [(id, strength)]."""
    title, text = title or "", text or ""
    out = []
    for sid, pats in COMPILED.items():
        t_hits = d_hits = specific = 0
        strong_hit = False
        for strong, generic, title_only, rx in pats:
            if rx.search(title):
                if generic:
                    d_hits += 1
                else:
                    t_hits += 1
            elif not title_only and rx.search(text):
                d_hits += 1
                specific += not generic
                strong_hit = strong_hit or strong
        if t_hits or strong_hit or (d_hits >= 2 and specific):
            out.append((sid, 3 * t_hits + d_hits))
    out.sort(key=lambda x: -x[1])
    return out
