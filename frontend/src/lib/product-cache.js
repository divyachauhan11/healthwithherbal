const sameValue = (left, right) =>
  left === right ||
  (typeof left === "object" && left !== null && right !== null && JSON.stringify(left) === JSON.stringify(right));

/**
 * Keep recent page results plus products needed by the homepage/cart/wishlist.
 *
 * A product that arrives again with nothing changed keeps its existing
 * object, so the page showing it is not re-rendered or reset for no reason.
 * A summary (no description) never removes fields a full record supplied.
 */
export function mergeProductCache(current, incoming, pinned = new Set(), limit = 300) {
  const map = new Map(current.map((p) => [String(p._id || p.id), p]));
  for (const product of incoming) {
    const key = String(product._id || product.id);
    const existing = map.get(key);
    const unchanged = existing && Object.keys(product).every((field) => sameValue(existing[field], product[field]));
    const merged = unchanged ? existing : { ...existing, ...product };
    map.delete(key);
    map.set(key, merged);
  }
  const recent = [...map.values()];
  const retained = new Set(recent.slice(-limit).map((p) => String(p._id || p.id)));
  return recent.filter((p) => retained.has(String(p._id || p.id)) || pinned.has(String(p.id)) || pinned.has(String(p._id)));
}
