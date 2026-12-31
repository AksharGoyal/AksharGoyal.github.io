# Message queues

Passing work between services through a broker: delivery, acknowledgement, flow control and backlogs.

- **Message queue** — a broker that holds messages from producers until consumers process them. It decouples the two sides so a slow consumer doesn't block a producer.
  **Seen in:** the RabbitMQ management UI, which lists queues with their ready and unacknowledged message counts.

- **Connection vs channel (AMQP)** — a connection is the network link to the broker and is slow to open. A channel is a lightweight lane inside it where publishing and consuming happen. Applications keep one long-lived connection and open channels on it.
  **Seen in:** the "Connections" and "Channels" tabs in the RabbitMQ management UI.

- **Polling vs push delivery** — with polling a consumer asks the queue for a message in a loop and wastes work when it is empty. With push delivery (`basic.consume` in AMQP) the broker sends messages as they arrive, so latency drops and nothing sits idle.
  **Seen in:** the RabbitMQ tutorials, which recommend consuming over repeated `basic.get`.

- **Acknowledgement (ack)** — the consumer's confirmation that a message was processed. Unacknowledged messages are redelivered if the consumer dies. With auto-ack the broker treats delivery as success, which removes any protection.
  **Seen in:** the "Unacked" column in the RabbitMQ management UI.

- **Reject vs nack** — two ways for a consumer to say it could not process a message. `reject` covers one message; `nack`, a RabbitMQ addition, can cover many at once. Both can requeue the message, or drop it (or dead-letter it, if that is set up).
  **Seen in:** `basic.reject` and `basic.nack` in the RabbitMQ documentation.

- **Requeue hot loop** — a failing message that is requeued straight away comes back at once and fails again, as fast as the consumer can run. Retry after a delay and with a limit instead.
  **Seen in:** a consumer that calls `nack` with `requeue=True` on a message it can never process.

- **Publisher confirm** — the broker's reply to a producer that it has taken responsibility for a message. An ack covers the step from broker to consumer; a confirm covers the step from producer to broker. Without it, a message lost on the way in goes unnoticed.
  **Seen in:** the RabbitMQ documentation on consumer acknowledgements and publisher confirms.

- **Durable queue vs persistent message** — a durable queue still exists after the broker restarts. Its messages survive only if each one was also published as persistent. Both rely on the broker's disk, so a container also needs a volume to keep them when it is replaced.
  **Seen in:** the "Delivery mode" field when publishing from the RabbitMQ management UI.

- **Exchange and routing key** — in RabbitMQ, a publisher sends a message to an *exchange* with a *routing key*, and the exchange decides which queues get it. The *default exchange*, whose name is an empty string, sends the message to the queue with the same name as the routing key.
  **Seen in:** `default_exchange.publish(message, routing_key="events")`; `x-dead-letter-exchange` set to `""`.

- **Queue arguments are fixed** — settings such as `x-message-ttl` are chosen when a queue is created. Declaring it again with different values fails with `PRECONDITION_FAILED`, so a change means a new queue. Putting the value in the name avoids the clash.
  **Seen in:** queue names such as `events.wait.10s`.

- **RabbitMQ dashboard labels (`D`, `TTL`, `DLX`, `DLK`, `Args`)** — durable, messages expire, dead-letter exchange, dead-letter routing key, and extra arguments. `DLX` marks a queue that sends messages elsewhere when they expire or are rejected, not the queue that receives them.
  **Seen in:** the "Features" column in the RabbitMQ management page.

- **Classic vs quorum queue** — a RabbitMQ *classic* queue lives on one server. A *quorum* queue keeps copies on several, so it survives losing one of them, at the cost of more disk and network use.
  **Seen in:** `x-queue-type` in the output of `rabbitmqctl list_queues name arguments`.

- **Stuck unacknowledged message** — if a consumer's handler raises an error before it acks or rejects, the message stays assigned to that consumer and uses up a prefetch place. Enough of them stop the consumer completely, although it still looks connected.
  **Seen in:** an "Unacked" count in RabbitMQ that equals the prefetch limit and never goes down.

- **Transient queue** — a queue that disappears when the broker restarts, the opposite of durable. RabbitMQ 4 refuses to create one by default unless it is *exclusive*, meaning it belongs to a single connection.
  **Seen in:** the error ``Feature `transient_nonexcl_queues` is deprecated`` after declaring a queue with `durable=False`.

- **Redelivered flag** — set by the broker on a message it has handed out before without getting an ack. It is a hint that the work may already have been done, not proof.
  **Seen in:** the "Redelivered" field under "Get messages" in the RabbitMQ management UI.

- **Prefetch** — the maximum number of unacknowledged messages a broker sends a consumer at once. Too low starves the consumer, too high floods its memory. Tune it to the cost of one message.
  **Seen in:** the "prefetch count" setting in a RabbitMQ client library.

- **Backpressure** — a mechanism that slows a sender when the receiver is overloaded. Acknowledgements plus a prefetch limit give a queue consumer backpressure.
  **Seen in:** TCP flow control, and streams in Node.js.

- **Message TTL (expiry)** — a lifetime after which the broker drops a message that has not been consumed. It stops stale work from piling up, and can be set per message or per queue.
  **Seen in:** the RabbitMQ documentation on time-to-live and expiration.

- **Backlog** — messages waiting in a queue. A backlog that keeps growing means messages arrive faster than they are processed. Age of the oldest message shows the damage better than the count alone.
  **Seen in:** the "Ready" graph in the RabbitMQ management UI.

- **Percentiles (p50, p95, p99)** — sort all measurements: p95 is the value that 95% of them are below. p50 is the median. Response times are usually reported this way, because an average hides the slowest requests.
  **Seen in:** Python's `statistics.quantiles(values, n=100)`.

- **Average polling delay is half the interval** — a message arrives at a random moment in the sleep, so its wait is anything from zero to the full interval, equally likely. The average of that range is the middle: polling every second adds about 500 ms.
  **Seen in:** a measured median of 539 ms with a 1-second interval.

- **The polling trade-off** — a long interval makes messages late; a short one wastes requests on empty replies, and the waste grows with every consumer added. Push avoids the choice: the broker sends a message when there is one, and nothing when there isn't.
  **Seen in:** choosing between `basic.get` (polling) and `basic.consume` (push) in RabbitMQ.

- **Estimating consumer throughput** — messages in progress divided by the time each one takes. With a prefetch of 5 and 100 ms per message, that is 5 / 0.1 = 50 per second. It is an upper limit: it holds only while the work is mostly waiting, and while the receiver can handle that many at once.
  **Seen in:** choosing a prefetch limit for a worker that makes HTTP requests.

- **Exclusive queue** — a private, temporary queue: only the connection that declared it can use it, and the broker deletes it when that connection closes. Declared without a name, it gets a random one from RabbitMQ, so two runs never clash.
  **Seen in:** `channel.declare_queue(exclusive=True)` in a load test.

- **Fanout vs competing consumers** — two consumers on one queue share the messages, so each message goes to only one of them. If both need every message, give each its own queue and send a copy to both, which is called fanout.
  **Seen in:** comparing two kinds of consumer on exactly the same messages.
