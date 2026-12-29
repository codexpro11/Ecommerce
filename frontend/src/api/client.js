const API_BASE = import.meta.env.VITE_API_BASE || '/api';

/** Product images are on another origin when the API is. */
export const API_IS_REMOTE = /^https?:/.test(API_BASE);

/** The catalogue without image bytes. Older servers only have the full list. */
export async function getProducts() {
  let res = await fetch(`${API_BASE}/storefront/products`);
  if (!res.ok) res = await fetch(`${API_BASE}/products`);
  if (!res.ok) throw new Error('Failed to fetch products');
  return (await res.json()).map(withoutImageData);
}

function withoutImageData(product) {
  const summary = { ...product };
  delete summary.imageData;
  return summary;
}

/** { allTime, recent }, each a list of { productId, unitsSold } with the most sold first. */
export async function getBestSellers() {
  const res = await fetch(`${API_BASE}/storefront/best-sellers`);
  if (!res.ok) throw new Error('Failed to fetch best sellers');
  return res.json();
}

export async function getProductById(id) {
  const res = await fetch(`${API_BASE}/product/${id}`);
  if (!res.ok) throw new Error('Product not found');
  const product = await res.json();
  // The server answers an unknown id with an empty product whose id is -1
  if (product.id < 0) throw new Error('Product not found');
  return withoutImageData(product);
}

export function getProductImageUrl(id) {
  return `${API_BASE}/product/${id}/image`;
}

export async function searchProducts(keyword) {
  const res = await fetch(`${API_BASE}/product/search?keyword=${encodeURIComponent(keyword)}`);
  if (!res.ok) throw new Error('Search failed');
  return (await res.json()).map(withoutImageData);
}

export async function addProduct(product, imageFile) {
  const formData = new FormData();
  formData.append('product', new Blob([JSON.stringify(product)], { type: 'application/json' }));
  if (imageFile) formData.append('imageFile', imageFile);
  const res = await fetch(`${API_BASE}/product`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to add product');
  }
  return res.json();
}

export async function updateProduct(id, product, imageFile) {
  const formData = new FormData();
  formData.append('product', new Blob([JSON.stringify(product)], { type: 'application/json' }));
  if (imageFile) formData.append('imageFile', imageFile);
  const res = await fetch(`${API_BASE}/product/${id}`, {
    method: 'PUT',
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to update product');
  }
  return res.json();
}

export async function getWishlist() {
  const res = await fetch(`${API_BASE}/wishlist/`);
  if (!res.ok) throw new Error('Failed to fetch wishlist');
  return res.json();
}

export async function toggleWishlist(item) {
  const res = await fetch(`${API_BASE}/wishlist/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item),
  });
  if (!res.ok) throw new Error('Wishlist update failed');
  return res.text(); // 'added' or 'removed'
}

// ——— Payments (use payForOrder in payments.js, which drives these) ———
async function paymentRequest(path, options) {
  const res = await fetch(`${API_BASE}/payments${path}`, options);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || 'Payment request failed. Please try again.');
  }
  return res.json();
}

function postPayment(path, body) {
  return paymentRequest(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function startPayment(orderRequest) {
  return postPayment('/checkout', orderRequest);
}

export function verifyPayment(result) {
  return postPayment('/verify', result);
}

export function getPaymentStatus(orderId) {
  return paymentRequest(`/${encodeURIComponent(orderId)}`);
}

export async function getAllOrders() {
  const res = await fetch(`${API_BASE}/orders`);
  if (!res.ok) throw new Error('Failed to fetch orders');
  return res.json();
}

/** One order, or null if the number and email do not match an order. */
export async function lookUpOrder(orderId, email) {
  const res = await fetch(`${API_BASE}/storefront/orders/lookup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, email }),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('We could not look up that order. Please try again.');
  return res.json();
}

export async function subscribeToNewsletter(email) {
  const res = await fetch(`${API_BASE}/storefront/newsletter`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (res.status === 400) throw new Error('Check the email address and try again.');
  if (!res.ok) throw new Error('We could not sign you up. Please try again.');
}

// ——— Chatbot ———
export async function askChat(message) {
  const res = await fetch(`${API_BASE}/chat/ask?message=${encodeURIComponent(message)}`);
  if (!res.ok) throw new Error('Chat request failed');
  return res.text();
}

// ——— AI description generation ———
export async function generateDescription(productName, category) {
  const params = new URLSearchParams({ productName: productName || '', category: category || '' });
  const res = await fetch(`${API_BASE}/product/generate-description?${params}`, { method: 'POST' });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to generate description');
  }
  return res.text();
}

// ——— AI image generation (returns image blob) ———
export async function generateImage(productName, description, category) {
  const params = new URLSearchParams({
    productName: productName || '',
    description: description || '',
    category: category || '',
  });
  const res = await fetch(`${API_BASE}/product/generate-image?${params}`, { method: 'POST' });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to generate image');
  }
  return res.blob();
}
