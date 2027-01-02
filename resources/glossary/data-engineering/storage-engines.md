# Storage engines

How databases lay data out in memory and on disk: LSM trees, logs, versions and deletes.

- **LSM tree (log-structured merge tree)** — a storage design that turns every write into a fast in-memory insert plus an append to a log, and later writes the data to disk in large sorted batches that get merged in the background. Writes are cheap; reads may have to check several places. Used by RocksDB, LevelDB, Cassandra and ScyllaDB. The opposite design is a B-tree, which updates pages in place.
  **Seen in:** Strata's write path.

- **Memtable** — the in-memory, sorted buffer that receives every new write in an LSM tree. When it grows past a size limit it is frozen and written to disk as a sorted file, and a new empty memtable takes its place.
  **Seen in:** Strata's `internal/memtable/`.

- **Skiplist** — a sorted linked list with extra "express lane" pointers on randomly chosen nodes, so search, insert and delete take O(log n) on average without the rebalancing a balanced tree needs. LevelDB and RocksDB use it for their memtables.
  **Seen in:** Strata's memtable.

- **Sentinel node** — a dummy node at the start of a linked structure that holds no data and always exists, so inserting at the front needs no special case. A skiplist's head is a sentinel as tall as the tallest allowed node.
  **Seen in:** Strata's skiplist head.

- **Sequence number** — a counter that goes up by one on every write, giving every version of every key a total order, even for two writes in the same millisecond.
  **Seen in:** Strata's internal keys.

- **Internal key** — the key a storage engine actually stores: the user's key plus a sequence number and a kind (put or delete). Sorting by user key ascending, then sequence number descending, puts the newest version first.
  **Seen in:** Strata's memtable ordering.

- **Tombstone** — a marker recording that a key was deleted. Log-structured stores can't remove old values in place, so the tombstone shadows older copies until compaction drops both. A read that finds a tombstone must stop and report "deleted", or the deleted value comes back.
  **Seen in:** Strata's `Delete`.

- **MVCC (multi-version concurrency control)** — keeping several versions of a value, each tagged with when it was written, so a reader sees a consistent snapshot while writers keep going. Postgres uses it too: an `UPDATE` writes a new row version, and `VACUUM` removes ones no transaction can still see.
  **Seen in:** Strata's `Get(key, seq)`.

- **Object storage** — a service that keeps whole files in named containers called buckets. Each file has a key, which is its full name, and saving to the same key replaces the file. Amazon S3 is the best known, and many others accept the same requests.
  **Seen in:** wiki-spikes, which keeps one Parquet file per day in Cloudflare R2.
  **Read more:** [Cloudflare: R2](https://developers.cloudflare.com/r2/)

- **Retention and lifecycle rules** — retention is how long data is kept. A lifecycle rule is a bucket setting that deletes files at that age, with no code to run. Keep enough for the job plus some margin, and check that anything deleted could be made again.
  **Seen in:** wiki-spikes, which keeps 60 days for a baseline that needs 31.
  **Read more:** [Cloudflare: object lifecycles](https://developers.cloudflare.com/r2/buckets/object-lifecycles/)
