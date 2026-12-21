/** Keep recent page results plus products needed by the homepage/cart/wishlist. */
export function mergeProductCache(current, incoming, pinned = new Set(), limit = 300) {
  const map = new Map(current.map((p) => [String(p._id || p.id), p]));
  for (const product of incoming) {
    const key = String(product._id || product.id);
    const merged = { ...map.get(key), ...product };
    map.delete(key);
    map.set(key, merged);
  }
  const recent = [...map.values()];
  const retained = new Set(recent.slice(-limit).map((p) => String(p._id || p.id)));
  return recent.filter((p) => retained.has(String(p._id || p.id)) || pinned.has(String(p.id)) || pinned.has(String(p._id)));
}
