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

- **`202 Accepted`** — the request was received and will be processed later. It makes no promise that the work will succeed, so the reply usually carries an ID to refer to it by.
  **Seen in:** `POST /events` in crash-safe-payments, which replies once the event is safely queued.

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

- **Rate limiting** — capping how many requests one client may make in a time window, to protect the service from overload and abuse. A rejected request gets `429 Too Many Requests` with a `Retry-After` header saying how many seconds to wait. Limit what is costly or abusable, not only what is slow: a request that writes permanent rows (storage grows forever, spam links) matters more than a fast lookup, and limiting a popular redirect would punish the people clicking it.
  **Seen in:** the limit on `POST /v1/links` in shortlink-api; the `X-RateLimit-*` response headers on the GitHub API.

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

- **In-memory store** — application data held in a data structure inside the running process instead of a database. Fast and setup-free, but lost on restart and not shared between processes: behind a load balancer with several replicas, data written to one is missing on the others. It suits prototypes and tests, never production.
  **Seen in:** a module-level `dict` standing in for a database.

- **Repository pattern** — hide storage behind an interface such as `save(order)` and `find(id)`, so business code doesn't know whether it talks to Postgres, SQLite or a dictionary. It makes testing easy, but adds a layer that small apps may not need.
  **Seen in:** a class that wraps all SQL for one entity.

- **Strategy pattern** — put interchangeable algorithms behind one interface and choose one at run time, for example several ways to compute a shipping fee.
  **Seen in:** passing a function (the strategy) as an argument to a sort or retry helper.

- **`Depends` and `dependency_overrides`** — FastAPI's dependency injection. A route parameter declared with `Depends(get_repo)` is filled by calling `get_repo()` on every request, so the route never builds the thing itself. In tests, `app.dependency_overrides[get_repo] = lambda: fake` swaps in another provider for the whole app; clear it afterwards.
  **Seen in:** `repo: Repo` in every route of shortlink-api; its `client` fixture in `conftest.py`.

- **Provider function** — a function whose only job is to hand out a dependency, such as `get_repo()`. `Depends` needs something it can call, tests replace it through `dependency_overrides`, and it is where per-request setup goes (opening and closing a database connection) without the routes changing.
  **Seen in:** `get_repo` in shortlink-api's `main.py`.

- **`APIRouter`** — a group of routes defined together and attached to the app in one line, optionally under a shared prefix. `APIRouter(prefix="/v1")` makes every route in it start with `/v1`, so the prefix is written once. `app.include_router` copies the routes that exist *at that moment*, so call it after defining them; a route added later is silently missing. Like a Flask blueprint.
  **Seen in:** the `/v1` routes in `main.py` (shortlink-api).

- **Middleware** — code wrapped around every route, which sees each request on the way in and each response on the way out. It suits rules that apply everywhere, so no route has to remember them. Like airport security: every passenger passes through it, whatever their gate.
  **Seen in:** `CORSMiddleware` in `main.py` (shortlink-api).

- **Documented error responses** — the published contract should list how a request can fail, not only what success looks like, so people and client generators can handle errors without triggering them first. The documented format has to match what's really sent: FastAPI's `model=` shortcut would label these errors `application/json`, while the API sends `application/problem+json`. Like a medicine leaflet that lists the side effects, not just the benefits.
  **Seen in:** `error_docs` in `main.py`, passed to each route as `responses=` (shortlink-api).

- **Additive change** — adding a field to a response doesn't break existing clients, because they ignore fields they don't know; renaming or removing one does, and needs a new API version. Like adding a column to a table: queries that name their columns keep working.
  **Seen in:** `expires_at` joining the `GET /v1/links` items without leaving `/v1` (shortlink-api).

- **Operation ID** — each endpoint's unique name in the OpenAPI schema, such as `health_check_health_get`. Tools that generate client code from the schema turn each one into a function name, so two endpoints sharing an ID would mean two functions with the same name. Like two houses on one street with the same number: the post can't be delivered.
  **Seen in:** `/health` getting separate `@app.get` and `@app.head` decorators, with `HEAD` left out of the docs (shortlink-api).

- **`410 Gone`** — "this existed, but it's gone for good". Different from `404`, which says "never heard of it". A library telling you "that book was withdrawn" instead of "we never had it": the reader knows not to keep looking. Once the expired row is deleted, the server no longer remembers it, and the answer falls back to `404`.
  **Seen in:** `GET /{code}` for a link past its `expires_at` (0.6.0) (shortlink-api).

- **Grace period** — keeping something for a while after it stops working, before deleting it for good. Expired links stay in the table for 30 days, so visitors get a clear `410` instead of a confusing `404`. Like a shop that keeps a "we've moved" sign on the door for a month before taking it down.
  **Seen in:** `PURGE_AFTER = timedelta(days=30)` and `repo.purge_expired(now - PURGE_AFTER)` in `create_link` (shortlink-api).

- **`HEAD` requests and `405 Method Not Allowed`** — `HEAD` asks for a response's status and headers without the body: a cheap "are you there?". Uptime checkers and status badges often use it. A FastAPI route declared with `@app.get` answers only `GET`, so `HEAD /health` returns `405 Method Not Allowed` and the checker reports the service as down even though it is up. Either point the checker at a route that answers `HEAD`, or declare the route with `@app.api_route("/health", methods=["GET", "HEAD"])`. Like ringing a doorbell to check someone's home: a house that only answers knocks looks empty.
  **Seen in:** the shields.io `api` badge reading "down" for `/health` (`curl -I` gave `405`) and "up" for `/docs` (shortlink-api).

- **Problem Details (RFC 9457)** — a standard shape for error responses, so every error looks the same and tools already understand it. The body has `type` (a link describing the kind of problem, or `about:blank` for "just the HTTP status"), `title` (the status's name, like "Gone"), `status` (the number again, for clients that only keep the body) and `detail` (what went wrong this time); the `content-type` is `application/problem+json`. Extra fields are allowed, such as `errors` listing which input fields were wrong. Like a standard incident form: whoever reads it knows where to look.

  ```json
  {"type": "about:blank", "title": "Gone", "status": 410, "detail": "Link expired"}
  ```

  **Seen in:** every error response in shortlink-api from 0.8.0 on.

- **Exception handler** — a function FastAPI calls when a request raises a given kind of error, to turn it into a response. One handler for `HTTPException` and one for validation errors change the shape of every error in the app, instead of every route formatting its own. Like a single complaints desk that answers all customers the same way.
  **Seen in:** the Problem Details handlers in `main.py` (shortlink-api).

- **Reject impossible input early** — if a value can't possibly be valid, answer straight away instead of asking the database. Every short code is exactly 6 letters or digits, so `/favicon.ico` or `/wp-admin`, which browsers and bots request all day, get a `404` without a query. Like a bouncer turning away someone with no ticket before checking the guest list.
  **Seen in:** `is_valid_code` in `codes.py`, used by the redirect route (shortlink-api).

- **Fixed window vs sliding window vs token bucket** — three ways to count "10 per minute".

  | Algorithm | Counts | Good | Bad |
  |---|---|---|---|
  | Fixed window | requests per calendar minute (`10:00:00–10:00:59`) | one row per client per minute, one upsert | a burst at the boundary: 10 at `10:00:59` and 10 at `10:01:00` is 20 in two seconds |
  | Sliding window | requests in the last 60 seconds, from now | no boundary burst | stores each request's time, or estimates from two windows |
  | Token bucket | a bucket refilled at a steady rate; each request takes a token | allows short bursts, smooth average | more state and maths |

  Like a gym that resets its "10 visits" counter on the 1st of each month (fixed), counts your last 30 days (sliding), or gives you a pass that refills one visit every 3 days (bucket). Fixed window is the simplest and is enough when the boundary burst is acceptable.
  **Seen in:** shortlink-api's fixed one-minute windows; `retry_after` rounding up to the next whole second, so a client never retries too early.

- **API call vs webhook** — with an API call, you ask a service for something and get the answer. With a webhook, a service tells *you* when something happens, by sending a request to your address. The first suits "do this now"; the second suits "let me know when".
  **Seen in:** calling a payment API to charge a card, then receiving a webhook when the payment settles.
