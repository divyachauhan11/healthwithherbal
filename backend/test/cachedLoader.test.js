const test = require("node:test");
const assert = require("node:assert/strict");
const { createCachedLoader } = require("../src/utils/cachedLoader");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A loader that returns 1, 2, 3... and takes `delayMs` each time. */
function countingLoader(delayMs = 10) {
  const state = { calls: 0, fail: false };
  state.load = async () => {
    await sleep(delayMs);
    if (state.fail) throw new Error("load failed");
    state.calls += 1;
    return state.calls;
  };
  return state;
}

test("concurrent first requests share one load", async () => {
  const loader = countingLoader();
  const cache = createCachedLoader({ load: loader.load, ttlMs: 1000 });
  assert.deepEqual(await Promise.all([cache.get(), cache.get(), cache.get()]), [1, 1, 1]);
  assert.equal(loader.calls, 1);
});

test("an expired value is served while it refreshes in the background", async () => {
  const loader = countingLoader();
  const cache = createCachedLoader({ load: loader.load, ttlMs: 30 });
  assert.equal(await cache.get(), 1);
  await sleep(40);
  assert.equal(await cache.get(), 1, "stale value returned immediately");
  await sleep(30);
  assert.equal(await cache.get(), 2, "refreshed value available afterwards");
});

test("invalidate reloads at once, and is not lost while a load is running", async () => {
  const loader = countingLoader(20);
  const cache = createCachedLoader({ load: loader.load, ttlMs: 10000 });
  await cache.get();
  cache.invalidate();
  assert.equal(await cache.get(), 1, "previous value served during the reload");
  await sleep(10);
  cache.invalidate(); // arrives while load #2 is still running
  await sleep(60);
  assert.equal(await cache.get(), 3, "a further load ran after the one that was in flight");
});

test("a failed refresh keeps the previous value; a failed first load rejects", async (t) => {
  t.mock.method(console, "error", () => {});
  const loader = countingLoader();
  const cache = createCachedLoader({ load: loader.load, ttlMs: 20 });
  await cache.get();
  loader.fail = true;
  await sleep(30);
  assert.equal(await cache.get(), 1);
  await sleep(30);
  assert.equal(await cache.get(), 1);

  const broken = createCachedLoader({ load: async () => { throw new Error("down"); }, ttlMs: 20 });
  await assert.rejects(broken.get(), /down/);
  await broken.warm(); // never rejects
});
