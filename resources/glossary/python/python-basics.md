# Python basics

Python language features that come up in application code: packages and imports, generators, dependency injection and type hints.

- **`__init__.py`** — marks a folder as a regular package. It runs on the package's first import, so keep it free of slow work. It can re-export names to give users a short, stable import path (`from pkg import app`), with `__all__` listing what is public. Since Python 3.3, folders without it can still be imported as namespace packages, but build backends usually expect it. A `tests/` folder often has none on purpose, so tests aren't importable as part of the package.
  **Seen in:** `src/<package>/__init__.py` in a `src` layout project.

- **Import groups (`I001`)** — imports go in three blocks separated by a blank line: the standard library (`secrets`, `typing`), third-party packages (`fastapi`, `pydantic`), then your own package, each sorted alphabetically. `ruff check --fix` sorts them for you.
  **Seen in:** the top of `main.py` in shortlink-api.

- **Generator and `yield`** — a function containing `yield` returns a generator: calling it runs up to the first `yield`, hands back a value and pauses; resuming continues after that line. Frameworks use this to wrap work, such as pytest fixtures (setup, `yield`, teardown) and `contextlib.contextmanager`.
  **Seen in:** pytest fixtures that `yield` a resource and clean it up afterwards.

- **`try` / `except` / `else` / `finally`** — `except` runs when a matching error was raised, `else` only when none was, and `finally` every time, so it suits clean-up. A `return` inside `finally` overrides any earlier return and hides errors, so avoid it.
  **Seen in:** the errors and exceptions chapter of the Python tutorial.

- **Dependency injection** — a function declares what it needs and the caller or framework supplies it, instead of the function constructing it. It makes swapping real collaborators for fakes in tests straightforward.
  **Seen in:** pytest fixtures requested by parameter name; FastAPI's `Depends`.

- **`functools.partial`** — makes a new function from an existing one with some arguments already filled in. It is handy for callbacks, where the caller decides which arguments it will pass.
  **Seen in:** `partial(int, base=2)` in the Python `functools` documentation.
  **Read more:** [Python: functools.partial](https://docs.python.org/3/library/functools.html#functools.partial)

- **Type checker** — a tool (mypy, pyright, ty) that reads type hints and reports mismatches before the code runs. Python itself ignores hints at run time, so without a checker a `Protocol` or `-> str` is documentation that nothing enforces: a missing method only shows up as a crash on the request that needs it. Run one in pre-commit and CI like the linter.
  **Seen in:** `uv run ty check` in shortlink-api's pre-commit hooks and lint workflow; its `get_repo() -> LinkRepository`, the line a checker would flag if the repository lost a method.

- **`nonlocal`** — an inner function can read the outer function's variables, but assigning to one creates a new local variable instead. `nonlocal count` says "use the outer one". Without it, `count += 1` raises `UnboundLocalError`.
  **Seen in:** a counter shared by a function and the callback defined inside it.

- **`help()` and "Go to Definition"** — two quick ways to see what a function accepts. `help(Queue.get)` prints its parameters and docstring; in VS Code, Cmd+click opens its source. Both match the version you have installed, which a website may not.
  **Seen in:** finding out what `fail=False` does in aio-pika.

- **Lambda** — a small function with no name, written in one line: `lambda x: x * 2` is the same as a `def` that returns `x * 2`. Handy when a function is needed once, as an argument.
  **Seen in:** `httpx.MockTransport(lambda request: httpx.Response(503))`.

- **Closure** — a function defined inside another one can use the outer function's variables, even when it is called later.
  **Seen in:** a fake receiver that replies with the `status` its test helper was given.

- **Truthiness and `or`** — in a condition, Python treats `0`, `None`, `""` and empty collections as false, and almost everything else as true. So `x == 1 or 2` is always true: it means `(x == 1) or (2)`. Write `x == 1 or x == 2`, or `x in (1, 2)`.
  **Seen in:** Ruff's `SIM222` warning, "Use `True` instead of `... or True`".

- **Enum members are truthy** — a plain `Enum` member counts as true in an `if`, whatever its name or value. Changing a function from returning `bool` to an enum silently breaks `if func():`, so compare with the exact member: `if result is Outcome.DELIVERED:`.
  **Seen in:** replacing a `True`/`False` result with three named outcomes.

- **Multiplying a sequence repeats it** — `(10, 60) * 2` is `(10, 60, 10, 60)`, not `(20, 120)`. Python raises no error, so the mistake shows up later, somewhere else. To multiply each item, loop over them.
  **Seen in:** using the whole `RETRY_DELAYS` tuple where a single `delay` was meant.

- **Type narrowing** — a type checker follows your `if`s. After `if url is None: ... return`, it knows `url` is a `str` below that point, so passing it where a `str` is required is fine. When a branch can fall through with `None` still possible, the checker reports it, often catching a real logic bug rather than a typing nit.
  **Seen in:** ty flagging a database pool created with `url: str | None` in shortlink-api, because one configuration fell through to the pool code.

- **`Protocol` (structural typing)** — `typing.Protocol` writes an interface in Python. A class matches it just by having methods with the right names and types; it does not need to inherit from it. This is "duck typing" that the type checker can verify: if it has `get` and `add`, it is a repository.
  **Seen in:** `class LinkRepository(Protocol)` in shortlink-api.

- **Nominal vs structural typing** — *nominal*: a class fits a type because it says so (`class InMemoryLinkRepository(LinkRepository)`). *Structural*: it fits because it has the right methods, whatever its family tree. `Protocol` is structural, like a schema check that passes any table with the right columns. Inheriting from a `Protocol` is allowed and states the intent, but a missing method then silently falls back to the empty `...` body.
  **Seen in:** shortlink-api's `InMemoryLinkRepository`, which does not inherit from `LinkRepository` but still fits it.

- **`Annotated[T, extra]`** — a type hint that carries extra information: the type is still `T` for editors and type checkers, while libraries read the extra part. FastAPI uses it for `Annotated[LinkRepository, Depends(get_repo)]`, and giving it a name (a type alias such as `Repo`) avoids repeating it on every route.
  **Seen in:** `Repo = Annotated[LinkRepository, Depends(get_repo, ...)]` in shortlink-api's `main.py`.

- **`NamedTuple`** — a tuple whose positions have names: `link.url` instead of `link[0]`. Still a plain tuple underneath, so it compares with `==` and unpacks like one. Like a spreadsheet row with column headers, versus the same row with only column letters.
  **Seen in:** `Link(url, expires_at)` returned by `LinkRepository.get` (shortlink-api).

- **Don't change a dict while looping over it** — deleting keys from a dict inside `for key in d:` raises `RuntimeError: dictionary changed size during iteration`. Collect what to delete first, then delete, or loop over a copy (`list(d)`). Like crossing names off a guest list someone else is reading aloud: make your list of cross-outs first, then apply them.
  **Seen in:** `InMemoryLinkRepository.purge_rate_limits` building `old` before deleting (shortlink-api).

- **Package metadata (`importlib.metadata`)** — when a Python package is installed, its name, version and dependencies are recorded alongside it. `importlib.metadata.version("shortlink-api")` reads the version back at runtime, so the code never needs its own copy. Like reading a product's label instead of keeping a separate note of what's in the box.
  **Seen in:** `/health` reporting `"version"` (shortlink-api).

- **One dependency per request (dependency caching)** — when several parts of one request ask for the same dependency, FastAPI calls the provider once and hands everyone the same object. So the `rate_limit` dependency and the `create_link` route share one `repo`, one connection and one transaction: the hit, the purge and the new link commit together, or roll back together if the request fails. Like a waiter who takes one order for the whole table instead of opening a new bill for each person.
  **Seen in:** `repo: Repo` in both `rate_limit` and `create_link`; `get_repo` yields one connection per request (shortlink-api).

- **`field(default_factory=list)`** — gives each dataclass object its own new list. A plain `= []` would be shared by all of them, so Python refuses it with an error.
  **Seen in:** `waits: list[float] = field(default_factory=list)`.

- **Project name vs import name** — repositories and packages usually use hyphens (`my-service`), but Python can't import a name with a hyphen, because it reads it as a minus sign. The folder with the code uses underscores instead (`my_service`).
  **Seen in:** the package name `webhook-relay` in `pyproject.toml`, and `from webhook_relay.broker import ...`.

- **`Literal`** — a type that allows only the listed values. Type checkers flag any other value, and Pydantic refuses it when a request arrives.
  **Seen in:** `type: Literal["payment.received"]`.
  **Read more:** [Python: Literal](https://docs.python.org/3/library/typing.html#typing.Literal)

- **Context manager (`with`)** — closes a file, connection or similar when the block ends, even if an error stops it halfway.
  **Seen in:** `with path.open("wb") as file:`.
  **Read more:** [Python: with statement](https://docs.python.org/3/reference/compound_stmts.html#the-with-statement)

- **`python -m`** — runs a module by its import name, wherever its file is.
  **Seen in:** `python -m wiki_spikes.fetch 2026-12-24`.
  **Read more:** [Python: -m](https://docs.python.org/3/using/cmdline.html#cmdoption-m)

- **`argparse`** — Python's built-in way to read values typed after a command. `type=` names a function that converts the text, so bad input stops the script with a clear message before any work starts.
  **Seen in:** `type=date.fromisoformat` for a date argument.
  **Read more:** [Python: argparse type](https://docs.python.org/3/library/argparse.html#type)

- **`mkdir(exist_ok=True)`** — creates a folder, and does nothing if it is already there, so a script can be run again safely.
  **Seen in:** scripts that save downloads to a `data` folder.
  **Read more:** [Python: Path.mkdir](https://docs.python.org/3/library/pathlib.html#pathlib.Path.mkdir)

- **Write buffer** — Python collects small writes in memory and sends them to disk in batches. Closing the file sends whatever is left, so its size on disk is only reliable after that.
  **Seen in:** wiki-spikes checks a download's size after the `with` block.
  **Read more:** [Python: io](https://docs.python.org/3/library/io.html#io.BufferedWriter)

- **Exception family** — errors that share a parent class, so they can be caught together. `httpx.HTTPError` covers both an error reply such as `404` and a connection that drops halfway.
  **Seen in:** `download_day` in wiki-spikes.
  **Read more:** [httpx: exceptions](https://www.python-httpx.org/exceptions/)

- **bz2** — a compression format, like zip for a single file. It makes files very small but is slow to unpack. `bz2.open` unpacks while reading and compresses while writing; a plain `open` does neither.
  **Seen in:** `extract_english` in wiki-spikes.
  **Read more:** [Python: bz2](https://docs.python.org/3/library/bz2.html)

- **File modes `"rb"` and `"wb"`** — `r` reads and `w` writes, replacing any existing file. `b` means raw bytes, with no conversion to text.
  **Seen in:** `extract_english` in wiki-spikes.
  **Read more:** [Python: open](https://docs.python.org/3/library/functions.html#open)

- **Temporary directory** — a folder that deletes itself when its `with` block ends, even after an error. It suits large working files nobody needs afterwards.
  **Seen in:** the unpacked text file in wiki-spikes.
  **Read more:** [Python: tempfile](https://docs.python.org/3/library/tempfile.html#tempfile.TemporaryDirectory)
