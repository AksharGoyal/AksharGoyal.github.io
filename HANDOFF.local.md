# Handoff: portfolio and learning projects

Paste this into a new session (personal account) as the first message, or point the session at this file.

## Purpose of all these sessions

I am a Data Engineer deliberately levelling up through weekend practice, on a rotation of domains (see `ROTATION.md` in the portfolio repo: Frontend, Backend, ML, AI/LLMs, Cybersecurity, Systems and Architecture; I am in cycle 1, weekend 1, Frontend). Cycle 1 means build real foundations. The goal is skill and judgment, not just working code: I want to understand why each choice is made, to name the principle behind it, and to ship things I can show (a portfolio site, public repos with tags and releases).

Three threads run in parallel, each its own session so none gets lost:
1. **Portfolio site:** polish it and add my other projects.
2. **Backend ladder (`shortlink-api`):** learn design patterns, idempotency, API versioning, CI and releases by building real services.
3. **Release engineering:** every project teaches tagging, semver, changelogs, GitHub Releases and shipping binaries, so I can build and release a real app or game.

Success looks like: I wrote the code, I can explain it line by line, the checks are green, and the glossary grew.

## How the sessions have run (copy this behaviour)

- Start each task by saying what we are doing, why, and what the learning outcome is. I often ask "why are we doing this?". Answer with the learning outcome, not just the mechanics.
- Guide in small steps: one concrete next step, the exact line or file to look at, a short hint, then I try. Review what I write like a PR, name the principle, and list nits after the blockers.
- When I say "just do it", "please fix it yourself" or "make the change", write it. When I am stuck ("I am confused"), show the code and then explain each line.
- When something fails, show how to debug it (read the log, reproduce locally, form a hypothesis, then fix). Don't just patch it.
- Verify before saying done: run the real command (`npm run check`, `npm run a11y`, `uv run pytest`) and report the output, including failures.
- Ask me for facts you can't know (links, wording, what an app predicts). Never invent them.
- Short answers by default, full detail when I ask for an explanation. End with the concrete next step.
- Keep scope tight. When work drifts from the goal, say so and park it in a separate session.

- Practice mode: act as a senior engineer mentoring me. Give hints, leading questions, snippets under 10 lines and PR-style reviews that name the exact principle. I write the code unless I say "just show me the code".
- Give trade-offs, not one "best" answer. Introduce one new concept per session.
- Git is read-only for you: log, status, diff, show and PR reads. I run every state-changing git command.
- No `Co-Authored-By` trailer and no Claude attribution lines in commits or PR text.
- PR body is a short `## Changes` list only.
- Idiomatic code, no narrative comments.
- Add beginner glossary entries proactively, before I ask, for the concepts in play.
- At the end of a session, remind me to update `LEARNING_LOG.md`, `GLOSSARY.md` and `ROTATION.md`.
- Frontend standards: semantic HTML, custom-property tokens, mobile-first CSS, `:focus-visible`, reduced-motion support, ES modules, `addEventListener`, `textContent`, `try/catch` around `localStorage`, progressive enhancement. Check Baseline status before recommending a newer feature.

## 1. Portfolio site (repo: AksharGoyal/AksharGoyal.github.io)

Plain HTML/CSS, no site JS, live at https://akshargoyal.github.io/. Deploys only `index.html`, `css/` and `assets/` through GitHub Actions.

Done this session:
- CodeQL alert #1 (`js/path-injection`) fixed and closed. No open alerts.
- Title changed to "Data Engineer".
- Open Graph image is generated from `index.html` by `npm run og`.
- Pages deploy publishes only the site files.
- PR #20 (page-load check), #21 (glossary), #22 (a11y audit in Chromium, Firefox and WebKit) and #19 (Dependabot: Playwright 1.65.1, Prettier 3.10.1, html-validate 11.21.1) are merged.
- `scripts/a11y.mjs` now has an `audit()` function, a flat `runs` list built with `flatMap`, a `violationCount`, and `process.exitCode`.

State at handoff:
- Local branch `docs/glossary-api-releases` has one commit, `docs: add API design, reliable processing and release glossary terms`. I have not confirmed it was pushed or that a PR exists. Check with `git status` and `gh pr list`.
- After pulling `main`, run `npm ci` and `npx playwright install chromium firefox webkit`.

Resolved: the WebKit `color-contrast` failures on `details[open] > ul > li` had real causes. The timeline hover dim was `opacity: 0.6` (4.01:1, now 0.75), the scroll reveal left content faded near the fold (range now `entry 0% entry 25%`), and the audit read colours mid-animation on the Linux WebKit runner (it now runs with `reducedMotion: "reduce"`). `a11y.mjs` logs the failing colours and ratio, so a recurrence explains itself. Read that data before guessing.

Leftover list:
1. **More projects on the site.** Add three cards after `alt-text-helper` in `index.html`, matching the existing `article.project` markup. Candidates, all public:
   - Toronto COVID-19 pipeline: https://github.com/AksharGoyal/data-eng-project-toronto-covid-data
   - Movie recommender: https://github.com/AksharGoyal/Movie-Recommendation-App
   - Accident severity: https://github.com/AksharGoyal/accident-severity-prediction-streamlit-app
   Still needed from me: what the accident-severity app predicts, from what data and with what model; any live demo links; the wording and tech chips from my resume. Put the data-engineering project first. Branch off `main`, for example `feat/more-projects`.

Not done and accepted: Lighthouse run, screen-reader test, a pause control for animations (WCAG 2.2.2). `requirements.txt` is unused and intentionally kept.

Public glossary: `resources/glossary/` (index in its `README.md`). New files this session: `engineering/api-design.md`, `engineering/releases.md`, `data-engineering/reliable-processing.md`, plus additions to the testing, browser-support, JavaScript, networking and security files.

## 2. Backend learning ladder (repo: AksharGoyal/shortlink-api)

Public repo, Python with FastAPI, `uv`, `ruff`, `pytest`. Python 3.13 is the floor and 3.14 is what I develop on. State at handoff: the first PR is merged (squash commit `a137902`), with `GET /` removed and a return type added.

Next, in order:
1. Run `uv run ruff format --check`. It wants two blank lines between `app = FastAPI()` and the decorator. Fix in the next PR.
2. CI on branch `ci/add-workflow`, file `.github/workflows/ci.yml`. Decide: trigger (`push`, `pull_request`, or both), step order (checkout, setup-uv, then sync with `--locked`, ruff, pytest), a matrix on 3.13 and 3.14, every `uses:` pinned to a full commit SHA with a version comment, uv version pinned, and `permissions: contents: read`.
3. Branch protection on `main`: require a PR and the CI check.
4. `.github/dependabot.yml` for the `github-actions` and `uv` ecosystems.
5. Product work toward `v0.1.0`, one PR each: `feat/create-link` (`POST /links`, validation), `feat/redirect` (`GET /{code}`), `feat/list-links` (pagination), `feat/delete-link`, then a README pass, `CHANGELOG.md` and the release.

The full ladder after that:
1. URL shortener with `/v1`: REST, validation, repository pattern, rate limiting, pagination.
2. Payments/ledger API in the same repo: idempotency keys, double-entry bookkeeping, transactions, optimistic locking, a breaking change that forces `/v2` and `v2.0.0-rc.1`, a deprecation policy for `/v1`.
3. Release automation: conventional commits, release-please or semantic-release, a Docker image built on tag push, PyPI trusted publishing. Release by hand first.
4. Job queue and worker: at-least-once delivery, idempotent consumers, retry with backoff and jitter, dead-letter queue, circuit breaker.
5. Capstone: a small Rust terminal game or CLI shipped as downloadable binaries. An Actions matrix cross-compiles for macOS, Linux and Windows and attaches binaries and SHA256 checksums to a GitHub Release.
6. Later: event-driven data pipeline (transactional outbox, idempotent loads, backfills, schema evolution) and a mini key-value store in Rust (write-ahead log, crash recovery).

Key distinction to keep in mind: package version (`2.3.1`, a build) is not the API version (`/v1`, a contract with clients).

## Setup notes for the new account and session

- Start the new session in `/Users/akshargoyal/Desktop/adeptmind-projects/akshar_s-project/AksharGoyal.github.io`. `CLAUDE.local.md` there (gitignored, so it stays on this machine) carries my practice-mode rules and frontend standards, and the session should read it automatically. If it does not, tell it to read that file first.
- `ROTATION.md` exists in that repo. `LEARNING_LOG.md` and `GLOSSARY.md` do not exist there, because the old `dev-practice` repo was deleted. Ask me where I want them, or fold them into `resources/glossary/` and a new log file.
- The old account's auto-memory does not carry over. The behaviour rules above replace it. Ask the new session to save them to its own memory.
- Backend session, in short: working through the CI lesson on `shortlink-api` (see section 2). Ask it for a status first: `git log --oneline -5` and `gh pr list`.
- The "caveman" terse style and the "concise" output style came from plugins and settings on the old setup. They are optional. Ask for short answers if you want that tone.

## First message to paste into the new session

> Read `HANDOFF.local.md` and `CLAUDE.local.md` in this repo. Then tell me in five lines what you understood about the purpose, my working style and the open tasks. Ask me which thread to continue (portfolio or shortlink-api) and what the first concrete step is. Follow the working-style section exactly.

## Concepts covered so far (all in the glossary)

ES modules and top-level await, destructuring, the temporal dead zone, shadowing, `try`/`finally` and resource leaks, `process.exitCode` vs `process.exit`, `flatMap`, path traversal and prefix confusion, ephemeral ports, a vacuous pass and negative tests, fixed sleeps and flaky tests, test matrix and cartesian product, browser engines and why Playwright WebKit is not Safari, single responsibility principle, cognitive complexity, GitHub Actions basics (workflow, job, step, runner, permissions, concurrency, artifacts, OIDC, SHA pinning), required status checks, squash merges (use `git branch -D` afterwards), single source of truth, idempotency, API versioning, rate limiting, pagination, optimistic locking, repository and strategy patterns, delivery guarantees, dead-letter queue, circuit breaker, outbox, semver, tags and releases.
