# API design

How HTTP APIs are shaped: URLs and routing, validation, status codes, list responses, evolving safely, idempotency, and how handlers reach their data.

- **Resource-oriented design (REST)** — URLs name things (nouns) and HTTP methods are the verbs: `POST /links` creates, `GET /links/{code}` reads one, `GET /links` lists, `DELETE /links/{code}` removes. Collection and item URLs are different resources. Verb URLs such as `/createLink` are RPC style, which suits actions that are not create-read-update-delete.
  **Seen in:** the GitHub API, `GET /repos/{owner}/{repo}/issues`.

- **Path parameter** — a URL segment that carries a value rather than a fixed name. In `GET /{code}`, `/abc123` calls the handler with `code="abc123"`. Query parameters (`?page=2`) are the other way to pass values in a URL; path parameters usually identify a resource, query parameters filter or shape the result.
  **Seen in:** `@app.get("/{code}")` in FastAPI.

- **Route order and route shadowing** — most routers try routes top to bottom and take the first match. A catch-all such as `/{code}` matches any single segment, so a specific route declared after it (`/health`, `/links`) is shadowed and can never be reached. Declare specific routes first and catch-alls last.
  **Seen in:** a redirect route declared last in a URL shortener.

- **Path segments in routing** — routers split a path on `/` and a plain parameter (`{id}`) matches exactly one segment, so `/{id}` cannot shadow `/items/{id}`. Routes are matched on method and path together. Converters such as `{rest:path}` match multiple segments and can shadow deeper routes.
  **Seen in:** FastAPI and Starlette path parameters.

- **Reserved words** — paths an application needs for itself (`health`, `docs`, `login`) that user-chosen or generated identifiers must not take. Keep a list and reject or regenerate any identifier that matches.
  **Seen in:** username and short-code validation.

- **Declarative validation** — describing what valid input looks like (a type such as `HttpUrl`) instead of writing `if` checks. The framework rejects bad input before your function runs, and the same description generates the API docs.
  **Seen in:** Pydantic models in FastAPI; the `/docs` page.

- **OpenAPI schema and `include_in_schema`** — FastAPI describes every route in a machine-readable OpenAPI document at `/openapi.json`. The interactive `/docs` page and client generators (tools that write code to call the API, for example a TypeScript client for a frontend) are built from it, so it works as the published contract. `include_in_schema=True` is the default; `False` keeps a working route out of the document. List what API users rely on; leave out conveniences and internals such as a redirect to the docs or a debug route.
  **Seen in:** `@app.get("/", include_in_schema=False)` redirecting to `/docs`.

- **`201 Created` vs `200 OK`** — `201` tells the client a new resource now exists; `200` only says "here is a result". Clients, SDKs and monitoring branch on the code, so a create endpoint should return `201`, ideally with the new resource (and a `Location` header) in the response.
  **Seen in:** `@app.post("/links", status_code=201)` in shortlink-api.

- **`204 No Content`** — a success response with no body, typical for `DELETE` and for updates that return nothing. Clients should not try to parse a body.
  **Seen in:** `DELETE` endpoints in most REST APIs.

- **`Location` header** — the response header that carries the target of a redirect (`3xx`) or the URL of a newly created resource (`201`). The status code says *that* the client should go somewhere; `Location` says *where*.
  **Seen in:** browser DevTools → Network → a redirect's response headers.

- **`400` vs `422`** — `400 Bad Request` means the request itself is broken, such as JSON that does not parse. `422 Unprocessable Content` means it parsed but the values break the rules, such as `"url": "not a url"`. FastAPI returns `422` automatically when a body fails its model.
  **Seen in:** the parametrized invalid-URL test in shortlink-api.

- **Application 404 vs framework 404** — a framework returns a generic 404 for paths it does not know. A handler that deliberately reports a missing resource should return a distinct message (`"Link not found"`), so clients and tests can tell "this resource does not exist" from "this endpoint does not exist".
  **Seen in:** `raise HTTPException(status_code=404, detail="Link not found")`.

- **Malformed vs missing** — `400`/`422` describe a request that is invalid in itself; `404` describes a valid request for something that does not exist. Mixing them up hides the real problem from the client.
  **Seen in:** `DELETE /items/{id}` returning `404` for an unknown id.

- **`405 Method Not Allowed`** — the URL matches a known route but not with the method used. The response includes an `Allow` header listing the supported methods. Distinct from `404`, where no route matches the path at all.
  **Seen in:** sending `GET` to a `DELETE`-only endpoint.

- **`5xx` means the server failed** — `500 Internal Server Error` is the generic "something broke on our side"; `503 Service Unavailable` adds "temporarily, try again". A failure that is not the client's fault, such as running out of retries on the server, is a `5xx`, not a `400` or `422`.
  **Seen in:** shortlink-api returning `503` when it cannot find a free short code.

- **Pagination** — returning a long list in pages. Offset pagination (`?page=3`) is simple but slow on big tables and shifts when rows are added. Cursor pagination (`?after=abc`) stays stable and fast, but you can't jump to page 50.
  **Seen in:** `gh api` calls that return a `Link` header.

- **Limits on list endpoints** — give a list endpoint a default page size, a maximum, and a validation error for out-of-range values. The cap stops one request from forcing a huge response; rejecting `limit=0` instead of silently using the default surfaces client bugs.
  **Seen in:** `Query(20, ge=1, le=100)` in FastAPI.

- **Response envelope** — returning a list wrapped in an object (`{"items": [...], "total": 42}`) rather than a bare array. The object can gain fields later without a breaking change; changing a bare array into an object breaks every client.
  **Seen in:** paginated list endpoints in most public APIs.

- **A response is a contract** — clients depend on the shape you return. Objects with named fields stay readable and can gain fields safely; positional arrays force clients to remember what index 1 means and cannot evolve.
  **Seen in:** `{"code": "aB3x9Q", "url": "…"}` rather than `["aB3x9Q", "…"]`.

- **Every item carries its identifier** — each object in a list response includes the id a client needs to fetch, update or delete it.
  **Seen in:** list endpoints returning `id` or `code` in every item.

- **Empty page is `200`, not `404`** — a page past the end of a collection is a valid, empty result. Return `200` with an empty list and the real total; reserve `404` for a resource or endpoint that does not exist.
  **Seen in:** paginated list endpoints queried with a large offset.

- **Breaking change** — an edit that makes an existing, correct client fail: removing or renaming a field, changing a type, or making an optional field required. Adding an optional field is usually safe.
  **Seen in:** the changelog of any public API.

- **API versioning** — a way to change an API without breaking existing clients. Common choices are in the path (`/v1/users`), in a header, or in a query parameter. Path versions are easy to see and cache, but they tie the version to the URL. Header versions keep URLs stable but are easy to forget.
  **Seen in:** public APIs such as GitHub (`X-GitHub-Api-Version` header) and Stripe (dated versions).

- **Rate limiting** — capping how many requests a client may make in a time window, to protect the service from overload and abuse. A rejected request returns `429 Too Many Requests`, often with a `Retry-After` header.
  **Seen in:** the `X-RateLimit-*` response headers on the GitHub API.

- **Idempotency** — doing an operation once or many times leaves the system in the same state. `PUT` and `DELETE` are idempotent by definition of HTTP. `POST` is not, so a retried "create payment" can charge twice. Networks drop replies, so clients retry, so servers must expect repeats.
  **Seen in:** the HTTP method semantics in the MDN HTTP reference.

- **Idempotency key** — a unique value the client sends (often an `Idempotency-Key` header) so the server can recognise a retry. The server stores the first result under that key and replays it instead of doing the work again.
  **Seen in:** the Stripe API documentation on idempotent requests.

- **Uniqueness vs idempotency** — uniqueness: different things get different identifiers (two links, two codes). Idempotency: repeating the *same* request has the same effect as sending it once. "POST the same URL twice" is an idempotency design choice: create two links, or return the existing one.
  **Seen in:** the unique-codes test for `POST /links` in shortlink-api.

- **Idempotency is about state, not responses** — an idempotent method leaves the server in the same state however many times it runs, but its responses may differ. A second `DELETE` can return `404` (nothing left to delete) or repeat `204`; both are idempotent. `404` surfaces mistyped ids; repeating `204` makes retries look identical.
  **Seen in:** API design guides discussing repeated `DELETE` requests.

- **Optimistic locking** — let everyone read freely, then reject a write if the row changed since it was read, usually by comparing a version number. It avoids holding locks, and the loser retries. Pessimistic locking blocks others up front instead.
  **Seen in:** an `ETag` plus `If-Match` request header.

- **In-memory store** — application data held in a data structure inside the running process instead of a database. Fast and setup-free, but lost on restart and not shared between processes, so it suits prototypes and tests.
  **Seen in:** a module-level `dict` standing in for a database.

- **Repository pattern** — hide storage behind an interface such as `save(order)` and `find(id)`, so business code doesn't know whether it talks to Postgres, SQLite or a dictionary. It makes testing easy, but adds a layer that small apps may not need.
  **Seen in:** a class that wraps all SQL for one entity.

- **Strategy pattern** — put interchangeable algorithms behind one interface and choose one at run time, for example several ways to compute a shipping fee.
  **Seen in:** passing a function (the strategy) as an argument to a sort or retry helper.

- **`Depends` and `dependency_overrides`** — FastAPI's dependency injection. A route parameter declared with `Depends(get_repo)` is filled by calling `get_repo()` on every request, so the route never builds the thing itself. In tests, `app.dependency_overrides[get_repo] = lambda: fake` swaps in another provider for the whole app; clear it afterwards.
  **Seen in:** `repo: Repo` in every route of shortlink-api; its `client` fixture in `conftest.py`.

- **Provider function** — a function whose only job is to hand out a dependency, such as `get_repo()`. `Depends` needs something it can call, tests replace it through `dependency_overrides`, and it is where per-request setup goes (opening and closing a database connection) without the routes changing.
  **Seen in:** `get_repo` in shortlink-api's `main.py`.
