# Concurrency

Running work at the same time safely: races, locks and their trade-offs.

- **Data race** — two threads or goroutines touch the same memory at the same time and at least one of them writes. The result depends on timing: a reader can see a half-updated structure or crash. Go's `-race` flag detects races while tests run. Python's GIL hides many races inside one process, but not all of them, and not across processes.
  **Seen in:** Strata's memtable lock.

- **Mutex** — a lock that lets only one thread at a time run the code between lock and unlock; everything else that wants it waits.
  **Seen in:** Strata's `Memtable`.

- **Readers-writer lock (RWMutex)** — a lock with two modes: many readers may hold it together, but a writer holds it alone. It suits data that is read far more often than written. The cost: a steady stream of readers can delay a writer.
  **Seen in:** Strata's `Memtable.mu`.
