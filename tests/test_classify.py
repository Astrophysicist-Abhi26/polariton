from classify import classify, classify_event


def c(title, description="", org="", location="", **hints):
    return classify({"title": title, "description": description, "org": org, "location": location, "hints": hints})


def test_his_own_field_comes_out_on_top():
    j = c("Postdoc position: quantum memory in rare-earth crystals", "We store single photons with a control field. A PhD is required.", "University of Geneva", "Geneva, Switzerland")
    assert (j["kind"], j["region"], j["needs_phd"]) == ("postdoc", "europe", True)
    assert "qmem.memory" in j["topics"] and j["relevant"]


def test_the_other_sides_of_his_cv_are_recognised():
    for title, topic in (("Postdoc in Rydberg atom arrays", "atoms.rydberg"), ("Postdoctoral researcher: electromagnetically induced transparency", "qmem.eit"), ("Postdoc in quantum computing", "qinfo.computing"),
                         ("Postdoc on single-photon sources", "qopt.optics"), ("Postdoc in quantum key distribution", "qmem.network"), ("Postdoc in asteroseismology", "astro.stellar"),
                         ("Postdoc: machine learning for stellar spectroscopy", "astroml.ml")):
        j = c(title)
        assert topic in j["topics"] and j["kind"] == "postdoc" and j["relevant"], title


def test_postdocs_stay_and_other_posts_go():
    for t in ("Postdoctoral position in quantum optics", "Senior Postdoc, Rydberg experiments"):
        j = c(t)
        assert j["kind"] == "postdoc" and j["relevant"], t
    for t in ("PhD position in quantum memory", "Professor of Quantum Physics", "Group leader in quantum computing", "Junior Research Fellow in quantum technologies", "Quantum optics scientist"):
        assert not c(t)["relevant"], t
    j = c("PhD Students and Postdoctoral Researchers in Quantum Technologies")
    assert j["kind"] == "postdoc" and j["relevant"]
    j = c("Research Associate in quantum technologies", "", "Imperial College London", "London, UK")      # a postdoc in all but name
    assert j["kind"] == "postdoc" and j["relevant"]


def test_visits_and_internships_are_for_phd_students():
    j = c("Visiting PhD student in quantum optics", "Three months in our laboratory.", "Institute", "Vienna, Austria")
    assert j["kind"] == "internship" and j["relevant"]
    assert c("Quantum computing internship", "Open to candidates currently pursuing a PhD in physics.", "Institute", "Vienna, Austria")["relevant"]
    assert not c("Quantum computing internship", "You must be enrolled at a university as a Master student.", "Institute", "Vienna, Austria")["relevant"]


def test_who_may_apply():
    assert c("PhD in quantum optics", "This studentship is only open to UK students.")["visa"] == "restricted"
    assert c("PhD in quantum optics", "Applicants of any nationality are welcome.")["visa"] == "sponsors"
    assert c("PhD in quantum optics", "Open to International and UK (home) students.")["visa"] != "restricted"
    assert c("Research assistant in quantum optics", "We are unable to sponsor visas for this role.")["visa"] == "restricted"


def test_off_topic_is_dropped():
    for t, d in (("Postdoc in Roman history", ""), ("Software Engineer, Infrastructure", "Kubernetes, AI"), ("Sales Manager, lasers", "photonics"),
                 ("Postdoc in deep learning for finance", "machine learning"), ("Postdoc in cancer immunology", "T cells and tumours")):
        assert not c(t, d)["relevant"], t


def test_neighbouring_fields_need_something_close_in_the_title():
    for t in ("Postdoctoral positions in String Theory", "Postdoc in Particle Theory", "Postdoc in theoretical cosmology", "Postdoctoral position in quantum gravity", "Postdoc: weak lensing and galaxy clusters"):
        assert not c(t, "Quantum information, entanglement, qubits, astronomy and machine learning.")["relevant"], t
    for t in ("Postdoc in simulation-based inference for cosmology", "Postdoctoral Position in Particle Theory and Quantum Simulation", "Machine learning for astronomy and cosmology: postdoc"):
        assert c(t, "Astronomy.")["relevant"], t


def test_his_phd_topic_is_recognised():
    j = c("Machine Learning and Young Stars: Postdoctoral Research Fellow", "Stellar parameters with simulation-based inference.")
    assert {"astroml.ml", "astro.stellar"} <= set(j["topics"]) and j["relevant"]
    assert "astro.stellar" in c("4MOST Postdoctoral Fellow")["topics"]
    assert "ml.sci" in c("Postdoc in scientific machine learning")["topics"] and c("Postdoc in scientific machine learning")["relevant"]


def test_company_boards_keep_only_junior_research():
    assert c("Quantum Research Intern", "Neutral-atom quantum computing. For PhD students.", "QuEra", "Boston, MA", sector="quantum")["relevant"]
    assert c("Postdoctoral Researcher, Neutral Atoms", "Rydberg gates.", "QuEra", "Boston, MA", sector="quantum")["relevant"]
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
    for t in ["Physics Expert (PhD / Postdoc), remote AI training contract", "Physics Expert (Quantum Optics), remote AI research contract", "Master's in Mathematical Physics", "Physics, Astronomy, and Optics Research Experience for Undergraduates (REU) Program",
              "College-level summer teaching opportunity", "Mechanical Technician — Hardware Engineering", "Internship – Technical Product Management", "Staff Scientific Computing Engineer - Quantum"]:
        assert not c(t, "Quantum computing and qubits.")["relevant"], t
    for t in ["Postdoc position on quantum memories", "Visiting PhD student: Rydberg atoms", "Postdoctoral fellowship: quantum information"]:
        assert c(t, "Quantum optics.")["relevant"], t

