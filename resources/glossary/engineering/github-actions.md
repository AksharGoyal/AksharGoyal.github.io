# GitHub Actions

Running automated checks and deploys on GitHub: what CI is, how a workflow is built, and the repository rules that enforce its results.

- **Continuous integration (CI)** — a robot that checks every change the same way, every time, on a clean machine. It catches "works on my laptop" problems before they reach the main branch. Think of it as a bouncer at the door: no green check, no entry.
  **Seen in:** the checks list on any pull request; shortlink-api's `lint.yml` and `test.yml`.

- **Quality gate** — a check that must pass before work moves on. Formatting, linting and tests are gates. A gate only works if it can block: a check nobody is required to pass is a suggestion.
  **Seen in:** a branch ruleset requiring checks before merge (see *Required status check*).

- **Workflow** — a YAML file in `.github/workflows/` that GitHub runs automatically. One file, one automation (checks, deploy, release).
  **Seen in:** `.github/workflows/quality-checks.yml` and `deploy-pages.yml`.

- **Event / trigger (`on:`)** — what starts a workflow: `push`, `pull_request`, `schedule`, or `workflow_dispatch` (a manual "Run workflow" button). Filters like `branches:` and `paths:` narrow it.
  **Seen in:** the `on:` block at the top of each workflow.

- **Job** — a group of steps that runs on one fresh machine. Jobs run in parallel unless one declares `needs:`. Trade-off: splitting jobs speeds things up and isolates permissions, but each job starts clean (no shared files, so artifacts pass data between them).
  **Seen in:** `lint` and `accessibility` run in parallel; `deploy` waits for `build`.

- **Step** — one task inside a job, run in order. Either `uses:` (run a packaged action) or `run:` (run shell commands). A failing step stops the job.
  **Seen in:** every `- uses:` or `- run:` line.

- **Runner (`runs-on:`)** — the machine a job runs on. `ubuntu-latest` is a GitHub-hosted Linux VM, created for the job and thrown away after. It has no memory of earlier runs.
  **Seen in:** `runs-on: ubuntu-latest`.

- **Action (`uses:`)** — a reusable step written by someone else, referenced as `owner/repo@version`. Convenient, but it is third-party code running in your pipeline, so pin it.
  **Seen in:** `actions/checkout`, `actions/setup-node`, `actions/deploy-pages`.

- **`checkout`** — an action that copies your repo onto the runner. Without it the runner has an empty folder. `persist-credentials: false` stops it leaving the token in `.git/config` for later steps to read.
  **Seen in:** the first step of each job.

- **Pinning to a commit SHA** — `uses: owner/repo@<40-char sha> # v7.0.1` instead of `@v7`. A tag can be moved to different code (a supply-chain attack); a SHA can't. Keep the version in a comment for humans. Dependabot can bump the SHA for you.
  **Seen in:** every `uses:` line in the workflows.

- **Pinning the tool, not just the action** — an action such as `setup-uv` installs another tool (uv), whose version is a separate input. Unpinned, it installs the newest release, so a run can change behaviour on a day nothing in the repo changed. Pin it, or read it from project config so one file holds it.
  **Seen in:** shortlink-api's workflows leaving `version` out of `setup-uv`, so it reads `required-version` from `pyproject.toml`.

- **Expressions and contexts (`${{ ... }}`)** — values GitHub fills in at run time from contexts such as `github.ref` (the branch) or `steps.<id>.outputs.<name>` (a step's result). Never put untrusted text (a PR title, say) into a `run:` script this way, because it is a script-injection risk.
  **Seen in:** `${{ steps.deployment.outputs.page_url }}`.

- **`GITHUB_TOKEN` and `permissions:`** — each run gets a short-lived token. `permissions:` sets what it may do. Default to `contents: read` for the whole workflow and raise it per job only where needed (least privilege), so a compromised step can do little damage.
  **Seen in:** the workflow-level `permissions:` plus the extra scopes on the `deploy` job.

- **OIDC (`id-token: write`)** — lets a job prove to an outside service who it is with a signed, short-lived token, so no long-lived secret is stored. GitHub Pages uses it to verify the deploy came from your repo.
  **Seen in:** the `deploy` job's permissions.

- **`needs:`** — makes a job wait for another and run only if it succeeded. It builds the dependency order (a DAG) between jobs.
  **Seen in:** `needs: build` on the `deploy` job.

- **Artifact** — files saved from one job so another job (or you) can use them. Jobs don't share a disk, so this is how `build` hands the site to `deploy`.
  **Seen in:** `upload-pages-artifact` in `build`, consumed by `deploy-pages`.

- **Generated file as a build artifact** — a file made by a script from other files in the repo (an OG image, a compiled bundle) should be built in CI, not committed by hand. A committed copy goes stale the moment someone changes the source and forgets to re-run the script. The trade-off is a slower pipeline, a new way for the deploy to fail, and a file you can't see in the repo or a PR diff. Committing it by hand is the opposite trade: visible and reviewable, but it relies on remembering to regenerate it.
  **Seen in:** `assets/og-image.jpg`, committed and regenerated by hand with `npm run og`.

- **Environment** — a named deploy target (`github-pages`) that can carry its own rules, approvals and secrets. Its `url:` shows as a link on the run.
  **Seen in:** `environment:` on the `deploy` job.

- **`concurrency` and `cancel-in-progress`** — runs sharing a `concurrency.group` name queue up. `${{ github.workflow }}-${{ github.ref }}` puts runs of the same workflow on the same branch in one group. `cancel-in-progress: true` cancels the older run when you push again, which suits checks: CI minutes aren't spent testing a commit nobody cares about anymore. `false` suits deploys: don't kill one halfway.
  **Seen in:** `quality-checks-${{ github.ref }}` versus the `pages` group; the `concurrency` block in each shortlink-api workflow.

- **`timeout-minutes`** — the longest a job may run before GitHub kills it. The default is 6 hours, so a hung test or a database that never becomes healthy would burn minutes and block the PR all that time. Set it a few times above the normal run time.
  **Seen in:** `timeout-minutes: 5` for lint and `10` for tests in shortlink-api.

- **Path filters (`paths:`)** — under `push` or `pull_request`, limits a workflow to changes that touch the listed files or globs (`css/**`). A change that matches nothing starts no run, which saves runner minutes. List the workflow file itself so editing it still triggers it.
  **Seen in:** the Pages deploy runs only when `index.html`, `css/`, `assets/` or its own file change, so docs and tooling edits don't redeploy the site.

- **Split workflows by need** — give each workflow one job of work and name the file for it (`lint.yml`, `test.yml`, later `deploy.yml`) instead of one `ci.yml` doing everything. Lint needs no database, so it starts and fails fast; tests get their Postgres service; deployment gets its own trigger and secrets. Separate workflows run in parallel, and a red check says what broke.
  **Seen in:** shortlink-api's `.github/workflows/lint.yml` and `test.yml`.

- **Required status check** — a check a branch ruleset says must pass before a PR can merge. Without it, a red CI run doesn't stop a merge.
  **Seen in:** the ruleset on `main` ("Quality checks / lint" and "accessibility").

- **Job names and required checks** — a status check is shown as `<workflow> / <job>`, but a ruleset requires it by the job name alone. Renaming the workflow is safe; renaming the job later means the required check never reports and every PR waits. Choose a name that describes everything the job does before making it required.
  **Seen in:** `Lint / lint` and `Test / test` in shortlink-api, required as `lint` and `test`.

- **Skipped required checks** — if a workflow is path-filtered and a PR changes none of its paths, no check is reported. A required check that never reports stays "pending" and blocks the merge. Filter workflows that are not required, or keep the required one unfiltered.
  **Seen in:** "Quality checks" runs on every PR because it is a required check; only the deploy workflow is path-filtered.

- **Ruleset bypass list** — the actors allowed to ignore a branch ruleset. An empty list means even admins must go through a PR and green checks; safer, but a broken CI pipeline then needs the ruleset disabled to fix. Adding yourself keeps an escape hatch, at the cost of the rule depending on discipline.
  **Seen in:** Settings → Rules → Rulesets → Bypass list.

- **Require branches to be up to date** — a required-check option that refuses to merge a PR whose branch is behind the target. It prevents two PRs that each pass alone from breaking `main` once both land. The cost is an extra update and CI run whenever the target moves.
  **Seen in:** the "Require status checks to pass" rule in a ruleset.

- **Auto-delete head branches** — a repository setting that deletes a PR's source branch on GitHub after it merges. Local branches stay; `git fetch --prune` (or `git pull --prune`) removes the stale remote-tracking references, and `git branch -D` removes a local branch (`-D` because a squash merge makes a new commit, so git can't tell the branch was merged).
  **Seen in:** Settings → General → Pull Requests.

- **Status badge parameters** — a workflow badge (`.../actions/workflows/<file>.yml/badge.svg`) reflects the latest run; `?branch=main&event=push` restricts it to post-merge runs on the default branch, so failing pull requests do not turn it red.
  **Seen in:** CI badges at the top of READMEs.

- **Why a fixing hook still fails the commit** — when a pre-commit hook changes a file (ruff reformatting it), pre-commit stops the commit on purpose: the fixed version is not what you staged, so you look at it, `git add` it and commit again. Auto-staging the fix is possible with a custom hook but risky, because it can also stage unrelated unstaged edits in the same file. Format on save in the editor avoids the failed commit in the first place.
  **Seen in:** `ruff format` reporting "files were modified by this hook".

- **Default variables (`GITHUB_REF_NAME`, `GITHUB_SHA`)** — GitHub sets these on the machine before each step runs, so a script can ask what it is running for: `GITHUB_REF_NAME` is the branch or tag name, `GITHUB_SHA` the commit. You won't find them defined in the repository. Like a delivery slip already filled in when the parcel reaches you.
  **Seen in:** `deploy.yml`, where `${GITHUB_REF_NAME#v}` turns the tag `v0.10.0` into the version `0.10.0` (shortlink-api).

- **`pipefail`** — in `a | b`, the shell normally reports only whether `b` worked, so a failed dump piped into a working encryption step would look like a successful backup. With `pipefail` the whole line fails if any part does. Like a relay team that's disqualified when any runner drops the baton, not just the last one.
  **Seen in:** `shell: bash` in `backup.yml`; GitHub turns `pipefail` on only when the shell is named explicitly (shortlink-api).

- **Dependency cache** — CI keeps the downloaded packages between runs, so it doesn't fetch them from the internet every time. Only runs on `main` save it; pull requests reuse main's copy without uploading their own, which once took 104 seconds for a 7-second lint. Like a shared pantry that only the head chef restocks.
  **Seen in:** `save-cache: ${{ github.ref == 'refs/heads/main' }}` in `lint.yml` and `test.yml` (shortlink-api).

- **Re-runnable jobs** — a job should give the same result when run twice, so a retry or a rollback doesn't fail just because the first run already did its work. The release job checks whether the release exists before creating it. The same idea as idempotency in the API.
  **Seen in:** the release job in `deploy.yml` (shortlink-api).

- **When one CI job is enough** — every job starts on a new machine and repeats the setup, so splitting pays off when jobs are slow, need different permissions, or should report separately. If lint takes under a second and only the tests are slow, one job is simpler and just as fast.
  **Seen in:** crash-safe-payments's `checks.yml`, where linting and type checks run just before the tests.
  **Read more:** [GitHub: Using jobs in a workflow](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-jobs)

- **Workflow input** — a value typed in when starting a workflow by hand. Pass it to the shell through an environment variable, so its text can't be run as a command.
  **Seen in:** the `day` input in wiki-spikes's `time-download.yml`.
  **Read more:** [GitHub: secure use](https://docs.github.com/en/actions/reference/security/secure-use)

- **actionlint** — a tool that checks workflow files for mistakes before you push them.
  **Read more:** [actionlint](https://github.com/rhysd/actionlint)

- **`gh api`** — sends a request to GitHub's API from the terminal, already signed in. It covers settings that have no `gh` command of their own, such as creating a ruleset.
  **Seen in:** the command that protects `main` in wiki-spikes.
  **Read more:** [GitHub CLI: gh api](https://cli.github.com/manual/gh_api)

- **`gh pr` and the current branch** — without a number, commands such as `gh pr view`, `gh pr checks` and `gh pr merge` use the pull request that belongs to the branch you are on. Add a number to choose another one.
  **Seen in:** `gh pr merge 2 --merge --delete-branch`.
  **Read more:** [GitHub CLI: gh pr merge](https://cli.github.com/manual/gh_pr_merge)

- **Cron schedule** — five fields that say when a job runs: minute, hour, day of the month, month and day of the week. `*` means every. GitHub reads the time as UTC and may start a little late when it is busy.
  **Seen in:** the daily workflow in wiki-spikes.
  **Read more:** [crontab.guru](https://crontab.guru/)

- **Reusable workflow (`workflow_call`)** — a workflow that another one can run as a job, like calling a function. The steps are written once. The caller decides which secrets to pass (`secrets: inherit` passes all of them) and the most permissions it may use.
  **Seen in:** `publish.yml` in wiki-spikes, run by the daily workflow and also by itself when the page changes.
  **Read more:** [GitHub: reuse workflows](https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows)

- **Path filter** — the `paths` list under a workflow's `push`. The workflow starts only if the push changed a file that matches.
  **Seen in:** `publish.yml` in wiki-spikes, so a change to the docs does not publish the page again.
  **Read more:** [GitHub: paths](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onpushpull_requestpull_request_targetpathspaths-ignore)
