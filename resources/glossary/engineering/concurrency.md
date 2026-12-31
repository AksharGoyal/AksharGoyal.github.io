# Concurrency

Running work at the same time safely: races, locks and their trade-offs.

- **Data race** — two threads or goroutines touch the same memory at the same time and at least one of them writes. The result depends on timing: a reader can see a half-updated structure or crash. Go's `-race` flag detects races while tests run. Python's GIL hides many races inside one process, but not all of them, and not across processes.
  **Seen in:** Strata's memtable lock.

- **Mutex** — a lock that lets only one thread at a time run the code between lock and unlock; everything else that wants it waits.
  **Seen in:** Strata's `Memtable`.

- **Readers-writer lock (RWMutex)** — a lock with two modes: many readers may hold it together, but a writer holds it alone. It suits data that is read far more often than written. The cost: a steady stream of readers can delay a writer.
  **Seen in:** Strata's `Memtable.mu`.

- **Event loop** — runs many jobs in one thread by switching to another whenever one is waiting, for example on the network. It suits work that is mostly waiting; heavy computation blocks every other job.
  **Seen in:** `asyncio.run()` in Python, and Node.js.

- **Task (asyncio)** — a job the event loop runs alongside others. Keep a reference to each one: the loop itself holds only a weak reference, and you can't wait for tasks you have lost track of.
  **Seen in:** the note under `asyncio.create_task` in the Python documentation.

- **Background thread and `daemon=True`** — a thread runs a function while the rest of the program carries on, which suits a call that never returns, such as a server's `serve_forever()`. A *daemon* thread doesn't keep the program alive: Python exits without waiting for it.
  **Seen in:** `threading.Thread(target=server.serve_forever, daemon=True).start()` in a test fixture.

- **Subprocess** — another program started from your code, with its own memory. Killing it doesn't affect the program that started it, so a test can crash a worker and carry on.
  **Seen in:** `subprocess.Popen([sys.executable, "-m", "package.module"])`, then `.kill()` or `.terminate()`.

- **Orphan process** — a process still running after the program that started it has stopped. A program should stop the processes it started before it exits.
  **Seen in:** a worker left running because the app that started it was stopped first.
