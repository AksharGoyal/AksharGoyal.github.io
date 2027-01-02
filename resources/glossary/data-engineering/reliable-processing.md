# Reliable processing

Patterns for processing messages and data correctly when things fail: delivery guarantees, retries, dead letters and backfills.

- **At-most-once, at-least-once, exactly-once** — delivery guarantees. At-most-once may lose a message. At-least-once never loses one but may deliver it twice. True exactly-once is very hard across a network, so systems usually pair at-least-once delivery with idempotent handling to get an exactly-once effect.
  **Seen in:** the delivery and acknowledgement documentation of RabbitMQ and Kafka.

- **Idempotent consumer** — a message handler that is safe to run twice on the same message, for example by recording processed message ids or by writing with an upsert instead of an insert.
  **Seen in:** a `INSERT ... ON CONFLICT DO UPDATE` statement in Postgres.

- **Event ID** — a unique ID given to an event once, when it is created. It names the event, not the delivery attempt, so every resend carries the same one and the receiver can skip repeats.
  **Seen in:** the `webhook-id` header in the Standard Webhooks specification.

- **Transient vs permanent failure** — a transient failure may pass, so a retry can succeed (a timeout, a `503`). A permanent one fails the same way every time, so retrying wastes work (most `400` responses). The two can look alike from outside, so even transient failures need a retry limit.
  **Seen in:** the `Retry-After` header, which a server can send with a `503` to say when to try again.

- **Retry with exponential backoff and jitter** — wait longer after each failure (1 s, 2 s, 4 s...) and add a random amount, so many clients that failed together don't all retry at the same instant (a thundering herd).
  **Seen in:** the retry settings in most cloud SDKs.

- **Which HTTP failures to retry** — retry when a later attempt could succeed: no connection, a timeout, `408 Request Timeout`, `429 Too Many Requests` or a `5xx`. Most other `4xx` replies mean the request itself is wrong, so sending it again won't help.
  **Seen in:** a webhook sender that retries a `503` but gives up on a `422`.

- **Connection refused vs timeout** — a refused connection fails at once, because the machine answers that nothing is listening. A timeout means no answer at all, so the caller waits the full limit and holds its resources for that long. A slow receiver can therefore hurt a sender more than one that is off.
  **Seen in:** `httpx.ConnectError` compared with `httpx.ReadTimeout`.

- **Thundering herd (retry storm)** — many waiting clients or messages all retry at the same moment, often just as a service recovers, and knock it over again. Longer waits spread the load out, and jitter stops retries from lining up.
  **Seen in:** 1,000 failed webhooks each retrying every second.

- **Wait queue (delayed retry)** — a queue with no consumers, used as a timer. A failed message sits there until it expires, and the broker then moves it back to the main queue. No worker is held up while it waits.
  **Seen in:** RabbitMQ's `x-message-ttl` and `x-dead-letter-exchange` queue arguments used together.

- **One wait queue per delay** — RabbitMQ expires messages only from the front of a queue, so a short wait stuck behind a long one is late. Giving each delay its own queue avoids that.
  **Seen in:** separate 10-second, 1-minute and 10-minute retry queues.

- **Attempt count in the message** — store how many times a message has been tried in its own header, not in the consumer's memory. The consumer may restart, or another one may pick up the next try.
  **Seen in:** an `attempt` header on a retried RabbitMQ message.

- **Jitter doesn't work inside a first-in, first-out wait queue** — RabbitMQ expires messages only from the front, so a message with a short random wait is held up by a longer one ahead of it, and most still leave together. Use several queues with different waits, or limit how fast consumers work.
  **Seen in:** random per-message `expiration` values on a RabbitMQ classic queue.

- **Publish the copy, then ack the original** — the safe order for moving a message between queues. A crash in between causes a duplicate, which an idempotent consumer can handle; the opposite order can lose the message.
  **Seen in:** a worker moving a failed message to a retry queue.

- **Dead-letter queue (DLQ)** — a side queue for messages that keep failing. It stops one bad message from blocking the rest, and keeps the message for a human to inspect.
  **Seen in:** the `x-dead-letter-exchange` argument in RabbitMQ.

- **Circuit breaker** — after repeated failures calling a dependency, stop calling it for a while and fail fast, then try again carefully. It protects both your service and the struggling one.
  **Seen in:** libraries such as resilience4j and pybreaker.

- **Transactional outbox** — write the business change and the "event to send" in the same database transaction, and let a separate process publish the events. It avoids the case where the database commit succeeds but the message is never sent.
  **Seen in:** an `outbox` table next to an `orders` table.

- **Backfill** — re-running a pipeline over past data, after a bug fix or schema change. It is only safe when each run is idempotent, so reruns replace data instead of duplicating it.
  **Seen in:** the date-range arguments of Airflow's `backfill` command.

- **Write-ahead log (WAL)** — write each change to an append-only log before applying it, so a crash can replay the log and recover. Databases and queues rely on it.
  **Seen in:** the `pg_wal` directory of a Postgres server.

- **Reply success to a repeat** — a receiver that has already handled an event should still answer 200. An error would make the sender retry something that needs no more work.
  **Seen in:** a payments webhook that returns 200 with `"status": "repeat"`.

- **Write, then rename** — save a file under a temporary name and give it the real name only once it is complete and checked. If the program stops halfway, later steps never mistake the partial file for a finished one.
  **Seen in:** the `.part` file in wiki-spikes's download step.
  **Read more:** [Python: Path.replace](https://docs.python.org/3/library/pathlib.html#pathlib.Path.replace)

- **Baseline** — the normal level that a new value is compared with, to tell whether it is unusual.
  **Seen in:** wiki-spikes comparing an article's views with its median over the previous 31 days.

- **Raw vs derived data** — raw data is what the source gave you; derived data is what you made from it. If the source keeps its own copy, a pipeline can delete the raw file and store only the smaller derived one, then download again if it ever needs to rebuild.
  **Seen in:** wiki-spikes, which keeps cleaned daily files, not Wikimedia's originals.

- **Whole weeks in a baseline** — when a value depends on the weekday, compare against 7, 14 or 28 days. Each weekday then appears equally often, so none counts extra.
  **Seen in:** wiki-spikes, which weighed 28 days against 31 and chose the longer history.

- **Quarantine** — setting bad rows aside with a reason, instead of dropping them silently or stopping at the first one.
  **Seen in:** `add_reason` in wiki-spikes.

- **Failure threshold** — the share of bad rows that stops a run. A few are expected in any large file; many suggest the file or its format has changed.
  **Seen in:** the 1% limit in wiki-spikes.

- **Catch-up run** — a scheduled run that looks for every recent period still missing, instead of only doing the latest one. A skipped or failed run is repaired by the next one.
  **Seen in:** `find_missing_days` in wiki-spikes.

- **Grace period** — how long something may be late before it counts as a problem. Without one, a normal delay raises an alarm, and people learn to ignore alarms.
  **Seen in:** wiki-spikes, which skips a file that is a few hours late and fails once it is 48 hours late.
