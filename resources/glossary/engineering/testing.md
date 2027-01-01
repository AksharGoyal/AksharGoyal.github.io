# Testing

Writing tests that can actually catch mistakes: habits, reliable test runs, API and database testing with pytest, and browser checks.

- **TDD (test-driven development)** — write a failing test first (red), write the smallest code that passes (green), then clean up (refactor). Watching it fail first proves the test can fail.
  **Seen in:** `tests/test_health.py` in shortlink-api, written before `main.py`.

- **A test must fail for the right reason** — a passing test only proves something if it would fail when that thing breaks. "Wrong key → `401`" passes even with a broken comparison if no key is configured, because the "key unset" rule refuses first. Set up exactly the state the test is about (here: a configured key), so only the behaviour under test can make it pass.
  **Seen in:** the wrong-key test using the `admin_headers` fixture to configure `ADMIN_API_KEY` before sending a different key.

- **Fake it till you make it (TDD)** — in the green step, return a hard-coded value to pass the test, then add a test the fake cannot pass (two calls must return different codes). It forces each behaviour to be pinned down by a test.
  **Seen in:** returning `"abc123"` before real code generation.

- **Negative test** — deliberately breaking the thing to prove the test fails. A test you have never seen fail is a test you cannot trust.
  **Seen in:** pointing the a11y server at the wrong folder to see the 404 guard fire.

- **Arrange / Act / Assert** — the shape of a good test: set up inputs, perform the one action under test, then check the result.
  **Seen in:** any test function in `tests/`.

- **One test, one behaviour** — each test checks a single behaviour, so a failure's name says what broke. A test that also depends on an undecided rule will fail for the wrong reason when that rule changes.
  **Seen in:** focused, descriptively named test functions.

- **Name the scenario, not just the outcome** — a test name should say *when* something happens, not only *what* happens. `test_always_return_503` says what; `test_create_link_returns_503_when_no_free_code` says when. In a failure report, the name is often all you read first.
  **Seen in:** the `503` test in shortlink-api.

- **Assert the status first** — in an API test, check the status code before reading the body. A wrong route then fails as `assert 404 == 200` instead of a confusing `KeyError` on a missing field.
  **Seen in:** pytest tests built on FastAPI's `TestClient`.

- **Make the failure explain itself** — when a check fails, print the evidence (values, selectors, reasons), not only pass or fail. A guess costs a CI round per theory; the data names the cause.
  **Seen in:** `a11y.mjs` logs each failing node's foreground colour, background colour and contrast ratio.

- **Vacuous pass** — a test that succeeds because it checked nothing, or for the wrong reason. An accessibility audit of a blank or 404 page reports zero violations. Guard against it by asserting the thing you test is really there, or something only your code produces.
  **Seen in:** the status and `h1` checks in `a11y.mjs`.

- **Mutation testing** — change the code on purpose (`201` to `200`, `<` to `<=`) and check that some test fails. One failing test is enough: the mutant is "killed", and ideally only the test covering that behaviour fails. A test suite that still passes after the code is broken was not checking that behaviour. Tools automate this; doing it by hand once builds the habit.
  **Seen in:** flipping a route's `status_code` and watching the test go red.

- **Characterization test** — a test written to capture existing behaviour rather than to drive new behaviour. It passes immediately and protects that behaviour from silent change; common before refactoring legacy code or when promoting an accidental behaviour to a documented one.
  **Seen in:** a test asserting that two identical create requests return different ids.

- **Pure refactor** — changing the shape of code without changing its behaviour; the existing tests must pass unchanged. Commit it separately from behaviour changes, so each commit does one thing.
  **Seen in:** a `refactor:` commit that extracts a function, such as `refactor: extract generate_code` in shortlink-api.

- **Invariant** — a rule about a data structure or system that must hold after every operation, such as "every level of a skiplist is sorted" or "an account balance never goes negative". Tests that check invariants after many random operations catch bugs that single-case tests miss.
  **Seen in:** Strata's skiplist tests.

- **Parametrized test** — one test body run once per input, each input reported as its own pass or fail. It removes copy-pasted tests and makes adding a case a one-line change.
  **Seen in:** `@pytest.mark.parametrize("bad_url", [...])`.

- **Boundary value testing** — test values at and just past the edges of a valid range, where off-by-one mistakes live. For `1–100`, test `0`, `1`, `100` and `101`.
  **Seen in:** parametrized tests over range limits.

- **Test discovery** — the runner finds tests by naming convention instead of a registry. pytest collects `test_*.py` files and `test_*` functions in them. Two functions with the same name in one file means the second replaces the first, so one test silently never runs; a linter rule (ruff F811) catches it.
  **Seen in:** `uv run pytest -v` listing each collected test.

- **Exit code** — the number a program returns when it ends: `0` means success, anything else means failure. CI and shell scripts read it; printed text alone fails nothing.
  **Seen in:** `process.exit(failed ? 1 : 0)` at the end of `a11y.mjs`; run `npm run a11y; echo $?`.

- **Fail fast** — stop at the first broken precondition with a clear message, instead of producing confusing results later. In a pipeline it also means running the cheapest, quickest checks first, so a formatting slip is reported in seconds instead of waiting behind a long test suite.
  **Seen in:** `a11y.mjs` throws `desktop light: page failed to load (404)` before running axe; shortlink-api's lint workflow running format check, lint and type check apart from the tests.

- **Flaky test** — one that sometimes passes and sometimes fails with no code change. Usual causes: timing, animation, shared state, the network. Fix the cause instead of re-running until green.
  **Seen in:** axe once read text mid fade-in and reported a false contrast failure; the fix was waiting for the animation.

- **Fixed sleep** — pausing for a set time (`waitForTimeout(500)`) instead of waiting for a condition. It is too slow when the page is ready early and too fast on a slow machine, which makes tests flaky. Prefer waiting for something observable, such as an element or a finished animation.
  **Seen in:** `a11y.mjs` once waited 500 ms before axe ran; the fix was to remove the animations from the audit instead of waiting longer.

- **Deterministic test setup** — remove sources of variation (timing, animation, pointer position, randomness) from the test, so the same input always gives the same result. Settle the state rather than waiting for it.
  **Seen in:** the audit runs with `reducedMotion: "reduce"`, so animations never start and axe reads the final colours.

- **Shared state between tests** — data that one test leaves behind and another test sees, such as a module-level dictionary or a database table. It makes results depend on test order. Reset the state before each test so every test starts from a known baseline.
  **Seen in:** a list test that counts more items than it created.
  **Fixed by:** giving each test a fresh repository through `dependency_overrides` (see *One fresh dependency per test*).

- **Test through the public API** — arrange test data the way a real client would (call the create endpoint) rather than writing into internal storage. The test survives refactors of the internals.
  **Seen in:** API tests that create records with `POST` before testing `GET`.

- **Test the effect, not just the response** — for commands that change state (create, update, delete), follow the call with a read that proves the change happened. A handler can return the right status code while doing nothing.
  **Seen in:** a delete test that issues a follow-up `GET` and expects `404`.

- **Following redirects in test clients** — an in-process test client (FastAPI's `TestClient`) sends every request to the app under test, whatever host the URL names. Following a redirect to `https://example.com/` asks your own app for `/`, and returns that answer with the real redirect hidden in the history. When the redirect is the behaviour under test, turn following off and assert the status code and `Location` header.
  **Seen in:** `client.get(url, follow_redirects=False)` in pytest suites for FastAPI apps.

- **Fixture** — reusable setup (and optional teardown) that a test framework runs for you. A test asks for one by naming it as a parameter. In pytest, fixtures in `conftest.py` are available to every test in that folder and the folders below, and `autouse=True` applies one to every test automatically.
  **Seen in:** a `conftest.py` fixture that clears an in-memory store.

- **Fixture scope and teardown** — a pytest fixture can `yield` a value and run cleanup after the test, even on failure. Its scope sets how often it runs: `function` (default) gives each test a fresh copy; `module` or `session` shares one across many tests, which is faster but lets state leak between them.
  **Seen in:** `@pytest.fixture(scope="session")` for an expensive database container.

- **Teardown in `finally`** — code after `yield` in a fixture is cleanup; wrapping the `yield` in `try/finally` makes the cleanup run even if something goes wrong while the fixture is being torn down. For a database fixture the cleanup is `conn.rollback()`, which matters because psycopg's `with connect(...)` block commits on exit.
  **Seen in:** the `repo` fixture in shortlink-api.

- **Fixture caching** — pytest creates each fixture at most once per scope and shares that instance with every test or fixture that requests it within the scope. Two fixtures that both depend on `client` receive the same client inside one test.
  **Seen in:** a factory fixture and a test both requesting the same `client` fixture.

- **Fixtures share one object (aliasing)** — because pytest builds each fixture once per test, two fixtures that depend on `client` get the *same* client object. If one of them changes it (for example adds a default header), the change shows up everywhere that object is used in that test, including places that meant to send no key. Build a separate object when a fixture needs different behaviour.
  **Seen in:** an `admin_client` fixture that would make the plain `client` send the admin key too if it mutated `client.headers`.

- **Tests use fake secrets** — a test sets its own made-up secret (`"test-key"`) instead of reading the real one from the env file. Tests then pass anywhere (CI has no access to your real key), the real key never appears in test output or CI logs, and changing the real key never breaks a test.
  **Seen in:** the `admin_headers` fixture setting `ADMIN_API_KEY` to `"test-key"`.

- **Factory fixture** — a fixture that returns a function rather than an object, so a test can create several records with different values (`make_link("https://a.example")`).
  **Seen in:** `make_user` or `make_order` style fixtures in pytest suites.

- **pytest output capture and debugging flags** — pytest captures `print` output and shows it only for failing tests. `-s` disables capture, `-k` selects tests by name, `-l` prints local variables on failure, and `--pdb` opens the debugger at the point of failure; `breakpoint()` in code pauses unconditionally. Remove debugging prints before committing.
  **Seen in:** debugging a single failing API test.

- **Monkeypatching and seams** — replacing a function or attribute during a test (pytest's `monkeypatch` restores it afterwards) to control randomness, time or external calls. It requires a *seam*: the behaviour must sit behind a name the test can replace, such as a separate `generate_id()` function.
  **Seen in:** forcing a collision by patching a random code generator.

- **Mock transport** — an HTTP client has a part that builds requests and a *transport* that sends them. A mock transport replaces the sending part with a function you write, so the code under test makes a normal request but nothing reaches the network. The test chooses the reply, including errors that are hard to cause for real.
  **Seen in:** `httpx.AsyncClient(transport=httpx.MockTransport(handler))`.

- **Return value vs side effect** — a function's *return value* is what it hands back to the caller. A *side effect* is any change it makes to the world outside itself: setting an environment variable, writing a database row, printing, sending a request. `len(x)` only returns; `print(x)` only has a side effect; `dict.pop(k)` does both. Side effects are why tests need setup and cleanup, and why "pure" functions (return value only) are the easiest to test.
  **Seen in:** the `admin_headers` fixture, whose side effect sets `ADMIN_API_KEY` and whose return value is the header to send.

- **`monkeypatch.setenv` / `delenv`** — set or remove an environment variable for one test only; pytest restores the original afterwards. Use it to test code that reads settings from the environment, without touching your real shell or env file. `@pytest.mark.usefixtures("name")` runs a fixture for its side effect when the test doesn't need its return value.
  **Seen in:** the `admin_headers` fixture, and the test that removes `ADMIN_API_KEY` to check the admin routes fail closed.

- **Fixture as a parameter vs `usefixtures`** — both run the fixture before the test. A parameter also hands its return value to the test; `@pytest.mark.usefixtures` only runs it, which states "I need the side effect, not the value". Neither is wrong. Use a parameter when the test reads the value, `usefixtures` when it only needs the setup: the difference then tells the reader something.
  **Seen in:** admin tests that send the key take `admin_headers` as a parameter; the `401` tests that only need the server's key configured use `@pytest.mark.usefixtures("admin_headers")`.

- **One fresh dependency per test** — override the provider to return *the same* new object for every request in a test: `repo = InMemoryLinkRepository()` then `dependency_overrides[get_repo] = lambda: repo`. Passing the class itself (`= InMemoryLinkRepository`) builds a new, empty store on every request, so a record created by `POST` is gone for the next `GET`.
  **Seen in:** the `client` fixture in shortlink-api's `tests/conftest.py`.

- **Contract tests** — one set of tests that every implementation of an interface must pass, run against each of them (a pytest fixture with `params=["memory", "postgres"]`). They catch implementations drifting apart, such as one returning newest-first while the other returns oldest-first. Choose test data that tells the behaviours apart: inserting `ccc333, aaa111, bbb222` fails if a store sorts by code instead of insertion order.
  **Seen in:** `tests/test_repository.py` and the `repo` fixture in shortlink-api.

- **Throwaway service container** — the test starts a real database or message broker in Docker, uses it, and removes it at the end. Slower than a fake, but it behaves like the real thing, always starts clean, and can't touch your own data. The Testcontainers libraries do this for many services.
  **Seen in:** a pytest fixture that yields the address of a temporary RabbitMQ.

- **Crash test** — kill a program at the worst moment on purpose, then check what it promised. Use `SIGKILL`, which gives it no chance to clean up. A normal stop only tests the tidy path.
  **Seen in:** killing a queue worker mid-delivery and checking that the message is delivered again.

- **Separate test database** — tests connect to their own database (`TEST_DATABASE_URL`), migrated to the latest schema at the start of the run, never to the one you develop against. Otherwise leftover dev rows break assertions like `count() == 0`, and a test that forgets to roll back changes your data.
  **Seen in:** the `test_database_url` fixture in shortlink-api's `tests/conftest.py`.

- **A skip in CI is a silent pass** — a skipped test didn't run, but the build still goes green. Skipping when a database isn't configured is friendly on a laptop and dangerous in CI, where a deleted `env:` line would quietly stop testing Postgres. Turn the skip into a failure when `CI` is set (GitHub Actions sets `CI=true`), and run `pytest -rs` so skips are listed.
  **Seen in:** the `test_database_url` fixture and `uv run pytest -rs` in shortlink-api's `test.yml`.

- **Automated accessibility check (axe)** — a tool that loads a page and tests it against accessibility rules (contrast, labels, landmarks). It catches roughly a third of real problems; the rest need a person, a keyboard and a screen reader.
  **Seen in:** `npm run a11y` runs axe-core on the portfolio.

- **Headless browser** — a real browser engine running with no visible window, driven by code. It is how CI renders pages and takes screenshots on a machine with no screen.
  **Seen in:** Playwright's `chromium.launch()` in `a11y.mjs` and `og-image.mjs`.

- **Viewport and colour-scheme emulation** — telling a browser to pretend to be a 375px phone, or to report `prefers-color-scheme: dark`, so one test covers several situations.
  **Seen in:** the `viewports` and `schemes` lists in `a11y.mjs`.

- **Test matrix** — running the same test across a grid of conditions (browser × screen size × colour scheme, or each supported Python version). The number of runs multiplies, so keep each axis to what could really differ. In CI it is called a *build matrix*. An application may test only the oldest version it promises to support, which keeps that promise honest but leaves breaks on newer versions to be found locally; a library, where users pick the version, should test the whole range.
  **Seen in:** `a11y.mjs` loops viewports × colour schemes; the cross-browser change adds a third axis, the browser. shortlink-api's CI tests only Python `3.13`, its oldest supported version.

- **Cartesian product** — every combination of items from several lists, so 2 viewports × 2 colour schemes gives 4 runs. A test matrix is a cartesian product written as data.
  **Seen in:** the viewport, colour-scheme and browser runs in `a11y.mjs`.

- **Warnings as errors** — a warning is a library saying "this works, but something's wrong". Left alone, it scrolls past in test output and nobody reads it. Setting pytest's `filterwarnings = ["error"]` makes any warning fail the test, so it gets fixed while it's fresh. Like a smoke alarm that stops you rather than one you learn to ignore.
  **Seen in:** `[tool.pytest.ini_options]` in `pyproject.toml`, added after a duplicate operation ID warning went unnoticed through the 0.6.0 release (shortlink-api).

- **Duplicate test name** — pytest finds tests by name (`test_*`). Two functions with the same name in one file means the second silently replaces the first, so one test never runs. Ruff flags it as `F811`.
  **Seen in:** `uv run ruff check`; `uv run pytest -v` lists what actually ran (shortlink-api).

- **`TestClient`** — FastAPI's pretend browser. It turns `client.get("/health")` into the same description of a request that a real server would hand to the app, calls the app directly as a function, and packs the answer into a `response`. No server, port or network is involved, so tests are fast. Using it in a `with` block also runs the app's startup and shutdown code. Like testing a restaurant kitchen by passing orders through the hatch, without opening the dining room.
  **Seen in:** the `client` fixture in `tests/conftest.py` (shortlink-api).

- **Documentation IP addresses** — address ranges reserved for examples and tests; they never belong to a real machine, the way `555` phone numbers in films never ring anyone. Using them means a test can't accidentally point at, or expose, a real person's address.

  | Range | Kind |
  |---|---|
  | `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` | IPv4 (RFC 5737) |
  | `2001:db8::/32` | IPv6 (RFC 3849) |

  `example.com` is the same idea for domain names.
  **Seen in:** `tests/test_ratelimit.py` (`198.51.100.1`, `203.0.113.7`, `2001:db8:1:2::aaaa`) (shortlink-api).

- **Building a request by hand (ASGI scope)** — a function that only reads a request's headers or client address doesn't need a server or `TestClient`: build a `Request` from a small dict, the *scope*, which is the raw description an ASGI server hands to the app. Header names and values are bytes. Like testing a letter-sorting rule by writing an envelope yourself instead of waiting for the post.

  ```python
  Request(
      {
          "type": "http",
          "headers": [(b"cf-connecting-ip", b"203.0.113.7")],
          "client": ("198.51.100.1", 1234),
      }
  )
  ```

  **Seen in:** `make_request` in `tests/test_ratelimit.py` (shortlink-api).

- **Injecting the clock** — code that reads the current time directly (`datetime.now()`) can only be tested by waiting, so a "resets after a minute" test would `sleep(60)` and slow the suite forever. Make "now" a dependency instead, and let tests replace it with fixed times: "a minute later" is then just a different value, and the test takes milliseconds. Like rehearsing a play with the clock hands set by the stage crew instead of waiting for the real hour.

  ```python
  def rate_limit(
      request: Request, repo: Repo, now: Annotated[datetime, Depends(utc_now)]
  ) -> None: ...


  app.dependency_overrides[utc_now] = lambda: T0  # in a test: time stands still at T0
  ```

  **Seen in:** `freeze_time()` in `tests/test_links.py`; `utc_now` in `ratelimit.py` (shortlink-api).

- **Testing a migration on existing rows** — a test can go back in time: downgrade to the revision before a migration, insert a row the old way, upgrade, then check what happened to that row. That proves the migration handles data that was already there, which an empty test database never shows. Like checking that a renovation didn't damage the furniture: you need furniture in the room first.
  **Seen in:** `test_existing_links_expire_7_days_after_migration` in `tests/test_migrations.py` (shortlink-api).

- **Wait strategy** — how a test decides that a service it started is ready: a log line, an open port, or a health check. Trying to connect again and again also works, but fills the log with errors.
  **Seen in:** `LogMessageWaitStrategy("Server startup complete")` in Testcontainers for Python.

- **Mock (`Mock`, `AsyncMock`)** — a stand-in object that accepts any call, does nothing, and records what it was called with. `AsyncMock` is the version whose calls can be awaited. Fast, but it only shows that your code made the right call, not that the real service would accept it, so keep some tests against the real thing.
  **Seen in:** `channel.publish.call_args` and `message.ack.assert_awaited_once()`.

- **Mock assertions** — checks a mock can make about its own calls: `assert_awaited_once()`, `assert_not_awaited()`, `assert_awaited_once_with(...)`. The `called` versions, such as `assert_called_once()`, are for ordinary functions. On an async function, `called` passes even if the `await` was forgotten.
  **Seen in:** checking that a message was acknowledged exactly once.

- **Overriding a pytest fixture** — define a fixture with the same name closer to the test (in the test file rather than `conftest.py`), and pytest uses that one, even for other fixtures that depend on it.
  **Seen in:** a shared fake server that replies in 2 seconds by default and in 50 ms for one test file.

- **Synthetic data** — made-up data that looks like the real thing, used when real data is private, missing or too slow to arrive. Fine for tests and demos, as long as it is labelled as made up.
  **Seen in:** "order paid" events in a demo that has no real shop behind it.

- **`filterwarnings` (pytest)** — a setting that hides or raises chosen warnings. Limit it to one library's module, so that warnings about your own code still show.
  **Seen in:** `'ignore::DeprecationWarning:testcontainers\.'` in `pyproject.toml`.
  **Read more:** [pytest: Capturing warnings](https://docs.pytest.org/en/stable/how-to/capture-warnings.html)

- **Boundary value** — the value right at a limit. Mistakes such as `>` instead of `>=` only show up there, so a test should include it.
  **Seen in:** `Dog`, with exactly 100 views, in the doctest of `sum_views` in wiki-spikes.

- **Captured output** — pytest hides what a test prints, and shows it only if the test fails, under "Captured stdout call". `pytest -s` shows it straight away.
  **Seen in:** `test_clean.py` in wiki-spikes.
  **Read more:** [pytest: capturing output](https://docs.pytest.org/en/stable/how-to/capture-stdout-stderr.html)

- **Path vs contents** — a `Path` is only a file's address. `.read_bytes()` or `.read_text()` opens the file and returns what is inside.
  **Seen in:** `test_clean.py` in wiki-spikes.
