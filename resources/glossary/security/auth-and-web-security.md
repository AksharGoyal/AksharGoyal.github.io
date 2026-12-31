# Auth and web security

Who a user is and what they may do, the common attacks on web apps, and the repository tools that catch security bugs early.

- **AuthN (authentication)** — who are you. **AuthZ (authorization)** — what you may do. Different problems, often conflated.
  **Seen in:** HTTP status codes — `401 Unauthorized` is actually authN failure; `403 Forbidden` is authZ failure. (401 is misnamed in the spec.)

- **API key** — a long random secret the client sends in a header (here `X-API-Key`) to prove it may use protected routes. The server keeps its own copy in a secret environment variable, never in the code. Simple, but all-or-nothing: anyone holding the key is the admin, so keep it out of the repo and the browser, and rotate it if it leaks.
  **Seen in:** `ADMIN_API_KEY` in the local env file and as a secret in FastAPI Cloud, guarding `DELETE /links/{code}` and `GET /links`.

- **Fail closed** — when a security check can't run (no key configured, the auth service is down), deny instead of allow. Failing *open* turns a missing setting into a public hole nobody notices; failing *closed* turns it into a `401` that someone reports straight away. It is "choose the option that's safe to get wrong" applied to security.
  **Seen in:** the admin routes refusing every request when `ADMIN_API_KEY` is unset.

- **Timing attack and `secrets.compare_digest`** — `a == b` on strings stops at the first character that differs, so a wrong guess that shares more leading characters takes slightly longer. By timing many requests, an attacker can find the secret one character at a time. `secrets.compare_digest(a, b)` always takes the same time however much matches, so the timing gives nothing away. On `str` it accepts only ASCII and raises `TypeError` otherwise, so compare `.encode()`d bytes: a header with an accented character must give `401`, not `500`.
  **Seen in:** comparing the `X-API-Key` header with `ADMIN_API_KEY`.

- **Key rotation** — replacing a secret with a new one: generate it, store it where the server reads it, restart or redeploy, and the old one stops working. A lost key is not recovered, it is rotated, because good secret stores never show a saved value again. Rotate at once if a key may have leaked; losing a key only locks you out, while leaking one lets someone else in. Scheduled rotation only pays off when a secrets manager both updates the server and hands the new key to everyone who uses it; otherwise each automatic rotation just locks the humans out. The long-term alternative is short-lived credentials (tokens that expire in minutes or hours), which make rotation unnecessary.
  **Seen in:** replacing `ADMIN_API_KEY` in FastAPI Cloud and redeploying.

- **Server session (stateful)** — server stores session state, client holds an opaque ID in a cookie. Instantly revocable; needs a shared store (Redis) to scale horizontally.
  **Seen in:** Django, Rails, PHP defaults. Cookie named `sessionid` / `_session_id` / `PHPSESSID`.

- **JWT (JSON Web Token)** — signed `header.payload.signature`, verified without a lookup. Stateless, but **not revocable before expiry**, and the payload is base64url-encoded, **not encrypted**.
  **Seen in:** paste one into jwt.io and read your own claims. Then realize anyone can.

- **Access token / refresh token** — short-lived credential for API calls (5–15 min) + long-lived revocable credential that mints new ones.
  **Seen in:** any OAuth response body: `{access_token, refresh_token, expires_in}`.

- **Cookie flags** — `HttpOnly` (no JS access), `Secure` (HTTPS only), `SameSite=Lax|Strict|None` (CSRF defense), `Path`, `Domain`.
  **Seen in:** DevTools → Application → Cookies. Columns for each flag. Check your bank's — they'll all be set.

- **Token storage trade-off** — HttpOnly cookie (XSS-safe, CSRF-exposed) vs `localStorage` (CSRF-safe, XSS-fatal) vs in-memory (safest, lost on refresh).
  **Seen in:** DevTools → Application → Local Storage. If you find a JWT sitting there, that app is one XSS from full compromise.

- **OAuth 2.0** — delegated **authorization** framework ("let this app act for me at that service"). Not a login protocol, despite universal misuse as one.
  **Seen in:** the GitHub screen listing "This app will be able to read your repositories." That list is OAuth **scopes**.

- **OIDC (OpenID Connect)** — identity layer on OAuth 2.0; adds the **ID token**. This is what "Sign in with Google" actually is.
  **Seen in:** the redirect URL during Google login — `response_type=code&scope=openid email profile`. `openid` in the scope means OIDC.

- **PKCE (Proof Key for Code Exchange)** — required for public clients (browser/mobile); stops an intercepted authorization code from being redeemed.
  **Seen in:** `code_challenge` and `code_challenge_method=S256` params in an auth redirect URL.

- **SAML** — older XML-based enterprise SSO protocol.
  **Seen in:** corporate logins that bounce you through Okta/Azure AD with a giant base64 blob POSTed between domains.

- **RBAC / ABAC / ReBAC** — authorization by role / by attributes and policy / by relationship graph.
  **Seen in:** RBAC → AWS IAM roles, GitHub's admin/write/read. ReBAC → Google Docs sharing (built on Zanzibar).

- **Client-side auth checks are UX, not security** — hiding a button is cosmetic; the server must enforce every rule.
  **Seen in:** DevTools → delete the `disabled` attribute or the `display:none` on an admin button. If the API then obeys you, the backend is broken.

- **IDOR (Insecure Direct Object Reference)** — reaching another user's resource by guessing its ID.
  **Seen in:** change the number in `/invoice/1042` to `1041`. If it loads, that's IDOR. (Only test this on your own apps.)

- **Enumeration attack** — guessing predictable identifiers to read data you were not given, such as `/1`, `/2`, `/3`. Random, unguessable ids make this impractical; sequential ids make it trivial.
  **Seen in:** the choice of short-code strategy in shortlink-api.

- **CSPRNG (`secrets` vs `random`)** — a cryptographically secure random number generator produces values an attacker cannot predict. Python's `random` is fast but predictable from its output, so it suits simulations, not identifiers or tokens. Use `secrets` for anything that must be unguessable.
  **Seen in:** generating short codes with `secrets.choice`.

- **XSS (Cross-Site Scripting)** — injected JS running in your origin. It defeats every client-side mitigation, so it's the root vulnerability.
  **Seen in:** any place you build HTML with string concatenation and `innerHTML`. **Avoid this:** use `textContent`.

- **CSRF (Cross-Site Request Forgery)** — tricking a logged-in browser into sending an authenticated request the user didn't intend.
  **Seen in:** hidden `<input name="csrf_token">` in Django/Rails forms; the `SameSite=Lax` cookie default that killed most of this attack class.

- **Open redirect** — a site that redirects to any user-supplied URL, letting attackers borrow your domain's trust for phishing. A link shortener is one by design, so it needs abuse controls: allow only `http` and `https`, limit length, and offer a way to report links.
  **Seen in:** the scheme check in shortlink-api.

- **SSRF (Server-Side Request Forgery)** — tricking your server into making a request for an attacker. The server sits inside a trusted network and can reach addresses the attacker cannot, such as `http://169.254.169.254/`, which serves cloud credentials. Defend by checking where a URL resolves, not just how it looks.
  **Seen in:** the OWASP SSRF page.

- **Path traversal (CWE-22)** — input like `/../../etc/passwd` escapes the folder a server meant to expose. `normalize` alone doesn't stop it. Resolve the final path, then check it still starts with the allowed root.
  **Seen in:** the static server in `scripts/a11y.mjs` (`resolve`, then a `startsWith` guard returning 403).

- **Prefix confusion** — checking `path.startsWith("/repo")` also accepts `/repo-secrets`. Compare against the root plus a separator (`root + sep`) so only real children match.
  **Seen in:** `file.startsWith(root + sep)` in `a11y.mjs`.

- **Supply-chain attack** — compromising something you depend on (a package, an action, a tag) instead of your own code. Mitigations: pin versions or commit SHAs, keep dependencies few, review updates.
  **Seen in:** SHA-pinned `uses:` lines in `.github/workflows/`; Dependabot PRs.

- **Code scanning (SAST / CodeQL)** — static analysis that reads source without running it and flags dangerous data flows, such as user input reaching a file read. Results appear in the repo's Security tab. It reasons about possible flows, so you fix a finding or dismiss it with a reason. GitHub's CodeQL *default setup* runs it on every PR with no workflow file to maintain.
  **Seen in:** the repo's Security → Code scanning page; alert `js/path-injection` led to the path traversal fix above; the `Analyze (python)` and `Analyze (actions)` checks on shortlink-api's pull requests.

- **Secret scanning and push protection** — secret scanning looks for credentials (API keys, tokens) committed to a repository. Push protection goes further and rejects the push before the secret reaches the server. A leaked secret must still be rotated: removing it from history does not un-leak it.
  **Seen in:** Settings → Advanced Security on GitHub.

- **Spoofed client IP (`X-Forwarded-For`)** — proxies add the address they received a request from to `X-Forwarded-For`, so the server can see who really called. But the client can send the header too, and the proxies only *append* to it: the leftmost entry is whatever the client typed. Trusting it lets an attacker claim a new IP on every request and walk past a per-IP rate limit. Trust only a header your outermost proxy *sets* and refuses to accept from outside, like a passport stamp only the border guard can add. Cloudflare's `CF-Connecting-IP` is that header: Cloudflare overwrites it, and a request that arrives already carrying one is rejected with `403 error code: 1000`.

  ```text
  curl -H 'X-Forwarded-For: 1.2.3.4'   →  request.client.host == "1.2.3.4"   (faked)
  curl -H 'CF-Connecting-IP: 5.6.7.8'  →  403 from Cloudflare             (refused)
  ```

  **Seen in:** a temporary `/debug/ip` route on FastAPI Cloud, which showed `request.client.host` taking the faked value (shortlink-api).

- **IPv6 `/64` per household** — an internet provider usually gives each home or phone a whole block of IPv6 addresses (a `/64`: the first half of the address is fixed, the second half is free). A script can switch to a new address inside its block for free, so per-address limits count IPv6 clients by their `/64` block; IPv4 clients are counted per address. Like a block of flats: limit the building, not each door number.
  **Seen in:** the rate limiter's client key, using Python's `ipaddress.ip_network(f"{ip}/64", strict=False)` (shortlink-api).

- **Don't store input you can't verify** — a value that should be an IP address but isn't one is not stored as-is: every such client shares the key `unknown`. Stored as-is, a 100-character fake header would break the database's 64-character limit and crash the request, and each made-up value would get its own fresh rate limit. Like a cloakroom that only accepts its own numbered tickets, not notes written by the customer.
  **Seen in:** `client_key` in `ratelimit.py` (shortlink-api).

- **Pasting secrets with `read -s`** — `read -s M` waits for you to paste something, without showing it on screen, and stores it in the variable `M`. The command that uses `"$M"` never contains the secret itself, so it isn't saved in your shell history or seen over your shoulder; `unset M` forgets it afterwards. Like typing a PIN at a covered keypad, then clearing it from the machine.

  ```bash
  read -s M && MIGRATION_DATABASE_URL="$M" uv run alembic upgrade head; unset M
  ```

  **Seen in:** migrating Neon with the `shortlink_migrator` connection string from the password manager (shortlink-api).

- **Public-key encryption (`age`)** — a pair of keys where the *public* one can only lock and the *private* one unlocks. The backup workflow holds just the public key, so even someone who takes over the workflow can't read old backups. Like a mailbox: anyone can drop a letter in, only the owner can take letters out. Losing the private key means losing every backup locked with its pair, so it's kept in a password manager with a second copy offline.
  **Seen in:** `.github/backup-public-key.txt` and `backup.yml` (shortlink-api).

- **Process substitution (`<(...)`)** — the shell runs the command inside and hands its output to another program as if it were a file. It suits a program that insists on a key *file* when you don't want the key saved on disk. Like showing your ID through a window instead of leaving a photocopy at the desk.

  ```bash
  age -d -i <(printf '%s\n' "$K") backup.dump.age
  ```

  `-d` means decrypt, and `-i` (identity) names the file with the private key.
  **Seen in:** decrypting a backup straight into `pg_restore`, so neither the key nor the readable data is saved to a file (shortlink-api).

- **Webhook signature** — the sender signs each request body with a shared secret (an HMAC) and puts the result in a header. The receiver computes it again and compares, so it knows who sent the request and that nobody changed it.
  **Seen in:** the `webhook-signature` header in the Standard Webhooks specification.
  **Read more:** [Standard Webhooks specification](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md)

- **HMAC (hash-based message authentication code)** — mixes a secret key with a message to get a short code. The same key and message always give the same code, and changing either gives a completely different one. It proves who sent a message and that it wasn't changed, but it doesn't hide the message.
  **Seen in:** `hmac.new(key, message, hashlib.sha256)` in Python.
  **Read more:** [Python: hmac](https://docs.python.org/3/library/hmac.html)

- **Base64** — a way to write any bytes as plain letters, digits and a few symbols, so they can go in a header or a text file. It isn't encryption: anyone can decode it.
  **Seen in:** `base64.b64encode(digest).decode()`.
  **Read more:** [MDN: Base64](https://developer.mozilla.org/en-US/docs/Glossary/Base64)

- **Secret masking** — tools such as chat apps and CI logs replace text that looks like a password or key with dots or stars. A made-up test key can be masked too, so copying it gives you the dots. Building the test key in code avoids that.
  **Seen in:** `***` in a GitHub Actions log.
  **Read more:** [GitHub: Using secrets in GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)

- **Replay attack** — capturing a genuine signed request and sending it again. The signature still matches, so the receiver also needs the time inside the signed content, and refuses requests that are too old. Remembering event IDs covers a replay within that time.
  **Seen in:** the `webhook-timestamp` header in the Standard Webhooks specification.
  **Read more:** [Standard Webhooks specification](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md)
