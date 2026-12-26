from classify import classify, classify_event


def c(title, description="", org="", location="", **hints):
    return classify({"title": title, "description": description, "org": org, "location": location, "hints": hints})


def test_his_own_field_comes_out_on_top():
    j = c("PhD position: quantum memory in rare-earth crystals", "We store single photons with a control field. A Master's degree is required.", "University of Geneva", "Geneva, Switzerland")
    assert (j["kind"], j["region"], j["needs_phd"]) == ("phd", "europe", False)
    assert "qmem.memory" in j["topics"] and j["relevant"]


def test_the_other_sides_of_his_cv_are_recognised():
    for title, topic in (("PhD in Rydberg atom arrays", "atoms.rydberg"), ("Doctoral student: electromagnetically induced transparency", "qmem.eit"), ("PhD position in quantum computing", "qinfo.computing"),
                         ("PhD on single-photon sources", "qopt.optics"), ("PhD in quantum key distribution", "qmem.network"), ("PhD in asteroseismology", "astro.stellar"),
                         ("PhD: machine learning for stellar spectroscopy", "astroml.ml")):
        j = c(title)
        assert topic in j["topics"] and j["kind"] == "phd" and j["relevant"], title


def test_postdocs_and_faculty_are_dropped_but_mixed_calls_stay():
    for t in ("Postdoctoral position in quantum optics", "Professor of Quantum Physics", "Group leader in quantum computing", "Senior Postdoc, Rydberg experiments"):
        assert not c(t)["relevant"], t
    j = c("PhD Students and Postdoctoral Researchers in Quantum Technologies")
    assert j["kind"] == "phd" and j["relevant"]


def test_posts_before_the_phd():
    j = c("Junior Research Fellow", "Quantum technologies project. MSc with NET or GATE.", "IISER Pune", "Pune, India")
    assert j["kind"] == "project" and j["exam"] and j["relevant"]
    assert not c("Project Associate in quantum optics", "MSc in physics", "IISc", "Bengaluru, India")["exam"]
    j = c("Quantum computing internship", "You must be enrolled at a university as a Master student.", "Institute", "Vienna, Austria")
    assert j["kind"] == "internship" and j["enrolled"] and not j["now"]
    assert not c("Research Associate in quantum technologies", "", "Imperial College London", "London, UK")["relevant"]      # a postdoc in all but name


def test_who_may_apply():
    assert c("PhD in quantum optics", "This studentship is only open to UK students.")["visa"] == "restricted"
    assert c("PhD in quantum optics", "Applicants of any nationality are welcome.")["visa"] == "sponsors"
    assert c("PhD in quantum optics", "Open to International and UK (home) students.")["visa"] != "restricted"
    assert c("Research assistant in quantum optics", "We are unable to sponsor visas for this role.")["visa"] == "restricted"


def test_off_topic_is_dropped():
    for t, d in (("PhD in Roman history", ""), ("Software Engineer, Infrastructure", "Kubernetes, AI"), ("Sales Manager, lasers", "photonics"),
                 ("PhD in deep learning for finance", "machine learning"), ("PhD in cancer immunology", "T cells and tumours")):
        assert not c(t, d)["relevant"], t


def test_company_boards_keep_only_junior_research():
    assert c("Quantum Research Intern", "Neutral-atom quantum computing.", "QuEra", "Boston, MA", sector="quantum")["relevant"]
    assert not c("Senior Staff Scientist, Quantum Hardware", "qubits", "IonQ", "College Park, MD", sector="quantum")["relevant"]
    assert not c("Account Executive", "quantum", "IonQ", "London, UK", sector="quantum")["relevant"]


def ev(title, start="2027-03-01", end=None, **kw):
    return classify_event({"title": title, "start_date": start, "end_date": end or start, **kw})


def test_event_kinds_and_topics():
    assert ev("Summer school on quantum optics", raw_type="workshop")["kind"] == "school"
    assert ev("Seminar: Rydberg atom arrays")["kind"] == "talk"
    assert ev("Annual meeting", declared=["quantum"])["topics"] == ["qinfo.general"]
    assert ev("Annual meeting", declared=["astrophysics"])["topics"] == ["astro.general"]
    assert not ev("Annual meeting on dentistry")["relevant"]
    assert not ev("International Conference on Engineering, Management and Science", declared=["quantum"])["relevant"]      # pay-to-publish style
    assert ev("Quantum memory talk", location="Online")["region"] == "remote"


def test_listings_seen_on_the_live_site_that_are_not_for_him():
    for t in ["Physics Expert (PhD / Postdoc), remote AI training contract", "Master's in Mathematical Physics", "Physics, Astronomy, and Optics Research Experience for Undergraduates (REU) Program",
              "College-level summer teaching opportunity", "Mechanical Technician — Hardware Engineering", "Internship – Technical Product Management", "Staff Scientific Computing Engineer - Quantum"]:
        assert not c(t, "Quantum computing and qubits.")["relevant"], t
    for t in ["PhD position on quantum memories", "Master's thesis student: Rydberg atoms", "BS, MS, and PhD Physics Programs: quantum information"]:
        assert c(t, "Quantum optics.")["relevant"], t

