# Releases and versioning

How versions are numbered, prepared, tagged, published and automated.

- **Semantic versioning (semver)** — version numbers shaped `MAJOR.MINOR.PATCH`. Bump PATCH for bug fixes, MINOR for new backward-compatible features, MAJOR for breaking changes. It lets users judge the risk of an upgrade from the number alone.
  **Seen in:** semver.org, and the version in any `package.json` or `pyproject.toml`.

- **Pre-release / release candidate** — a version published for testing before the real one, such as `2.0.0-rc.1`. It sorts before `2.0.0` under semver, so tools don't pick it up as the stable version by default.
  **Seen in:** the "Pre-release" badge on a GitHub Release.

- **Choosing the next version** — the largest change since the last release decides the bump: breaking → major, backwards-compatible feature → minor, fix → patch. Under `0.x`, projects commonly use the minor number for breaking changes until `1.0.0` declares the API stable. Keeping an `Unreleased` changelog section makes the decision a matter of reading it.
  **Seen in:** release checklists that start with "review the Unreleased section".

- **What `1.0.0` promises** — under `0.x`, anything may change and a breaking change only bumps the minor number. `1.0.0` is a promise: from now on, breaking the API needs a new major version (`2.0.0`), so clients can upgrade within `1.x` safely. Release it when the API's shape is settled, not when it is "finished": make the remaining breaking changes (URL prefix, error format, auth model, new required fields) while still in `0.x`, then freeze.
  **Seen in:** shortlink-api staying on `0.x` until the `/v1` prefix, link expiry, rate limiting and tested backups were in, then releasing `1.0.0`.

- **Ship security fixes on their own** — when a live service has a security hole, release the fix as soon as it is deployed and verified, instead of waiting for the features planned for the same version. Bundling makes users wait for unrelated work and makes the release harder to review. Locking down an endpoint that used to be open breaks clients that relied on it, so under 0.x it is a minor bump (`0.3.0` → `0.4.0`).
  **Seen in:** releasing the admin API key as `0.4.0` by itself, moving rate limiting to the next version.

- **Package version vs API version** — they are different things. The package version (`2.3.1`) names a build of the code. The API version (`/v1`) names a contract with clients. One package release can serve several API versions, and a MAJOR package bump usually means a new API version.
  **Seen in:** a service whose docs list both `/v1` and `/v2` endpoints.

- **Changelog** — a human-written file listing what changed in each version, grouped as Added, Changed, Deprecated, Removed, Fixed and Security. It is written for users, so it is not a copy of `git log`.
  **Seen in:** a `CHANGELOG.md` following keepachangelog.com.

- **Released changelog entries are immutable** — a published version's notes describe what that version did, including its limitations. Record fixes in the next version's section instead of editing history.
  **Seen in:** a changelog where a "Known limitations" item in one version is resolved under "Fixed" in the next.

- **Deprecation policy** — a promise about how long an old feature or API version keeps working after you announce its removal. It gives users time to migrate instead of breaking them on upgrade.
  **Seen in:** the "Deprecated" section of a changelog, or a `Deprecation` HTTP header.

- **Release readiness** — a version is ready when its behaviour is deliberate, documented and tested, not merely working. Accidental behaviour becomes part of the contract once released, so either pin it with a test or list it as a known limitation in the changelog.
  **Seen in:** pre-release checklists in project contributing guides.

- **Release PR** — a pull request dedicated to preparing a release (version bump, changelog heading and date) so the release itself is reviewed and CI-checked before tagging.
  **Seen in:** "chore: release x.y.z" pull requests, often opened by release-please.

- **Version bump and lockfile** — in Python projects managed by uv, the project's own version is also recorded in `uv.lock`. `uv version --bump patch|minor|major` updates both; a hand edit to `pyproject.toml` without re-locking breaks `uv sync --locked`.
  **Seen in:** a release PR that touches `pyproject.toml`, `uv.lock` and `CHANGELOG.md`.

- **Git tag (annotated vs lightweight)** — a permanent name for one commit, such as `v1.2.0`. Tags don't move when new commits arrive. A lightweight tag is just a ref to a commit. An annotated tag (`git tag -a`) is a full object that also stores the tagger, a date and a message, and can be signed (`-s`); use annotated or signed tags for releases. Push them explicitly with `git push origin <tag>`. Never move a released tag: fix forward with a new version.
  **Seen in:** the "Tags" page of any GitHub repository; `git show v1.2.0` printing tagger and message above the commit.

- **Tag ruleset** — a repository rule that protects tags matching a pattern (`v*`) from being moved or deleted, so a published release always points at the same commit.
  **Seen in:** Settings → Rules → Rulesets → New tag ruleset on GitHub.

- **Verifying a signature** — a signature proves which *key* signed a commit or tag; something else has to map that key to a person. Locally, `git verify-commit <sha>`, `git verify-tag <tag>` or `git log --show-signature` check it; with SSH signing, Git names the signer from `gpg.ssh.allowedSignersFile` (`email key` per line), and an unknown key gives `No principal matched`. On GitHub, **Verified** means the key matches one uploaded to a GitHub account. Squash-merge commits are signed by GitHub's own key, because GitHub created them.
  **Seen in:** the Verified badge on shortlink-api's `v0.1.1`; `~/.ssh/allowed_signers`.

- **GitHub Release** — a page built on a tag, with release notes and downloadable files (binaries, archives). A tag marks the commit, and the release is how users find and download it.
  **Seen in:** the "Releases" panel on the right of a repository page.

- **Release artifact** — a file produced by a build and attached to a release, such as a binary, a wheel or a Docker image. Users download the artifact, not the source.
  **Seen in:** the "Assets" list under a GitHub Release.

- **Checksum** — a short fingerprint of a file (SHA-256) published beside it. A user who computes the same fingerprint knows the download wasn't corrupted or swapped.
  **Seen in:** a `SHA256SUMS` file next to release downloads.

- **Cross-compilation** — building a program for a different operating system or CPU than the one you build on. A CI matrix builds macOS, Linux and Windows binaries so users don't need a compiler.
  **Seen in:** a GitHub Actions `matrix` with several `os` values.

- **Trusted publishing (OIDC)** — publishing a package to a registry such as PyPI from CI with a short-lived identity token instead of a stored password. There's no long-lived secret to leak.
  **Seen in:** the "Trusted publishers" setting on a PyPI project.

- **Release branch** — a branch such as `release/2.3` cut to stabilise a version while `main` keeps moving; fixes are cherry-picked onto it. Useful for teams supporting several versions; unnecessary for a solo project that releases from `main`.
  **Seen in:** projects that maintain multiple supported versions.

- **Release automation** — letting a workflow create the version bump, changelog, tag and release from commit messages (conventional commits) or on a tag push. It cuts manual mistakes. Do a release by hand first so you understand what the tool is doing. release-please keeps a release PR open (`feat` → minor, `fix` → patch, `feat!` → major) and creates the tag and GitHub Release when you merge it, so you still choose *when* to release; semantic-release releases on every qualifying merge. Such a workflow needs `contents: write` and `pull-requests: write`, and tags made with the default `GITHUB_TOKEN` don't trigger other workflows.
  **Seen in:** tools such as release-please and semantic-release.

- **Trunk-based development vs release branches** — two ways to release. *Trunk-based*: everything merges into `main`, and a release is a tag on `main`; it fits when only one version is ever live, like a web service. *Release branches* (`release/1.4`): cut a branch at release time and put only fixes on it; it fits when several versions are live at once, like Python 3.12 and 3.13 both getting bug fixes. Like a restaurant with one menu versus a publisher still reprinting corrected copies of last year's edition.
  **Seen in:** `deploy.yml` refusing tags whose commit isn't on `main` (shortlink-api).

- **Release asset** — a file attached to a GitHub Release. Each must be under 2 GiB, and there is no limit on a release's total size. It stays until someone deletes it, so it can hold files a temporary runner would lose.
  **Seen in:** wiki-spikes, which considered releases and chose object storage.
  **Read more:** [GitHub: About releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)

- **Data in releases** — releases are made for software versions, but the files attached to them can be anything, including datasets. It is a practical choice for small projects; larger ones usually use object storage such as Amazon S3.
  **Seen in:** wiki-spikes, which considered releases and chose object storage.
