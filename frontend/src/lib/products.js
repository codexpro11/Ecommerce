const LOW_STOCK = 5;
const TONES = ['sage', 'sky', 'blush', 'marigold', 'stone'];

/** The server refuses an order for a product with no stock figure, so that counts as none. */
export const stockOf = (product) => (product?.productAvailable === false ? 0 : Math.max(0, product?.stockQuantity ?? 0));

export const isBuyable = (product) => stockOf(product) > 0;

/** { label, level } where level is 'out', 'low' or 'ok'. */
export function stockStatus(product) {
  const stock = stockOf(product);
  if (product?.productAvailable === false) return { label: 'Not on sale right now', level: 'out' };
  if (stock === 0) return { label: 'Sold out', level: 'out' };
  if (stock <= LOW_STOCK) return { label: `Only ${stock} left`, level: 'low' };
  return { label: 'In stock', level: 'ok' };
}

/** Percentage off, for products that carry a higher `originalPrice`. Otherwise null. */
export function discountOf(product) {
  const { price, originalPrice } = product ?? {};
  return originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : null;
}

export const categoryKey = (category) => (category ?? '').trim().toLowerCase();

const titleCase = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** Categories in the catalogue, biggest first: { key, name, count, tone, cover }. */
export function categoriesOf(products) {
  const byKey = new Map();
  for (const product of products) {
    const key = categoryKey(product.category);
    if (!key) continue;
    const entry = byKey.get(key) ?? { key, name: titleCase(product.category.trim()), count: 0, cover: null };
    entry.count += 1;
    if (product.imageName && (!entry.cover || (!isBuyable(entry.cover) && isBuyable(product)))) entry.cover = product;
    byKey.set(key, entry);
  }
  const sorted = [...byKey.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return sorted.map((category, i) => ({ ...category, tone: TONES[i % TONES.length] }));
}

export const SORTS = {
  featured: { label: 'Featured' },
  newest: { label: 'Newest', compare: (a, b) => b.id - a.id },
  'price-asc': { label: 'Price: low to high', compare: (a, b) => a.price - b.price },
  'price-desc': { label: 'Price: high to low', compare: (a, b) => b.price - a.price },
  name: { label: 'Name', compare: (a, b) => (a.productName ?? '').localeCompare(b.productName ?? '') },
};

export const newestFirst = (products) => [...products].sort(SORTS.newest.compare);

export function matchesText(product, text) {
  const haystack = [product.productName, product.brand, product.category, product.description].join(' ').toLowerCase();
  return text.toLowerCase().split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
}

/** Products like this one: the same category first, then the rest of the shop. */
export function relatedTo(product, products, count) {
  const others = products.filter((p) => p.id !== product.id && isBuyable(p));
  const same = others.filter((p) => categoryKey(p.category) === categoryKey(product.category));
  return [...same, ...others.filter((p) => !same.includes(p))].slice(0, count);
}

export const toCartItem = (product, quantity = 1) => ({
  productId: product.id,
  productName: product.productName,
  price: product.price,
  quantity,
});
