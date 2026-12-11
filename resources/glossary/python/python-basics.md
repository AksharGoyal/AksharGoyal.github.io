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

- **`Protocol` (structural typing)** — `typing.Protocol` writes an interface in Python. A class matches it just by having methods with the right names and types; it does not need to inherit from it. This is "duck typing" that the type checker can verify: if it has `get` and `add`, it is a repository.
  **Seen in:** `class LinkRepository(Protocol)` in shortlink-api.

- **Nominal vs structural typing** — *nominal*: a class fits a type because it says so (`class InMemoryLinkRepository(LinkRepository)`). *Structural*: it fits because it has the right methods, whatever its family tree. `Protocol` is structural, like a schema check that passes any table with the right columns. Inheriting from a `Protocol` is allowed and states the intent, but a missing method then silently falls back to the empty `...` body.
  **Seen in:** shortlink-api's `InMemoryLinkRepository`, which does not inherit from `LinkRepository` but still fits it.

- **`Annotated[T, extra]`** — a type hint that carries extra information: the type is still `T` for editors and type checkers, while libraries read the extra part. FastAPI uses it for `Annotated[LinkRepository, Depends(get_repo)]`, and giving it a name (a type alias such as `Repo`) avoids repeating it on every route.
  **Seen in:** `Repo = Annotated[LinkRepository, Depends(get_repo, ...)]` in shortlink-api's `main.py`.
