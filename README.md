# Akshar Goyal

Personal portfolio: who I am, the backend and data engineering work I have done, and the project I built.

- **Site:** https://akshargoyal.github.io (GitHub Pages, built from `main`)

## Approach

Plain HTML and CSS with a little JavaScript, and no framework or build step, so
the pages are fast, accessible and easy to read. Each page loads only the scripts
it uses, and the main page works without any. Tooling checks the code and generates the
link-preview image; nothing is compiled into the page.

## Run locally

```bash
npm run serve   # python3 -m http.server 8000
```

Then open http://localhost:8000. Serving over HTTP matches production better
than opening `index.html` directly, though that also works since all paths are
relative.

## Structure

```
index.html      Home page: intro, about, education, experience, projects, skills
projects/       One folder per project page (projects/shortlink/ shortens links,
                projects/crash-safe-payments/ is a live RabbitMQ demo,
                projects/wiki-spikes/ charts the biggest Wikipedia spikes)
tools/          Redirects from the old addresses of those pages
js/             One script per project or feature
css/            Design tokens and styles
assets/         Favicon, link-preview image and self-hosted font
scripts/        Accessibility check and the link-preview image generator
tests/          Tests for the chart's calculations
.github/        Quality-checks and Pages deploy workflows, Dependabot config
package.json    Dev tooling only (Prettier, html-validate, stylelint, axe, Playwright)
resources/      Learning notes and a glossary
```

## The link shortener

`projects/shortlink/` calls [shortlink-api](https://github.com/AksharGoyal/shortlink-api).
On `localhost` it uses an API running on port 8001 instead of the live one, so
testing doesn't create real links. In the shortlink-api folder, run:

```bash
WEB_ORIGIN=http://localhost:8000 STORAGE=memory uv run fastapi dev src/shortlink_api/main.py --port 8001
```

Then open http://localhost:8000/projects/shortlink/.

`projects/crash-safe-payments/` calls the live demo of [crash-safe-payments](https://github.com/AksharGoyal/crash-safe-payments),
which only accepts requests from the published site. On localhost the page loads
but says it can't reach the demo.

`projects/wiki-spikes/` draws `https://akshargoyal.github.io/wiki-spikes/spikes.json`,
which the [wiki-spikes](https://github.com/AksharGoyal/wiki-spikes) pipeline publishes
every day. It uses the live data on localhost too.

## Checks

```bash
npm ci
npm run check   # Prettier, html-validate, stylelint, ESLint, and the tests
npm run a11y    # axe-core in Chromium, Firefox and WebKit: light and dark, desktop and mobile
```

`npm run a11y` needs a browser once: `npx playwright install chromium firefox webkit`. CI runs
the same checks on every pull request (the "Quality checks" workflow).

## Link-preview image

`assets/og-image.jpg` (1200x630) is generated from `scripts/og-image.html`, which
reuses the site's design tokens. The name, tagline and domain are read from
`index.html`. After changing any of them or the palette, run:

```bash
npm run og
```

Social sites cache preview images. After a deploy, refresh LinkedIn's copy with
its Post Inspector.

## Deployment

The "Deploy to GitHub Pages" workflow publishes only `index.html`, `projects/`, `tools/`, `js/`,
`css/` and `assets/`, when a push to `main` changes them. Tooling, scripts and `resources/` are not served.

## Resources

`resources/` holds a glossary of software and data engineering terms, grouped by
topic (frontend, networking, security, data engineering and engineering
practices), plus a frontend reading list. Start at
[`resources/glossary/README.md`](resources/glossary/README.md).

## Standards

Goals, with what has been verified so far:

- Accessible (WCAG 2.2 AA): axe-core reports no violations in light and dark mode
  at desktop and mobile widths. The animations have no pause control
  (WCAG 2.2.2), and there has been no screen-reader or Lighthouse pass yet.
- Mobile-first and responsive: checked at 375px and 1280px.
- Works in current Chrome, Safari and Firefox: the axe audit runs in Chromium,
  Firefox and WebKit (Safari's engine). It has not been run in real Safari.
