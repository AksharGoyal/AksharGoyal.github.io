# Glossary

Short definitions of software and data engineering terms. Each entry has a definition and a **Seen in:** note pointing to somewhere you can go and look at the thing yourself.

## Data engineering

- [Databases](data-engineering/databases.md) — relational databases with Postgres as the example: constraints, transactions, migrations, roles, connection pools and backups.
- [Message queues](data-engineering/message-queues.md) — brokers, acknowledgements, prefetch, backpressure and backlogs.
- [Reliable processing](data-engineering/reliable-processing.md) — delivery guarantees, retries, dead-letter queues, outboxes and backfills.
- [Storage engines](data-engineering/storage-engines.md) — how databases lay data out: LSM trees, memtables, tombstones and MVCC.

## Engineering

- [API design](engineering/api-design.md) — routing, validation, status codes, pagination, versioning and idempotency for HTTP APIs.
- [Concurrency](engineering/concurrency.md) — data races, the locks that prevent them, and the event loop.
- [Containers](engineering/containers.md) — images, Docker Compose, volumes and init scripts for local services.
- [Deployment](engineering/deployment.md) — platforms, entrypoints, secrets, regions, the safe order of deploy steps and graceful shutdown.
- [Engineering practices](engineering/practices.md) — simplicity principles, early feedback, reviewable changes and design for safe change.
- [GitHub Actions](engineering/github-actions.md) — CI, workflow building blocks, and the branch rules that enforce checks.
- [Releases and versioning](engineering/releases.md) — semver, changelogs, tags, GitHub Releases and release automation.
- [Testing](engineering/testing.md) — test habits, reliable runs, pytest fixtures, database tests and browser checks.

## Frontend

- [Accessibility](frontend/accessibility.md) — semantic HTML, ARIA, focus management, contrast and motion.
- [Browser support](frontend/browser-support.md) — Baseline, progressive enhancement, browser engines and cross-browser testing.
- [CSS](frontend/css.md) — design tokens, units, the cascade, layout and modern CSS features.
- [HTML](frontend/html.md) — quirks mode and safe link attributes.
- [Learning resources](frontend/learning-resources.md) — a reading list, not glossary terms.
- [Naming conventions](frontend/naming-conventions.md) — numeronyms such as a11y and i18n.
- [Performance](frontend/performance.md) — Core Web Vitals and techniques for faster pages.
- [Rendering strategies](frontend/rendering-strategies.md) — CSR, SSR, SSG, ISR, islands and hydration.
- [SEO](frontend/seo.md) — Open Graph, canonical URLs, structured data and link previews.

## JavaScript

- [JavaScript basics](javascript/javascript-basics.md) — modules, promises and async, calling APIs, forms, and other modern language features.

## Networking

- [Networking](networking/networking.md) — connections, HTTP, caching, servers and scaling, and browser security rules such as CORS.

## Python

- [Python basics](python/python-basics.md) — packages and imports, generators, dependency injection and type hints.

## Security

- [Auth and web security](security/auth-and-web-security.md) — authentication and authorization, common web attacks, handling secrets, and code and secret scanning.
- [Dependencies and compliance](security/dependencies-and-compliance.md) — lockfiles, pinned tools, Dependabot, CVEs and SOC 2.

## Entry format

```
- **Term** — one or two sentences defining it.
  **Seen in:** a real place to observe it.
  **Read more:** a link to a good source, when there is one.
```

New terms go in the file for their topic. Add a new file, and link it above,
when a topic has no home yet.
