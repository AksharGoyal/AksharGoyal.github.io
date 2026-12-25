# Python basics

Python language features that come up in application code: packages and imports, generators, dependency injection and type hints.

- **`__init__.py`** — marks a folder as a regular package. It runs on the package's first import, so keep it free of slow work. It can re-export names to give users a short, stable import path (`from pkg import app`), with `__all__` listing what is public. Since Python 3.3, folders without it can still be imported as namespace packages, but build backends usually expect it. A `tests/` folder often has none on purpose, so tests aren't importable as part of the package.
  **Seen in:** `src/<package>/__init__.py` in a `src` layout project.

- **Import groups (`I001`)** — imports go in three blocks separated by a blank line: the standard library (`secrets`, `typing`), third-party packages (`fastapi`, `pydantic`), then your own package, each sorted alphabetically. `ruff check --fix` sorts them for you.
  **Seen in:** the top of `main.py` in shortlink-api.

- **Generator and `yield`** — a function containing `yield` returns a generator: calling it runs up to the first `yield`, hands back a value and pauses; resuming continues after that line. Frameworks use this to wrap work, such as pytest fixtures (setup, `yield`, teardown) and `contextlib.contextmanager`.
  **Seen in:** pytest fixtures that `yield` a resource and clean it up afterwards.

- **Dependency injection** — a function declares what it needs and the caller or framework supplies it, instead of the function constructing it. It makes swapping real collaborators for fakes in tests straightforward.
  **Seen in:** pytest fixtures requested by parameter name; FastAPI's `Depends`.

- **Type checker** — a tool (mypy, pyright, ty) that reads type hints and reports mismatches before the code runs. Python itself ignores hints at run time, so without a checker a `Protocol` or `-> str` is documentation that nothing enforces: a missing method only shows up as a crash on the request that needs it. Run one in pre-commit and CI like the linter.
  **Seen in:** `uv run ty check` in shortlink-api's pre-commit hooks and lint workflow; its `get_repo() -> LinkRepository`, the line a checker would flag if the repository lost a method.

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
