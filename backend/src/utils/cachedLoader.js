/**
 * Wrap an expensive async loader with a single in-memory cached value.
 *
 * - The first caller waits for the load; concurrent callers share that load.
 * - A value older than `ttlMs`, or one that was invalidated, is still returned
 *   immediately while one background refresh runs (stale-while-revalidate),
 *   so no request pays for the reload once the cache is warm.
 * - A failed refresh keeps serving the previous value; a failed first load
 *   rejects so the caller can report the error.
 *
 * The cache lives in this process only. With several API processes each keeps
 * its own copy, so data can differ between them for up to `ttlMs`.
 *
 * @template T
 * @param {object} options
 * @param {() => Promise<T>} options.load Produces a fresh value.
 * @param {number} options.ttlMs How long a value is considered fresh.
 * @param {string} [options.name] Label used when logging a failed refresh.
 * @returns {{ get: () => Promise<T>, invalidate: () => void, warm: () => Promise<void> }}
 */
function createCachedLoader({ load, ttlMs, name = "cache" }) {
  let value;
  let hasValue = false;
  let loadedAt = 0;
  let pending = null;
  // Bumped by invalidate() so a load that was already running is followed by
  // another one.
  let generation = 0;

  function refresh() {
    if (pending) return pending;
    const startedGeneration = generation;
    pending = Promise.resolve()
      .then(load)
      .then((fresh) => {
        value = fresh;
        hasValue = true;
        loadedAt = Date.now();
        return fresh;
      })
      .finally(() => {
        pending = null;
        // Invalidated while loading: the result may predate the change.
        if (startedGeneration !== generation) refreshInBackground();
      });
    return pending;
  }

  function refreshInBackground() {
    refresh().catch((error) =>
      console.error(`Could not refresh ${name}; serving the previous copy:`, error.message),
    );
  }

  async function get() {
    if (!hasValue) return refresh();
    if (Date.now() - loadedAt >= ttlMs) refreshInBackground();
    return value;
  }

  /**
   * Call after the underlying data changed. A reload starts right away; until
   * it finishes, `get` keeps returning the previous value rather than making
   * a visitor wait.
   */
  function invalidate() {
    generation += 1;
    if (hasValue || pending) refreshInBackground();
  }

  /** Load the value ahead of the first request. Never rejects. */
  async function warm() {
    try {
      await refresh();
    } catch (error) {
      console.error(`Could not warm ${name}:`, error.message);
    }
  }

  return { get, invalidate, warm };
}

module.exports = { createCachedLoader };
