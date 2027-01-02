# Engineering practices

Principles and habits for writing code that stays simple, catching problems early, keeping changes reviewable, and designing for safe change.

- **YAGNI ("you aren't gonna need it")** — don't build or define something until a real need appears. Unused tokens, options and abstractions are dead weight to maintain.
  **Seen in:** search a stylesheet for a declared variable that nothing uses.

- **DRY (don't repeat yourself)** — each piece of knowledge lives in one place. Repeating a value or a block invites the copies to drift apart. Apply it once the second copy appears, not before.
  **Seen in:** a site header copied into every HTML page. Templates and layouts exist to remove that duplication.

- **Single source of truth** — each fact (a tool version, a dependency set) lives in one place that everything else reads. Two copies drift apart. Installing CI dependencies from the same lockfile used locally keeps CI and laptops in agreement.
  **Seen in:** `uv sync --locked` in CI; a local pre-commit hook running `uv run ruff`.

- **Magic number** — a bare number in code whose meaning or source isn't clear, such as `if attempt > 3`. Work it out from the data it depends on, or give it a name, so the two can't drift apart.
  **Seen in:** `if attempt > len(RETRY_DELAYS)`, which stays right when a delay is added.

- **Duplicated facts in config** — the same value written in two config files, such as a minimum Python version in both a version file CI reads and the package metadata. Bump one without the other and CI may fail loudly, which is safe but still two places to edit. Either change both in the same PR, or derive one from the other in a workflow step.
  **Seen in:** shortlink-api's `.python-version` (`3.13`) repeating the floor from `requires-python` in `pyproject.toml`; `uv sync --locked` refuses an unsupported Python.

- **Separation of concerns** — each file, module or function has one reason to change. In CSS, tokens (design decisions) live apart from rules (how the page uses them).
  **Seen in:** a `tokens.css` file next to a `site.css` file.

- **Single responsibility principle (SRP)** — a function or module should do one job and have one reason to change. A function that starts a server, launches a browser, checks the page and prints results has four reasons to change.
  **Seen in:** `a11y.mjs` can split "audit one page" into its own function.

- **Log levels** — a label for how serious a log line is. `INFO` is normal activity, `WARNING` is a problem the program handled, `ERROR` means something was lost or broken and a person should look. Alerts are often set on `ERROR`, so logging real losses at `INFO` hides them.
  **Seen in:** `logger.info(...)`, `logger.warning(...)` and `logger.error(...)` from Python's `logging` module.

- **Cognitive complexity / arrow code** — the more nested loops and `if`s a block has, the more it pushes right and the harder it is to hold in your head. Cure it with early returns (guard clauses) and by extracting a named function for the inner block.
  **Seen in:** the viewport × scheme loop nested inside the browser loop in `a11y.mjs`.

- **Dead code** — code that is commented out or can never run. Version control already stores old versions, so delete it instead of keeping it as a comment.
  **Seen in:** `git log -p` shows a deleted file's full history.

- **Resource leak** — acquiring something (a browser process, a server, a file handle) and never releasing it. Pair every acquire with a release that always runs, such as `finally`.
  **Seen in:** `browser.close()` in the `finally` of `a11y.mjs`.

- **Resource ownership** — the code that opens a shared resource (a connection, a client, a file) is the code that closes it. Code that only borrows it must not, or other users are left with a closed one.
  **Seen in:** an HTTP client opened once at startup and passed to every function that needs it.

- **Fail loudly on bad input** — reject input that makes no sense instead of silently substituting a default. Quiet correction hides bugs in the caller; a clear error surfaces them where they start.
  **Seen in:** a `422` for `limit=0` on a list endpoint.

- **A silent fallback is a hidden failure** — code that quietly switches to a weaker mode when something is missing ("no `DATABASE_URL`, so keep links in memory") keeps working while doing the wrong thing. Locally that is a convenience; in production it means data lost on every restart and no error to warn you. Let required settings fail at startup in production, and keep fallbacks for development only.
  **Seen in:** the app using in-memory storage whenever `DATABASE_URL` is unset, which is why the deploy sets that secret before the first deploy.

- **Opt in to the risky mode, not out of it** — make the safe behaviour the default and require an explicit setting for the shortcut. "Use memory unless `APP_ENV=production`" fails silently when someone forgets the flag; "require a database unless `STORAGE=memory`" fails loudly at startup instead. The same idea as fail closed, and as tests that set their own fake key: whatever is fake or unsafe is switched on on purpose, where you can see it.
  **Seen in:** the app refusing to start without `DATABASE_URL` unless `STORAGE=memory` is set for local development and tests.

- **Bounded retries** — retry a rare transient failure a fixed number of times, then fail with a clear error. Unbounded retries turn a persistent fault into a hang or a resource drain. For network calls, add backoff and jitter between attempts.
  **Seen in:** regenerating a random identifier when it collides with an existing one.

- **Prefer the reversible option** — when designs are close, pick the one that is cheaper to undo later. One-way changes (shared identifiers, published formats, deleted data) deserve more deliberation than two-way ones.
  **Seen in:** choosing per-request identifiers over deduplicated shared ones before user accounts exist.

- **Look at the data before guessing** — inspect the actual value (print it, log it, use a debugger) before changing code. One look at the data usually names the cause; guessing costs a cycle per theory.
  **Seen in:** `print(response.json())` with `pytest -s`.

- **Don't fetch what you already have** — after storing a value, return the value you stored instead of reading it back. On a database the read-back is an extra query, and its type (`str | None`) is looser than what you know (`str`).
  **Seen in:** shortlink-api's `create_link` returning `url` instead of `repo.get(code)`.

- **Shift left** — catch problems earlier in the pipeline (editor, then commit, then CI, then production) because they are cheaper to fix there.
  **Seen in:** a formatter on save, a linter on commit and tests on every pull request.

- **Function design recipe** — write a function's examples, signature and description before its body, then test it. In Python, type hints are the signature, and the docstring holds the description, any preconditions and `>>>` examples.
  **Seen in:** a docstring that starts "Return True if and only if ...".

- **Precondition** — something that must already be true when a function is called. The caller is responsible for it; the function doesn't check.
  **Seen in:** a `Preconditions:` list in a docstring.

- **Doctest** — an example in a docstring, written as it would look in the Python shell, that a tool can run to check the answer still matches. Best for small functions with no outside dependencies. An example that can't run can go out of date unnoticed.
  **Seen in:** `>>> is_even(4)` followed by `True`; `pytest --doctest-modules`.

- **Module docstring** — a string on the first line of a Python file that says what the file is for. Unlike a `#` comment, Python keeps it: `help(module)` shows it, and it is stored in `module.__doc__`. A *module* is simply one `.py` file.
  **Seen in:** Ruff's `D100` rule, which requires one in every public module.

- **Docstring rules in a linter** — a linter can require docstrings, but it can only check that one exists, not that it is useful. Leave out what the signature already says.
  **Seen in:** `extend-select = ["D103"]` under `[tool.ruff.lint]`.

- **Git hooks** — scripts git runs at fixed points, such as `pre-commit` and `commit-msg`. They live in `.git/hooks`, which is not cloned, so tools such as husky install them for each clone. Anyone can skip them with `--no-verify`, so they give fast feedback and CI is the real gate.
  **Seen in:** `ls .git/hooks` in any repo shows the `.sample` files.

- **Local pre-commit hook (`repo: local`)** — a hook defined in the project's own config that runs a command already installed (`language: system`), instead of downloading a pinned copy of the tool. The tool version then comes from the lockfile, so the hook cannot disagree with CI; the cost is that every contributor needs the project's tooling installed.
  **Seen in:** `.pre-commit-config.yaml`.

- **Gate vs fixer** — a gate only reports (`ruff format --check`, exit code `1` on a problem); a fixer changes files (`ruff format`). CI is a gate: fixes made on a throwaway runner vanish, and a green check would hide that the branch is still wrong. Fix locally, where the change can be seen and committed.
  **Seen in:** `--check` in CI versus the plain command before committing.

- **Automation needs a gate it can't skip** — a bot that changes code (dependency updates, formatters) is only safe behind a required check. Put the gate in place before turning the bot on.
  **Seen in:** a branch ruleset requiring CI, set up before Dependabot.

- **`pass_filenames` (pre-commit)** — by default, pre-commit adds the changed files to the end of each command. Turn it off for tools that need the whole project, such as a type checker, because a change in one file can cause an error in another.
  **Seen in:** `pass_filenames: false` on a type-checking hook.

- **One concern per pull request** — keep unrelated changes (a CI workflow, a pre-commit setup, a feature) in separate PRs. Each is easier to review, its title and changelog line say one thing, and it can be reverted without undoing the others.
  **Seen in:** separate `ci/`, `chore/` and `feat/` branches.

- **Isolate the risky change** — ship the change most likely to break things on its own, so a failure points directly at it. Separate PRs for major dependency upgrades and for unrelated concerns follow from this.
  **Seen in:** Dependabot groups that bundle minor and patch updates but leave majors separate.

- **Conventional commits** — a commit message format, `type(scope): description`, with types such as `feat`, `fix`, `docs` and `chore`. It makes history scannable and can drive automatic changelogs.
  **Seen in:** `git log --oneline` on most open-source projects.

- **Review the staging area before committing** — a commit includes everything staged, including files staged earlier or by an editor. `git status` and `git diff --staged --stat` list exactly what will go in, and `git restore --staged <file>` removes a file from the commit without losing the change.
  **Seen in:** a commit whose message says "docs" but whose diff touches source files.

- **Check the diff, not the title** — a PR title and commit message only claim what changed; the file list shows what did. Before merging, look at the PR's *Files changed* tab or run `git show --stat`, and match every claim in the title to a file. A title that promises a fix whose file was never staged ships nothing and misleads whoever reads the history.
  **Seen in:** a merged PR titled "check pooled connections" that never included `main.py`, found afterwards and fixed in its own PR.

- **Reusing a branch after a squash merge** — squashing creates a new commit on the target branch, so the original commits left on the source branch look like separate edits to the same lines, and the next PR conflicts. Start new work from the updated target branch; to recover, `git rebase --onto origin/main <last-merged-commit>` replays only the newer commits, followed by `git push --force-with-lease`.
  **Seen in:** a second PR from an already squash-merged branch showing "This branch has conflicts".

- **`git stash`** — puts uncommitted changes aside so you can switch branches, and `git stash pop` brings them back. Git refuses to switch when that would overwrite an uncommitted change, so nothing is lost by accident.
  **Seen in:** the error "Your local changes to the following files would be overwritten by checkout".

- **`--force-with-lease`** — a force push that refuses to overwrite the remote branch if it changed since you last fetched. It rewrites your own branch after a rebase without silently discarding someone else's commits.
  **Seen in:** `git push --force-with-lease` after rebasing a feature branch.

- **Multi-line strings in the shell** — `$'line one\nline two'` (ANSI-C quoting) turns escape sequences such as `\n` into real characters; plain single quotes keep them as text. A heredoc (`cmd <<'EOF'` … `EOF`) passes the lines exactly as typed, and quoting the delimiter stops `$` and backticks from being expanded. `--body-file -` style flags read that text from standard input.
  **Seen in:** `gh pr create --body-file - <<'EOF'`.

- **README for the reader** — a README answers, in order: what this is, whether it works yet, how to run it, how to use it, and how to contribute. Every command should be copy-pasteable and verified; claims should match what is built, with planned work labelled as planned. Show a real example request and response, and mention the setup step people forget.
  **Seen in:** the top-level `README.md` of a well-kept repository.

- **README badges** — small status images (usually from shields.io or the CI provider) at the top of a README. They are drawn live each time someone views the page. Pick ones that answer real questions: build status, supported runtime versions, license, latest release. A badge that is stale, broken or purely vanity (star counts), or a release badge before the first release, costs credibility rather than adding it. Keep it to a few: a *badge wall* on a young project signals more maturity than exists.
  **Seen in:** the header of most open-source repositories.

- **Project status badge** — a badge (for example from repostatus.org) stating a repository's lifecycle stage: concept, WIP, active, inactive, unsupported. It sets visitor expectations honestly, which matters more on young or learning projects than build or coverage badges.
  **Seen in:** `[![Project Status: WIP](https://www.repostatus.org/badges/latest/wip.svg)](https://www.repostatus.org/#wip)`.

- **Interface** — a list of operations something promises to support (names, inputs, outputs), with no code inside. Callers depend on the list, not on how it is done, so any class that offers the same operations can be swapped in. Like a table schema: queries depend on the columns, not on whether the table lives in Postgres or Parquet.
  **Seen in:** `LinkRepository` in shortlink-api, which says what link storage can do without saying how.

- **Dependency inversion** — high-level code (the routes, the business rules) should depend on an interface, and the low-level detail (a dict, Postgres) should implement it. Swapping the detail then needs no change to the high-level code. It is the "D" in SOLID.
  **Seen in:** shortlink-api's routes taking a `LinkRepository`, so the same routes run on in-memory storage or Postgres.

- **Check-then-act race** — "check whether X exists, then act on it" in two steps leaves a gap where another request can change X in between. One operation that does both and reports the result (`delete` returning `bool`, or an insert the database rejects on a duplicate key) closes the gap.
  **Seen in:** shortlink-api's `delete_link` making one `repo.delete(code)` call instead of a check and then a delete; `create_link` calling `repo.add(code, url)` and using its `bool`, instead of `repo.get(code)` and then `repo.add`.

- **EAFP: just try, then handle the failure** — "easier to ask forgiveness than permission". Instead of checking first ("is this code free?") and then acting, attempt the action and handle the "no" it reports. The check can go stale before the action runs; the answer the action itself gives cannot. The opposite style is LBYL, "look before you leap".
  **Seen in:** `if code not in RESERVED_CODES and repo.add(code, url):` in shortlink-api's `create_link`.

- **Make illegal states unrepresentable** — design types and schemas so invalid data cannot be stored at all, instead of relying on every piece of code to remember the rules. In a database that means constraints: `NOT NULL`, `PRIMARY KEY`, `UNIQUE`, `CHECK (code ~ '^[A-Za-z0-9]{6}$')`. A bug or a manual `INSERT` that breaks a rule fails loudly instead of leaving bad rows behind.
  **Seen in:** the constraints on shortlink-api's `links` table.

- **Defense in depth** — enforce an important rule in more than one layer, so one layer's bug doesn't let bad data through. An API can validate a URL with Pydantic, and a database `CHECK` rejects it again. The cost is that the rule now lives in two places, so keep the two in step, ideally with a test.
  **Seen in:** shortlink-api checking URL and code rules in both `main.py` and the table definition. Its URL length limit once drifted apart: Pydantic's `HttpUrl` allows 2083 characters by default and the `CHECK` allows 2048, so URLs in between returned `500`. `UrlConstraints(max_length=MAX_URL_LENGTH)` brings them back in step.

- **Monolith vs microservices** — a *monolith* is one program deployed as one unit; *microservices* split the work into separate programs that talk over the network, each deployed on its own. A monolith is the right start: one deploy, one log, function calls instead of network calls. Splitting pays off when separate teams need to ship separately or parts need very different scaling, and it costs network failures, versioned APIs between services and harder debugging. Like a restaurant kitchen: one kitchen with stations works fine until there are so many cooks that a second building makes sense.
  **Seen in:** shortlink-api, a single FastAPI app on FastAPI Cloud.

- **Modular monolith** — still one deployable program, but split *inside* into modules that each own one job and talk through small interfaces. "Monolithic" is a problem when everything lives in one tangled file, not when everything ships together. Split a module out when a file mixes jobs that change for different reasons, or when you scroll to find things.
  **Seen in:** `main.py` (routes and startup) beside `repository.py` (storage), `ratelimit.py` (rate limiting), `auth.py` (admin key) and `codes.py` (short codes) (shortlink-api).

- **Nested calls vs explaining variables** — `repo.hit(client_key(request), window_start(now))` is a *nested call* (function composition): inner calls run first and their results are passed straight in. Giving each result a name on its own line (`key = client_key(request)`) is called an *explaining variable*; the refactorings that switch between the two are *inline variable* and *extract variable*. Nesting reads well when each inner call is short and its name already says what it returns; named lines read better when the expression is long, a value is used twice, or you want to inspect it in a debugger or a traceback. Like a recipe: "add the chopped onions" vs "chop the onions. Add them." Both are fine; pick what reads more clearly.
  **Seen in:** the `rate_limit` dependency in `main.py` (shortlink-api).

- **Formatters check code inside docs too** — ruff also formats Python code blocks inside Markdown files, so a docs-only change can fail the format check. A pre-commit hook limited to `types: [python]` never looks at `.md` files and lets it through; CI's `ruff format --check` runs on everything and catches it. Give the hook the same reach as CI (`types_or: [python, markdown]`) so the failure shows up on your machine first.
  **Seen in:** glossary code examples with hand-aligned comments failing `Lint / lint` on a Markdown-only PR (shortlink-api).

- **Fork** — your own copy of someone else's repo. You push a branch there, then open a pull request asking the original project to take it, so you never need write access to theirs.
  **Seen in:** `gh repo fork owner/repo --clone`.

- **Checks waiting for approval** — on many open source projects, a maintainer must allow CI to run on a new contributor's pull request, because CI runs the contributor's code. Waiting is normal.
  **Seen in:** the `action_required` status in GitHub Actions.

- **reStructuredText (`.rst`) and Sphinx** — `.rst` is a text format like Markdown, common in Python projects. Sphinx turns those files into a documentation site, and can pull in docstrings and run their examples.
  **Seen in:** `sphinx-build -b doctest docs docs/_build`.

- **Which email a commit shows** — every commit carries an email that anyone can read in a public repo. Git takes it from your config, which can differ by folder. Merging on the GitHub website uses your account's email setting instead.
  **Seen in:** `[includeIf "gitdir:~/personal/"]` in `~/.gitconfig`, and "Keep my email addresses private" on GitHub.

- **In-memory state** — data kept in a program's variables instead of a database. It is simple and fast, but it disappears on a restart, and two copies of the program don't share it. Fine for short-lived data that nobody would miss.
  **Seen in:** the progress of a demo run that only matters while someone is watching.

- **Name a repeated value** — when the same text or number must match in two places, give it a name and use that in both. Otherwise someone changes one copy and forgets the other.
  **Seen in:** an error message used both in the API docs and in the error itself.

- **Spike** — a small throwaway program that answers one risky question before the real work starts, such as "does this host allow it?". Keep the answer and delete the code.
  **Seen in:** a tiny app deployed only to check that a free host lets it start and kill another process.
  **Read more:** [Wikipedia: Spike (software development)](https://en.wikipedia.org/wiki/Spike_\(software_development\))

- **Functional core, imperative shell** — keep decisions in pure functions, which only turn inputs into outputs, and keep network, files and clock in a thin layer around them. The core can then be tested without any of those.
  **Seen in:** `main` in wiki-spikes reads the clock and the bucket, then passes plain values to `find_missing_days`.

- **Parse at the edge** — turn outside text into a proper type once, as it comes in, so the rest of the code never handles unchecked text.
  **Seen in:** a command-line date turned into a Python `date` before anything else uses it.

- **Joining a local repo to an existing GitHub repo** — when both already have commits, git refuses a plain push, because it would drop GitHub's commits. Add the remote, fetch its commits, rebase yours on top of them, then push.
  **Seen in:** wiki-spikes, where GitHub had created the first commit with a `LICENSE` file.
  **Read more:** [Git: git-rebase](https://git-scm.com/docs/git-rebase)

- **Least privilege** — giving a key or account only the access it needs, so a leak does less harm.
  **Seen in:** wiki-spikes's storage token, limited to one bucket.

- **Tracked vs ignored files** — `.gitignore` only affects files git isn't already tracking. A file committed once stays tracked, so later changes to it can still be committed. `git rm --cached` stops tracking it without deleting your copy.
  **Seen in:** wiki-spikes, where an empty settings file was committed before it was added to `.gitignore`.
  **Read more:** [Git: gitignore](https://git-scm.com/docs/gitignore)
