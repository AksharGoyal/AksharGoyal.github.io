# Dependencies and compliance

Managing third-party code safely: lockfiles and pinned tools, choosing dependencies, automated updates and vulnerability alerts, and the audits companies use to prove their controls.

- **Constraint vs lockfile** — a constraint in `pyproject.toml` (`fastapi>=0.165.0`) says which versions you accept. A lockfile (`uv.lock`) records the exact versions installed, including indirect ones. Commit both, and install from the lockfile in CI. A universal lockfile adds `resolution-markers` where dependencies differ by Python version.
  **Seen in:** `pyproject.toml` and `uv.lock` in shortlink-api; `uv sync --locked`.

- **Keeping `uv.lock` in sync** — the lockfile must match `pyproject.toml`, or installs fail or drift. Three flags, three jobs: `uv lock --check` only checks and exits with an error if the lockfile is stale (it writes nothing); `uv sync --locked` installs, but refuses if the lockfile would change (what CI uses); `uv sync --frozen` installs exactly what the lockfile says without checking it against `pyproject.toml` at all (fast, but it hides staleness). Run `uv lock` after editing dependencies, and commit `pyproject.toml` and `uv.lock` together.
  **Seen in:** `uv sync --locked` in both workflows, and a `uv lock --check` pre-commit hook.

- **Pinning the tool version (`required-version`)** — `[tool.uv] required-version = "==0.13.13"` in `pyproject.toml` makes any other uv version refuse to run in the project, with a clear error, instead of quietly writing a different lockfile. `setup-uv` in CI reads the same line when its `version` input is left out, so the version lives in one place. Pin tools exactly (`==`): `>=` lets each machine pick the newest release, which brings back the drift. Bump on purpose.
  **Seen in:** shortlink-api's `pyproject.toml`; the `setup-uv` step in its `lint.yml` and `test.yml`, with no `version`.

- **Exact pins meet machines you don't control** — an exact tool pin (`required-version = "==0.13.13"`) works only where you choose the tool's version: your laptop and CI. A hosting platform's builder brings its own version and fails with `Required uv version ==0.13.13 does not match the running version 0.13.10`. Use a narrow range instead (`>=0.13.10,<0.14`): every machine stays on the same minor version, and the platform is accepted. The lockfile still pins every package exactly, so builds stay reproducible.
  **Seen in:** the first FastAPI Cloud build failing on the uv pin, fixed by relaxing it to a range.

- **Lockfile revision** — `revision = N` at the top of `uv.lock` is the *format* version of the file, not a count of edits. A newer uv can read older revisions and leaves a lockfile that is already up to date alone; it writes its own revision only when it has to rewrite the file. An *older* uv rewriting the file downgrades the revision, so the lockfile flips back and forth between machines. The same tool version everywhere stops that.
  **Seen in:** `revision = 5` from Dependabot vs `revision = 3` from uv 0.9.22.

- **Extra (optional dependency)** — a named bundle of optional dependencies, installed with `package[extra]`. `fastapi[standard]` adds the server, CLI and common helpers that plain `fastapi` leaves out. Convenient, but it installs more code you must keep patched.
  **Seen in:** `uv tree --depth 1` before and after adding `fastapi[standard]`.

- **Dependency group (PEP 735)** — a named set of dependencies kept out of the published package, declared in `[dependency-groups]`. It keeps tools such as `pytest` and `ruff` out of what users install.
  **Seen in:** the `dev` group in `pyproject.toml`.

- **Check a dependency's health before adopting it** — look at the latest release date, open issues and how many people use it before you depend on it. A tool with no release in two years may break on the next Python version or never fix a security bug, and replacing it later costs far more than choosing well now.
  **Seen in:** choosing Alembic (released Oct 2026) over yoyo-migrations (last released Aug 2024).

- **Dependabot** — GitHub's bot that raises alerts, and optionally opens pull requests, for vulnerable or outdated dependencies.
  **Seen in:** a repository's Security tab → Dependabot alerts.

- **CVE (Common Vulnerabilities and Exposures)** — a public identifier, such as `CVE-2021-44228`, for a specific known vulnerability. Scanners match your dependencies against CVE databases.
  **Seen in:** the nvd.nist.gov search page, and the advisory links in a Dependabot alert.

- **Version updates vs security updates** — version updates keep dependencies current on a schedule. Security updates open a PR as soon as a dependency has a known vulnerability, regardless of schedule or cooldown. Dependabot alerts are the notification; security updates are the fix PR.
  **Seen in:** Settings → Advanced Security.

- **Dependabot version updates (`dependabot.yml`)** — configuration for routine update PRs. `version: 2` is the file-format version. Each entry names a `package-ecosystem` (`github-actions`, `uv`, `npm`), a `directory`, and a `schedule`; weekly trades freshness for fewer PRs. For `github-actions`, `directory: "/"` means the workflows folder. `commit-message: prefix` keeps PR titles in conventional-commit style (`chore(deps): …`).
  **Seen in:** `.github/dependabot.yml`.

- **Dependabot cooldown** — `cooldown: default-days: N` ignores releases younger than N days. Compromised or broken releases are usually pulled within days, so waiting avoids them. GitHub applies a 3-day default; security updates skip the cooldown.
  **Seen in:** the `cooldown` block in `dependabot.yml` (7 days in shortlink-api).

- **Grouped updates** — `groups` bundles several dependency bumps into one PR. Grouping minor and patch updates while leaving majors separate cuts PR noise without hiding a breaking change among safe ones: a major gets its own PR and its own CI result.
  **Seen in:** `groups:` with `update-types: ["minor", "patch"]`.

- **`0.x` versions and update types** — under SemVer, `0.x` means any release may break. Update tools still classify by position, so `0.16 → 0.17` counts as a minor update and can land in a "minor and patch" group even though it may change behaviour.
  **Seen in:** grouped updates that include a `0.x` linter such as ruff.

- **Container image scanning** — checking a built container image's operating-system packages and libraries for known CVEs before it ships. Trivy is a common open-source scanner. Teams often block releases on fixable critical findings and set deadlines for lower severities.
  **Seen in:** a CI job that runs `trivy image`, and the scan summary in GitHub Actions logs.

- **SOC 2** — an auditing framework in which an independent auditor reports on a service company's controls for security and related criteria such as availability and confidentiality. It is an auditor's report, not a certificate. Typical controls include access control, change management, vulnerability management and security training.
  **Seen in:** the "Security" or "Trust" page on a SaaS vendor's website.

- **Extras (`package[name]`)** — optional groups of dependencies a package offers, so you install only what you need. Quote the name in zsh, which treats `[ ]` as a search pattern.
  **Seen in:** `uv add "fastapi[standard]"` and `uv add --dev "testcontainers[rabbitmq]"`.
