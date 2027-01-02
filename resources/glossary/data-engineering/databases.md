# Databases

Storing data in a relational database, with Postgres as the example: tables and constraints, transactions, migrations, roles and connections.

- **OLTP vs OLAP** — OLTP (online transaction processing) databases such as Postgres, MySQL and SQLite handle many small reads and writes of single rows from many users at once, with locking and constraints. OLAP (online analytical processing) engines such as DuckDB, Snowflake and BigQuery scan and aggregate large amounts of data and are tuned for big reads. A web API that looks up one row per click is an OLTP workload.
  **Seen in:** shortlink-api choosing Postgres, not DuckDB, for link storage.

- **`psql` flags and meta-commands** — `psql` is Postgres's command-line client. `-U name` picks the user, `-d` the database (defaults to the user's name), `-c 'SQL'` runs one command and exits. Inside the prompt, backslash commands talk to psql itself: `\dt` lists tables, `\d <table>` describes one, `\q` quits.
  **Seen in:** `docker compose exec db psql -U shortlink -c '\dt'` in shortlink-api.

- **Constraint** — a rule the database enforces on every write: `NOT NULL`, `UNIQUE`, `PRIMARY KEY` (unique and not null), `CHECK (condition)` and foreign keys. A write that breaks one fails with an error naming the constraint, so naming them (`CONSTRAINT code_not_reserved CHECK (...)`) makes errors readable.
  **Seen in:** the `links` table definition in shortlink-api.

- **Regex match (`~`)** — Postgres's operator for "matches this regular expression", as in `CHECK (code ~ '^[A-Za-z0-9]{6}$')`: `^` start, `[A-Za-z0-9]` one letter or digit, `{6}` exactly six times, `$` end. `~*` ignores case; `!~` means "does not match".
  **Seen in:** the `code` and `url` checks in shortlink-api.

- **Surrogate vs natural key** — a *natural* key is a value with real meaning that is already unique (a short code, an email); a *surrogate* key is a meaningless number the database assigns (`id bigint GENERATED ALWAYS AS IDENTITY`). A common design makes the surrogate the `PRIMARY KEY`, for small fast joins and stable ordering, and keeps the natural key `UNIQUE NOT NULL`, so it is still guaranteed and indexed for lookups.
  **Seen in:** `id` and `code` on shortlink-api's `links` table.

- **Identity columns have gaps** — an identity (auto-increment) value is used up even when the insert then fails or rolls back, so ids can go 1, 2, 8. That is normal and keeps concurrent inserts fast. Never use `max(id)` as a row count or expect ids without holes.
  **Seen in:** failed test inserts leaving ids 2 to 7 unused.

- **`timestamptz`** — a timestamp with time zone: Postgres stores an exact moment (in UTC) and converts it to your session's zone when shown. Plain `timestamp` stores a wall-clock reading with no zone, which becomes ambiguous across servers and daylight saving. Use `timestamptz` for "when did this happen".
  **Seen in:** `created_at timestamptz NOT NULL DEFAULT now()`.

- **`INSERT ... ON CONFLICT DO NOTHING`** — an insert that skips the row, without an error, when it would break a `UNIQUE` or primary key constraint. The cursor's `rowcount` says what happened: `1` means inserted, `0` means the key was taken. The check and the insert happen in one statement, so it closes a check-then-act race. The variant `ON CONFLICT DO UPDATE` is an upsert.
  **Seen in:** `PostgresLinkRepository.add` in shortlink-api returning `result.rowcount == 1`.
  **Read more:** [SQLite: UPSERT](https://sqlite.org/lang_upsert.html)

- **Shared counters in the database (fixed window)** — a rate limit needs one count that every replica sees, so it lives in the database, not in each process's memory. A *fixed window* counts per client per period (say per minute): `INSERT ... ON CONFLICT (ip, window_start) DO UPDATE SET count = count + 1 RETURNING count` adds one and reads the new total in a single atomic statement, so two simultaneous requests can't both see the old count. Old windows are deleted by a periodic cleanup.
  **Seen in:** the `rate_limits` table in shortlink-api.

- **Transaction (`BEGIN` / `COMMIT` / `ROLLBACK`)** — a group of statements that succeed or fail as one unit. `BEGIN` starts it, `COMMIT` makes every change permanent, `ROLLBACK` undoes every change since `BEGIN`. Until `COMMIT`, other connections don't see the changes.
  **Seen in:** trying a `CREATE TABLE` and test inserts, then rolling them back.

- **`now()` is the transaction's start time** — in Postgres `now()` returns the same timestamp for every row in one transaction, and two separate inserts can also land in the same microsecond. So a `created_at` column can tie and can't on its own give a stable order; sort by a unique column such as `id`, or use `created_at, id`.
  **Seen in:** every test row showing the same `created_at`.

- **Transactional DDL** — in Postgres, schema changes such as `CREATE TABLE` and `ALTER TABLE` are part of the transaction too, so `ROLLBACK` removes a table you just created. Many databases (MySQL among them) commit schema changes immediately. It makes migrations safer: a half-applied migration rolls back cleanly.
  **Seen in:** `\dt` listing a table inside a transaction and not after `ROLLBACK`.

- **Aborted transaction** — in Postgres, one failing statement inside a transaction marks the whole transaction as failed; every later statement errors with `current transaction is aborted` until you `ROLLBACK`. This stops you from committing half of what you meant.
  **Seen in:** running several inserts that are expected to fail in one transaction.

- **Savepoint** — a bookmark inside a transaction. `SAVEPOINT a` marks the spot, `ROLLBACK TO a` undoes only what came after it and lets the transaction carry on, and `RELEASE a` drops the bookmark. It is useful for trying something that might fail without losing the rest of the transaction; test frameworks use it to roll back after each test.
  **Seen in:** testing each bad insert between `SAVEPOINT a` and `ROLLBACK TO a`.

- **Rollback per test** — each test runs inside a transaction (or savepoint) that is rolled back at the end, so the database is back to empty for the next test without dropping and recreating tables. The database version of a fresh fixture per test.
  **Seen in:** shortlink-api's `repo` fixture calling `conn.rollback()` after each test.

- **A committed change can't be rolled back** — `ROLLBACK` only undoes the current, uncommitted transaction. Once a `DROP TABLE` is committed, the only way back is a backup.
  **Seen in:** recovering from an accidental drop.

- **Backups and point-in-time recovery (PITR)** — `pg_dump` makes a logical copy of a database you can restore with `pg_restore`, but you lose everything since the last dump. PITR keeps a base backup plus the write-ahead log (WAL, Postgres's record of every change), so you can restore the database to any moment, such as one second before the `DROP`. Managed hosts (Neon, Supabase, RDS) offer it built in. A backup you have never restored is not a backup: test it.
  **Seen in:** a managed Postgres's "restore to a point in time" option.

- **Schema migration** — a numbered, version-controlled file that changes the database schema one step (create a table, add a column), with an `upgrade` and usually a `downgrade`. A migration tool records in the database which migrations have run (Alembic's `alembic_version` table) and applies only the new ones, in order, so every database — your laptop, CI, production — ends up with the same schema built from files in git, and existing data is changed in place instead of being dropped and recreated.
  **Seen in:** `migrations/versions/` and `alembic upgrade head` in shortlink-api.

- **Fix the generator, not each output** — when a tool generates files that keep needing the same fix (Alembic's migration stubs failing ruff), change the template or add a hook once, instead of hand-fixing every generated file. Alembic's `script.py.mako` is the template, and `post_write_hooks` in `alembic.ini` runs ruff on each new revision.
  **Seen in:** `migrations/script.py.mako` and `[post_write_hooks]` in shortlink-api's `alembic.ini`.

- **An empty migration "succeeds"** — a migration tool can report success for a migration that does nothing. Alembic printed `Running upgrade -> 4810e9def14e, create links table` for a migration whose `upgrade()` was just `pass`: it recorded the version and changed nothing. Success messages say the step ran, not that it did anything. Make the stub `raise NotImplementedError` so a forgotten migration fails loudly, and check the result (`\d <table>`).
  **Seen in:** the first `create links table` revision in shortlink-api.

- **`alembic stamp`** — sets the version recorded in `alembic_version` without running any migration code. It is a repair tool for when the record and the real schema disagree (an empty migration was "applied", or you adopt Alembic on a database that already has tables). The version table records what Alembic believes happened, not what is actually there.
  **Seen in:** `alembic stamp base` after an empty first migration left the record at `4810e9def14e` with no table.

- **Superuser** — a role that skips every permission check: it can read any database, drop anything and create other roles. The official Postgres Docker image makes `POSTGRES_USER` a superuser. Use it only for setup, never as the app's login, because whoever holds its password holds the whole server.
  **Seen in:** `shortlink`, the role from shortlink-api's `compose.yaml`, kept for admin work only.

- **Roles and least privilege in Postgres** — give each kind of caller its own role with only what it needs: the app can `SELECT`, `INSERT` and `DELETE` rows but cannot `DROP` or `ALTER` the table, the migration role owns the tables, and people get personal read-only logins. Only a table's owner (or a superuser) can drop it, so the app's role can't, even if it is compromised.
  **Seen in:** shortlink-api's `db/init/01-roles.sql` creating `shortlink_migrator` (owns the database) and `shortlink_app` (gets only row rights).

- **Object owner vs database owner** — every table belongs to the role that ran `CREATE TABLE`, which is the role you logged in as. Owning the database does not make you own the tables inside it. Only the owner (or a superuser) can `ALTER` or `DROP` a table, so migrations must always run as the same owning role: a table created by the wrong role makes the next migration fail with `must be owner of table`.
  **Seen in:** `alembic upgrade head` creating a table, so its login decides who owns the table.

- **`GRANT` and `REVOKE`** — give a role a right on an object, and take it back: `GRANT SELECT, INSERT, DELETE ON links TO shortlink_app`. A table's owner can grant rights on it without being a superuser. Keeping the grants in a migration versions them together with the table, and the migration's `downgrade` revokes exactly what its `upgrade` granted.
  **Seen in:** the shortlink-api migration that gives `shortlink_app` only the three rights the endpoints use, with no `UPDATE`, `TRUNCATE` or `DROP`.

- **Setting a role's password: `\password` vs `ALTER ROLE`** — psql's `\password name` asks for the password without showing it and sends only a hash, so it never appears in SQL, logs or history. Some managed hosts refuse hashes because they manage passwords themselves (Neon replies `Neon only supports being given plaintext passwords`); there you use `ALTER ROLE name PASSWORD '...'` over an encrypted connection, from a client whose history is thrown away. Use long random passwords of letters and digits, so they need no escaping in connection URLs.
  **Seen in:** setting the `shortlink_migrator` and `shortlink_app` passwords on Neon from a throwaway `docker run --rm` psql.

- **psql prompt states** — the prompt shows what psql is waiting for. `neondb=>` is ready for a new statement; `neondb->` means the previous statement is unfinished (usually a missing `;`), so nothing has been sent yet; `'` or `"` in that spot means an open quote. `\r` clears the unfinished buffer.
  **Seen in:** `CREATE ROLE` lines that never ran because they sat in the buffer at a `neondb-?>` prompt.

- **`\du`, `\l` and `\dp`** — psql shortcuts, not SQL (like `\dt`). `\du` lists roles with their attributes (`Superuser`, `Create role`, ...), `\l` lists databases with their owners, and `\dp` ("display privileges") lists who may do what on tables, views and sequences. `\dp` also has a *Column privileges* column, for rights on single columns, and a *Policies* column, for row-level security rules.
  **Seen in:** checking that an init script created the roles, and that the app role got its rights on a table.

- **Access privileges column** — the compact permission list that `\l` and `\dp` print, one `grantee=rights/grantor` entry per line: *grantee* has these *rights*, given by *grantor*. An empty grantee means `PUBLIC` (every role), and an empty column means the defaults apply. Each letter is one right, and case matters:
  - on databases: `c` connect, `C` create schemas, `T` temporary tables
  - on tables: `r` select ("read"), `a` insert ("append"), `w` update ("write"), `d` delete, `D` truncate, `x` references (foreign keys pointing at it), `t` trigger, `m` maintain (`VACUUM`, `ANALYZE` and similar)

- **Schema rights: `USAGE` and `CREATE`** — a schema is a namespace for tables (`public` is the default). `U` (`USAGE`) lets a role look up objects in it, `C` (`CREATE`) lets it create new ones. `pg_database_owner` is a built-in stand-in for "whoever owns this database", so `public` is owned by the database's owner without naming it. Since Postgres 15, only that owner may create in `public`; other roles need `GRANT CREATE ON SCHEMA public`.
  **Seen in:** `shortlink_migrator=C/pg_database_owner` on Neon, where the migrator gets `CREATE` on `public` instead of owning the database.

  The owner's entry lists every letter. It is the same information as Snowflake's `SHOW GRANTS`, packed into one cell.
  **Seen in:** `=c/shortlink` on `template1` (every role may connect) and `shortlink_app=ard/shortlink_migrator` on `links` (insert, select, delete, granted by the owner).

- **Audit logging** — recording who did what, and when. Postgres can log every schema change with `log_statement = 'ddl'` and every login with `log_connections = on`; the `pgaudit` extension gives fuller, structured audit logs. It only names a person if each person has their own login: with one shared password, the log names only the shared role.
  **Seen in:** a managed database's log viewer.

- **Connection pool** — a small set of database connections opened once and lent out to requests, then returned and reused. Opening a connection costs a network round trip, a login and a new server process, so connecting per request is slow; a pool makes it near-free. Each worker has its own pool, so total connections = replicas × workers × pool size, which must stay under the database's limit (`max_connections`, 100 by default) or new connections fail with `too many clients already`.
  **Seen in:** `ConnectionPool(url, min_size=1, max_size=5)` in shortlink-api's `main.py`.

- **Connection pooler (PgBouncer)** — a separate service between the app and Postgres that lets thousands of app connections share a few real database connections. Managed hosts often offer one as a second, "pooled" connection URL.
  **Seen in:** a managed Postgres offering a pooled and a direct connection string.

- **Pooled vs direct connection URL** — managed Postgres hosts often give two addresses for the same database: a pooled one (Neon's has `-pooler` in the host) that goes through PgBouncer, and a direct one straight to Postgres. The app uses the pooled URL, so many app connections share a few real ones. Migrations and admin work use the direct URL, because schema changes and session settings can misbehave when consecutive statements land on different real connections.
  **Seen in:** the app's `DATABASE_URL` using the `-pooler` host, and `MIGRATION_DATABASE_URL` and psql using the direct host.

- **Scale to zero** — a serverless database (Neon's free plan) stops its compute after a few minutes without queries and starts it again on the next connection. It saves cost, but the first query after a pause waits for the wake-up (around half a second), and open idle connections are cut with `terminating connection due to administrator command`. Clients should reconnect and retry.
  **Seen in:** a psql session to Neon dropping after a few idle minutes, then reconnecting with `Attempting reset: Succeeded`.

- **Stale pooled connections** — a pool keeps connections open between requests, but the server can close them behind its back: a serverless database suspending (scale to zero), a restart, a network timeout. The next request then gets a dead connection and fails. `ConnectionPool(..., check=ConnectionPool.check_connection)` makes the pool test each connection with a tiny query before lending it out, and replace it if it is dead, at the cost of one quick round trip.
  **Seen in:** the app's pool in `main.py`, which talks to Neon, a database that drops idle connections when it sleeps.

- **Thread starvation** — every thread is stuck waiting for something that only another thread can free. shortlink-api has 40 threads and 5 database connections: in a burst, 5 requests got a connection while 40 others took every thread to wait for one, so the 5 had no thread left to finish on. Nothing moved until the waiting requests timed out. The cure is to let fewer requests wait than there are threads. Like a restaurant where people waiting for a table fill the kitchen doorway, so no food comes out and no table ever frees up.
  **Seen in:** `MAX_WAITING` in shortlink-api's `main.py`, and the burst test that fails after 10 seconds without it.

- **Load shedding** — when too much work arrives, refusing some at once (`503` with `Retry-After`) instead of letting everyone wait. Those who get in are served quickly, and the rest know right away to come back later. To pick how many may wait, multiply how many you finish per second by the longest wait you accept. Like a "full, try again in 10 minutes" sign instead of a three-hour queue.
  **Seen in:** `max_waiting` on shortlink-api's connection pool, answered with a `503`.

- **Connect, pool and statement timeouts** — three separate waits, each needing its own limit: opening a connection (`connect_timeout`), waiting for a free one from the pool (`timeout`), and running a query (Postgres's `statement_timeout`). Missing one leaves a way to wait forever. Through a pooler in transaction mode, set the query limit inside each transaction (`SET LOCAL`, or `set_config(..., true)`), because a plain `SET` could land on a connection that someone else gets next.
  **Seen in:** `CONNECT_TIMEOUT`, `POOL_TIMEOUT` and `QUERY_TIMEOUT` in shortlink-api's `main.py`.

- **Lock timeout in migrations** — `ALTER TABLE` needs the table to itself, so it waits for running queries to finish, and every new query then waits behind it. One slow query plus one migration can stop the whole app. `lock_timeout` makes the migration give up after a few seconds; since it's one transaction, nothing has changed and you can try again. Like someone holding the lift door for a friend: after a few seconds, let it go.
  **Seen in:** `lock_timeout=5s` in shortlink-api's `migrations/env.py`.

- **Point-in-time restore (PITR)** — instead of nightly copies, the database keeps its write-ahead log (WAL), the record of every change, for a set period (the *restore window*). You can rewind to any second inside that window, for example to just before a bad migration. Past the window, changes are gone unless you also take your own dumps (`pg_dump`) and store them elsewhere.
  **Seen in:** Neon's restore window, set per plan in the project settings.

- **Database branch** — an instant copy of a database at a moment in time, like a git branch for data. It is cheap because it is *copy-on-write*: the branch shares the parent's data and stores only what changes afterwards. Use one to try a risky migration on real data, to give a pull request its own database, or as a restore point before a big change; delete it afterwards.
  **Seen in:** Neon branches, created from the console or by the Neon GitHub integration for each pull request.

- **Index (B-tree)** — a sorted lookup structure kept beside a table, so Postgres can jump to matching rows instead of reading every row (a *sequential scan*). Like a book's index, or a phone book sorted by surname: you open near the right page instead of reading from page one. A *B-tree* is the default kind: a shallow, balanced tree of sorted pages, a few levels deep even for millions of rows, so a lookup touches only a handful of pages. Because it is sorted it serves `=`, `<`, `>`, `BETWEEN` and `ORDER BY`. A multi-column index is sorted by the first column, then the second, so `(key, window_start)` helps `WHERE key = ...` but not `WHERE window_start < ...` on its own; that needs its own index. The cost: every insert and update also updates each index. Snowflake has no indexes like this; it skips whole micro-partitions using min/max metadata instead.

  ```text
                [ m ]                  root: which half?
              /       \
        [ c  g ]      [ r  w ]         branch pages
        /  |  \       /  |  \
     a-b  d-f  h-l  n-q  s-v  x-z      leaf pages → rows
  ```

  **Seen in:** `\d rate_limits`: `rate_limits_pkey PRIMARY KEY, btree (key, window_start)` (a primary key always gets one) and `rate_limits_window_start_idx btree (window_start)` for cleanup (shortlink-api).

- **`count(*)` vs `count(column)`** — `count(*)` counts rows; `count(column)` counts only the rows where that column isn't `NULL`; `count(DISTINCT column)` counts different values. In pandas terms, `len(df)` vs `df["col"].count()`. The `*` doesn't mean "read every column", as it does in `SELECT *`. Like counting the people in a room vs counting the people wearing a hat.
  **Seen in:** comparing the number of links in a restored backup with the original.

- **Metadata** — data *about* data: not the rows themselves, but facts describing them, such as a table's column names and types, a file's size, or the smallest and largest value in a chunk. Like the label on a moving box ("kitchen, plates, fragile"): you know what's inside without opening it.
  **Seen in:** `\d rate_limits` (column names, types, constraints) is metadata about the table, not its rows (shortlink-api).

- **Min/max metadata and pruning** — a database that stores data in big chunks can record, for each chunk and column, the smallest and largest value inside (*min/max metadata*, or a *zone map*). A query for `WHERE event_date = '2026-12-13'` then skips every chunk whose range can't contain that date without reading it: that skipping is *pruning*. Like moving boxes labelled "A–F", "G–M": to find "Kapoor" you open only the G–M box. It works best when similar values sit together (data loaded in date order); if every chunk spans every date, nothing can be skipped. Snowflake does this automatically for its micro-partitions, which is why it needs no indexes, and the query profile shows it as "partitions scanned" vs "partitions total". Postgres's closest equivalent is a *BRIN* index (block range index), which stores min/max per range of table pages: tiny, and good for huge tables appended in time order; a B-tree instead points at individual rows.

  ```text
  chunk 1: event_date 2026-12-01 … 2026-12-05   → skip
  chunk 2: event_date 2026-12-06 … 2026-12-12   → skip
  chunk 3: event_date 2026-12-13 … 2026-12-15   → read
  ```

  **Seen in:** Snowflake query profiles ("Partitions scanned"); a comparison point for the B-tree indexes on `rate_limits` (shortlink-api).

- **Micro-partition (Snowflake)** — the chunk Snowflake stores table data in: roughly 50–500 MB of rows before compression, stored by column, with min/max metadata for each column. Snowflake creates them automatically on every write (`COPY INTO`, `INSERT`, `CREATE TABLE AS`); you never define them. They are *immutable*: `UPDATE`, `DELETE` and `MERGE` write new micro-partitions with the changed rows and retire the old ones, which Time Travel keeps around for a while. Rows land in the order they were loaded, so data loaded day by day prunes well by date for free; a *clustering key* makes Snowflake re-sort rows in the background when that natural order isn't good enough. Like pages of a ledger written in ink: you never erase a page, you write a corrected page and file the old one away.
  **Seen in:** Snowflake's `SYSTEM$CLUSTERING_INFORMATION` and query profiles; a comparison point for Postgres, which stores rows in 8 KB pages and writes a new version of just the changed row (shortlink-api).

- **Schema and `search_path`** — a schema is a named folder for tables inside one database, so `sales.orders` and `archive.orders` can both exist. It works like a schema in Snowflake: database, then schema, then table. New Postgres databases come with one called `public`. When a query says just `links`, Postgres looks through the schemas listed in `search_path`, which includes `public` by default. Separate schemas pay off when several apps or teams share a database; one small app doesn't need them. (Confusingly, "schema" also means the design of your tables, as in *schema migration*.)
  **Seen in:** `public.links`, which the app simply calls `links` (shortlink-api).

- **psql variables (`-v name=value`)** — values passed to psql from outside, so a password or a name isn't typed into the SQL. Write `:'name'` to insert one as a safely quoted string and `:"name"` as a quoted identifier. They work in SQL that is piped in or read from a file, but not inside `-c`.
  **Seen in:** `echo "ALTER ROLE shortlink_backup PASSWORD :'pw';" | psql "$O" -v pw="$P"` (shortlink-api).

- **`ON_ERROR_STOP`** — by default, psql running a script prints an error, carries on with the next statement, and still exits with `0`, which means success. With `-v ON_ERROR_STOP=1` it stops at the first error and exits with `3`. Like a cook who notices the oven is broken: stop there, rather than carry on and serve raw cake.
  **Seen in:** setting the password of shortlink-api's backup role from the terminal.

- **Sequence** — a small counter, separate from any table, that hands out the next number for an identity column. It has to be backed up along with the rows: a restored table whose counter starts at 1 again would hand out ids that are already taken. Like the "now serving" machine at a ticket counter.

  Its `last_value` is the last number ever handed out, while `max(id)` is the highest number still in the table. Delete the newest row and `max(id)` drops, but the sequence doesn't. After a restore, `last_value` should be equal to or higher than `max(id)`.
  **Seen in:** `links_id_seq`, which numbers `links.id` (shortlink-api).

- **Default privileges** — `GRANT ... ON ALL TABLES` covers only the tables that exist at that moment; `ALTER DEFAULT PRIVILEGES` also covers those created later, by the role that ran it. Like cutting an employee keys to every room in the building, plus a standing order to cut one for each new room.
  **Seen in:** the migration that gives `shortlink_backup` read access (shortlink-api).

- **Recovery point objective (RPO)** — how much recent data you accept losing in a disaster, measured in time. It sets how often you back up: weekly backups mean losing up to a week of changes. Like saving a long document: whatever you typed since the last save is what a crash can take.
  **Seen in:** the weekly schedule in `backup.yml` (shortlink-api).

- **Practice restore** — loading a backup into a spare database and comparing it with the original, before you need it for real. A green backup job only proves that a file was made. Like a fire drill: the time to find the locked exit is not during the fire.
  **Seen in:** restoring the first backup into a local database called `restore_test` and comparing row counts, the sequence and the migration version (shortlink-api).

- **Restore beside, not over** — restore into a new, empty database, check it, then point the app at it. The damaged database stays untouched, in case the backup is worse or you need something from it. Like moving house: check that the new place has water and power before you hand back the old keys.
  **Seen in:** the restore steps in shortlink-api's README, which never write to the live database.

- **What `pg_dump` leaves out** — a dump covers one database, but roles belong to the whole server, so they aren't in it. The dump still mentions them ("this table belongs to `shortlink_migrator`"), so create the roles before restoring, or expect `role ... does not exist` errors. `pg_restore --no-owner` skips the ownership commands, and everything belongs to whoever runs the restore. Like shipping furniture with name tags on it: the tags arrive, the people don't.
  **Seen in:** the two harmless errors about Neon's own `neon_superuser` role when restoring locally (shortlink-api).

- **SQLite** — a database that is a single file, with no server to run. Python includes it as `sqlite3`. Good for one program on one machine; for several servers writing at once, use something like Postgres.
  **Seen in:** `sqlite3.connect("ledger.db")`, or `":memory:"` for a temporary one in a test.
  **Read more:** [SQLite: When to use it](https://sqlite.org/whentouse.html)

- **Store money as whole cents** — keep $10.50 as the integer `1050`. Decimal fractions can't be stored exactly in a float: in Python, `0.1 + 0.2` gives `0.30000000000000004`, and small errors add up.
  **Seen in:** a `cents INTEGER` column.
  **Read more:** [Python: Floating-point arithmetic](https://docs.python.org/3/tutorial/floatingpoint.html)

- **Derived value vs stored value** — work a number out from the records (a balance as the sum of payments) instead of saving it separately. A saved copy can drift away from the records; a derived one can't. Save a copy only when working it out becomes too slow.
  **Seen in:** `SELECT SUM(cents) FROM payments WHERE customer = ?`.

- **Query parameters (`?`)** — placeholders in SQL, with the values passed separately. The database treats them only as values, so text from a user can't change the query. Building SQL with an f-string allows that, which is called SQL injection.
  **Seen in:** `db.execute("... WHERE customer = ?", (customer,))`.
  **Read more:** [Python: sqlite3 placeholders](https://docs.python.org/3/library/sqlite3.html#sqlite3-placeholders)

- **`UNIQUE` vs `PRIMARY KEY`** — both refuse duplicates. A primary key also says "this is what identifies the row", and there is only one per table. A `UNIQUE` column still allows several empty (`NULL`) values.
  **Seen in:** an event ID used as the primary key, so a repeated event can't be saved twice.

- **`STRICT` tables (SQLite)** — by default, SQLite lets you store text in an `INTEGER` column. Adding `STRICT` after the column list makes it refuse the wrong type, as most other databases do.
  **Seen in:** `CREATE TABLE payments (...) STRICT`.
  **Read more:** [SQLite: STRICT tables](https://sqlite.org/stricttables.html)

- **Database connection** — the open link a program uses to talk to a database. Queries go through it, and it should be closed at the end.
  **Seen in:** `db = sqlite3.connect("ledger.db")`, then `db.execute(...)`.

- **`:memory:` (SQLite)** — a special name that SQLite recognises. Instead of opening a file, it keeps the database in the computer's memory. Each connection gets its own empty database, which disappears when the connection closes, so tests don't affect each other.
  **Seen in:** `sqlite3.connect(":memory:")` in a doctest.
  **Read more:** [SQLite: In-memory databases](https://sqlite.org/inmemorydb.html)

- **`COALESCE`** — returns the first value that isn't `NULL`. `SUM` of no rows is `NULL`, not 0, so `COALESCE(SUM(cents), 0)` gives 0 for a customer with no payments.
  **Seen in:** a balance query.
  **Read more:** [SQLite: coalesce](https://sqlite.org/lang_corefunc.html#coalesce)

- **`fetchone()`** — returns the next row of a query's result as a tuple, or `None` if there are no more rows. A query for one number still returns a row, so the number is `row[0]`.
  **Seen in:** `db.execute("SELECT COUNT(*) FROM payments").fetchone()[0]`.
  **Read more:** [Python: Cursor.fetchone](https://docs.python.org/3/library/sqlite3.html#sqlite3.Cursor.fetchone)

- **dbt** — a tool that runs SQL files (models) in the right order and tests the results. Each file is one `select`, and dbt creates the table.
  **Seen in:** wiki-spikes, which turns daily files into view spikes.
  **Read more:** [dbt: introduction](https://docs.getdbt.com/docs/introduction)

- **Window function** — a calculation over rows related to the current one, without merging them into one row as `group by` would. The window frame says which related rows to use, such as the previous 31 days.
  **Seen in:** the normal level of each article in wiki-spikes.
  **Read more:** [DuckDB: window functions](https://duckdb.org/docs/stable/sql/functions/window_functions)

- **Median vs mean** — the median is the middle value and the mean is the average. One huge value pulls the mean up, but barely moves the median.
  **Seen in:** wiki-spikes, which uses a 31-day median as an article's normal level.

- **Small-number noise** — ratios and percentages jump easily when the numbers behind them are small: 1 sale to 3 is "up 200%". Set a minimum volume before ranking by ratio.
  **Seen in:** wiki-spikes, where an article needs 10,000 views in a day to be ranked.

- **Floor value** — the smallest value used in place of a missing or tiny one, so that a division always has something sensible to divide by.
  **Seen in:** wiki-spikes, which counts a missing day as 100 views.
