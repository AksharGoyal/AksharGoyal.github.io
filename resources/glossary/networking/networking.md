# Networking

How data moves between browsers and servers: connections, HTTP messages, caching, servers and scaling, and the browser's security rules.

- **Socket** — the operating system's endpoint for network communication. A program asks the OS to listen on an address and port such as `127.0.0.1:8000`, and the OS hands it each incoming connection as a stream of bytes. Think of a phone line: it only carries bytes.
  **Seen in:** the "Uvicorn running on http://127.0.0.1:8000" line when a dev server starts.

- **Ephemeral port (`listen(0)`)** — asking the operating system to pick any free port instead of hard-coding one. It avoids "address already in use" clashes. The program must then ask the server which port it got.
  **Seen in:** `scripts/a11y.mjs` starts its test server with `server.listen(0)` and reads the port from `server.address()`.

- **RTT (Round-Trip Time)** — one request→response cycle. Latency, not bandwidth, dominates page load.
  **Seen in:** `ping google.com` in your terminal. ~20ms local, ~250ms intercontinental.

- **Timeout per stage vs total** — many HTTP clients apply a timeout to each stage (connecting, sending, each wait for data), not to the whole call. A call with a 10-second timeout can therefore take longer than 10 seconds. A hard limit needs a separate overall timeout.
  **Seen in:** the timeouts page of the httpx documentation; `asyncio.timeout()` for an overall limit.

- **DNS lookup → TCP handshake → TLS handshake** — three round-trip stages before any HTTP byte moves.
  **Seen in:** DevTools Network → any request → Timing tab shows each stage broken out by ms.

- **HTTP/1.1 vs HTTP/2 vs HTTP/3** — serial per connection (~6 per origin) vs multiplexed streams on one connection vs multiplexed over QUIC/UDP.
  **Seen in:** DevTools Network → right-click column headers → enable "Protocol". You'll see `h2`, `h3`, `http/1.1` per request.

- **Head-of-line blocking** — one stalled item blocks everything queued behind it. HTTP/2 solves it at the HTTP level; only HTTP/3 solves it at the TCP level.
  **Seen in:** legacy HTTP/1.1 sites on bad wifi — images load strictly one batch at a time.

- **Domain sharding / sprite sheets** — dead HTTP/1.1 hacks working around the 6-connection limit. They are now actively harmful (extra handshakes).
  **Seen in:** old sites with `static1.example.com`, `static2.example.com`. Historical curiosity.

- **Waterfall** — the cascading dependency chart of requests. HTML must parse before its CSS/JS/images are even discovered.
  **Seen in:** DevTools Network tab, the bar chart on the right. Load a heavy site and watch the staircase.

- **HTTP status codes** — a three-digit result on every response: `2xx` success (`200 OK`), `3xx` redirect, `4xx` the client's fault (`403 Forbidden`, `404 Not Found`), `5xx` the server's fault. Code, not page text, tells software what happened.
  **Seen in:** DevTools → Network → the Status column; the a11y server returns 403 and 404 itself.

- **301 vs 302 vs 307 redirect** — `301` means moved permanently and browsers cache it, so later visits may skip your server. `302` means temporary, so every visit reaches your server. `307` is temporary too, but guarantees the client repeats the same method and body. Choose a temporary redirect (`302` or `307`) to count clicks or to change the target later; choose `301` only when the move is truly permanent, because cached `301`s are hard to undo.
  **Seen in:** a URL shortener answering `302` for short links and `307` for `/` → `/docs`.

- **`server` and other response headers** — every response starts with a status line and headers about it: `server` names the software that answered, `content-length` the body size (`0` for a redirect), `location` the redirect target, `age` how long a cached copy has been stored. Each redirect hop is its own response with its own headers.
  **Seen in:** `curl -i`, and `curl -iL` following a short link.

- **`curl` flags for checking an API** — `curl URL` sends a `GET` and prints the body. `-i` also prints the status line and headers, which is what you need for redirects. `-X POST -H 'Content-Type: application/json' -d '{...}'` sends JSON. `-s` hides the progress bar; `-o /dev/null` throws the body away; `-w '%{http_code} %{redirect_url} %{time_total}'` prints just the facts you want after the request. `curl` does not follow redirects unless you add `-L`, so you see the `302` itself.
  **Seen in:** the smoke test after each deploy, for example `curl -s -o /dev/null -w '%{http_code} -> %{redirect_url}' URL/CODE`.

- **Reverse proxy (Envoy)** — a server that sits in front of your app, receives every request first, and forwards it to a running copy of the app, like a receptionist passing calls to whichever desk is free. Platforms use one to route traffic, spread load across replicas and add headers. Envoy is a widely used open-source reverse proxy; Nginx and Traefik are others. Your app never talks to visitors directly, only to the proxy.
  **Seen in:** the `x-envoy-upstream-service-time` header on responses from FastAPI Cloud, which is Envoy reporting how long the app took.

- **Headers added by the platform in front of you** — a hosted app usually sits behind other servers, and each adds its own headers. `server: cloudflare`, `cf-ray` (a request ID ending in the data-centre code, such as `BOM` for Mumbai) and `cf-cache-status: DYNAMIC` (Cloudflare passed the request through without caching it) come from the CDN. `x-envoy-upstream-service-time: 2` comes from Envoy, a proxy that routes the request to your app, and says your app took 2 ms. So `server` names the front door, not your code: locally the same request says `server: uvicorn`.
  **Seen in:** `curl -i https://shortlink-api.fastapicloud.dev/health`.

- **Client IP behind a proxy** — when a CDN or load balancer sits in front of the app, the connection the app sees comes from the proxy, so every visitor appears to have the same address. The proxy passes the real address in a header (`X-Forwarded-For`, or `CF-Connecting-IP` from Cloudflare). Trust that header only when your platform's proxy sets it: a client talking to the app directly could write any value into it and dodge per-IP limits.
  **Seen in:** choosing which address to rate-limit by on FastAPI Cloud.

- **`Content-Type` (MIME type)** — a response header naming the kind of data (`text/html`, `text/css`, `image/svg+xml`) so the browser knows how to treat it. A wrong type can make a stylesheet or font silently ignored.
  **Seen in:** the `types` map in `scripts/a11y.mjs`.

- **Brotli (`br`)** — text compression, ~15–20% smaller than gzip.
  **Seen in:** response header `content-encoding: br`.

- **`Cache-Control`** — `max-age` (seconds fresh), `immutable` (never revalidate), `no-cache` (cache but **always revalidate**), `no-store` (never store), `public`/`private`.
  **Seen in:** DevTools Network → any request → Response Headers. Compare a `.js` bundle (year-long max-age) to the HTML document (`no-cache`).

- **ETag / `304 Not Modified`** — content fingerprint enabling a conditional request that returns no body when unchanged.
  **Seen in:** Network tab, Status column showing `304`, Size column showing a few hundred bytes instead of the full file.

- **Cache busting** — content hash in the filename (`app.a3f9c2.js`) so assets cache forever yet deploy instantly.
  **Seen in:** view-source on any Vite/webpack production site; every asset name has a hash.

- **CDN / edge PoP (Point of Presence)** — distributed cache servers near users, run by companies such as Cloudflare, Fastly and Akamai. The CDN sits in front of a website and answers from the copy nearest you, which cuts RTT. Headers give it away: `server: cloudflare`, a cache status, and a location code such as `cf-ray: ...-FRA` (answered from Frankfurt).
  **Seen in:** response headers like `cf-cache-status: HIT`, `x-vercel-cache: HIT`, `x-served-by: cache-lhr`; the second hop of `curl -iL` to example.com.

- **Static file server** — a server that just returns files from a folder, with no logic. GitHub Pages is one; `python3 -m http.server` is a tiny one.
  **Seen in:** `npm run serve`.

- **Web server vs framework** — a server listens on a socket, parses raw bytes into a method, path and headers, hands them to your code, and writes the response back. A framework decides what your code runs for each request: routing, validation, JSON. A server knows nothing about your routes, and a framework never touches a socket. The framework calls *your* code at the right moment rather than you calling it; that idea is called *inversion of control*.
  **Seen in:** uvicorn (server) running a FastAPI app (framework).

- **ASGI (Asynchronous Server Gateway Interface)** — the Python standard for how a server calls an app, so any ASGI server can run any ASGI app. "Asynchronous" lets one process serve many connections while waiting on slow work. WSGI is the older, synchronous version used by classic Flask and Django.
  **Seen in:** `uvicorn shortlink_api.main:app`.

- **Uvicorn** — the ASGI server that listens on the port, parses HTTP and calls the FastAPI app. `fastapi dev` and `fastapi run` start it, so responses say `server: uvicorn`.
  **Seen in:** `server: uvicorn` in `curl -i` output.

- **Replica** — one complete running copy of the app, usually its own container or machine. Several replicas behind a load balancer share the traffic and keep the service up if one dies. Autoscaling adds or removes replicas as traffic changes. Replicas share nothing in memory, so any data they must all see has to live in a database or another shared store.
  **Seen in:** a hosting dashboard showing "3 instances"; shortlink-api keeping links in Postgres.

- **Load balancer** — the front door that receives every request and hands it to one of the replicas, so clients see a single address however many copies are running.
  **Seen in:** the one URL a hosting platform gives you.

- **Worker (process)** — one Python process inside a replica that handles requests. A replica often runs several workers (one per CPU core) because one Python process mostly uses one core. Each worker has its own memory: its own dict, its own connection pool.
  **Seen in:** `fastapi run --workers 4`.

- **Same-Origin Policy** — browsers block JS from reading cross-origin responses. Origin = scheme + host + port.
  **Seen in:** `https://a.com` vs `http://a.com` vs `https://a.com:8443` — all three are different origins.

- **`file://` vs a local HTTP server** — opening `index.html` by double-click loads it from `file://`, which has an opaque (`null`) origin. Browsers then block ES modules, `fetch()`, Web Workers and WebAssembly loading. A local server (`python3 -m http.server`) gives the page a real `http://localhost` origin, which matches how it behaves in production.
  **Seen in:** the console error *"Access to script at 'file:///…' from origin 'null' has been blocked by CORS policy"* when a module script is opened from disk.

- **CORS (Cross-Origin Resource Sharing)** — the server's opt-in to letting other origins read its responses despite the Same-Origin Policy, via `Access-Control-Allow-Origin`. It protects the **browser user**, not the server — `curl` ignores it entirely.
  **Seen in:** the console error every developer meets in week one: *"has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present."*

- **Preflight** — automatic `OPTIONS` request before non-simple cross-origin requests. Costs an RTT; cache with `Access-Control-Max-Age`.
  **Seen in:** Network tab — an `OPTIONS` row immediately above your `POST` row.

- **CSP (Content Security Policy)** — header restricting what may load or execute. Primary XSS mitigation.
  **Seen in:** GitHub's response headers — a long `content-security-policy` value. Violations log to the console.

- **HSTS (`Strict-Transport-Security`)** — forces HTTPS on a domain, blocking downgrade attacks.
  **Seen in:** `chrome://net-internals/#hsts`. Most major sites are on the browser's preload list.

- **WebSocket vs SSE (Server-Sent Events) vs polling** — bidirectional persistent connection / one-way server→client stream / repeated requests.
  **Seen in:** DevTools Network → "WS" filter. Open Slack or Discord and watch frames stream live.

- **Origin** — the scheme, host and port of a page, such as `https://akshargoyal.github.io`. No path and no trailing slash. If any of the three differ, it's a different origin: `http://localhost:8000` and `http://localhost:8001` are strangers to each other.
  **Seen in:** the `Origin` header browsers add to requests from a page on another site (shortlink-api).

- **Streaming a response** — reading a reply in small pieces as it arrives, instead of loading it all into memory first. It suits large files, because memory use stays small whatever the file size.
  **Seen in:** the nearly 500 MB Wikimedia pageview file downloaded in wiki-spikes.
  **Read more:** [httpx: streaming responses](https://www.python-httpx.org/quickstart/#streaming-responses)

- **User-Agent** — a request header that names the program making the request. Public data services may ask automated programs to identify themselves, and may block those that don't.
  **Seen in:** the header wiki-spikes sends to Wikimedia.
  **Read more:** [Wikimedia: User-Agent policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy)
