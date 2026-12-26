# Runbook

## Before sharing it

The page shows a cartoon avatar and a first name, no photo and no contact details. To hide the avatar, set `portrait: ""` in
`scraper/site.yaml`. Search engines are asked not to index the page, but the repository and the site are public: anyone with the link can open them.

## 1. First deployment

1. GitHub, **+ → New repository**, name `polariton`, Public, without a README. (Pages on a free account needs a public repository.)
2. Push the folder to `main`.
3. **Settings → Pages → Source: GitHub Actions.**
4. **Actions → "Update and publish" → Run workflow.** The site appears at `https://astrophysicist-abhi26.github.io/polariton/`.
5. **Actions → "Build Android app" → Run workflow** if it has not run already. It puts `Polariton.apk` on the Releases page, which the site's *Android app* button opens.

## 2. After the first run

Open the **Sources** tab. Green is fine. Amber "unconfirmed" means an address that was never tested, including the company job boards
and some research feeds. Find the right address, change the YAML entry and check it (`python scraper/doctor.py --only "<name>"`, or
`python scraper/news.py --only "<name>"` for a feed).

FindAPhD, EURAXESS, Academic Positions and LinkedIn are not read automatically. The *Search elsewhere* tab opens them; worth a look
once a week. Pin a good find with **Add an opening or event**.

## 3. On a phone

Open the site, tap **Android app**, download, and allow installing from the browser when Android asks. iPhone: tap **Get the app** and follow the steps.

## 4. Looking after it

* A failing source keeps its last good entries for 10 days; a failing feed keeps its items until they age out.
* **Add an opening or event** in the footer opens a short form on GitHub. The entry stays until the issue is closed.
* The **digest** issue gets a comment on days with new matches. Watch the repository to receive it by e-mail.
* Check the dates in `programmes.yaml` and the curated list in `events.yaml` twice a year. Passed dates disappear by themselves.
* GitHub pauses scheduled runs in a repository without commits for 60 days and sends an e-mail. One click turns them on again.
