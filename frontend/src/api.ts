import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;
const TOKEN_KEY = "divine_token";
const USER_KEY = "divine_user";

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setAuth(token: string, user: any) {
  await AsyncStorage.setItem(TOKEN_KEY, token);
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function getStoredUser(): Promise<any | null> {
  const u = await AsyncStorage.getItem(USER_KEY);
  return u ? JSON.parse(u) : null;
}

export async function clearAuth() {
  await AsyncStorage.removeItem(TOKEN_KEY);
  await AsyncStorage.removeItem(USER_KEY);
}

async function request(
  path: string,
  opts: { method?: string; body?: any; auth?: boolean } = {}
) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.auth) {
    const t = await getToken();
    if (t) headers.Authorization = `Bearer ${t}`;
  }
  const res = await fetch(`${BASE}/api${path}`, {
    method: opts.method || "GET",
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new Error(data?.detail || `Request failed: ${res.status}`);
  }
  return data;
}

export const api = {
  signup: (b: any) => request("/auth/signup", { method: "POST", body: b }),
  login: (b: any) => request("/auth/login", { method: "POST", body: b }),
  me: () => request("/auth/me", { auth: true }),
  categories: () => request("/categories"),
  products: (params: Record<string, any> = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") q.append(k, String(v));
    });
    const qs = q.toString();
    return request(`/products${qs ? `?${qs}` : ""}`);
  },
  product: (id: string) => request(`/products/${id}`),
  quoteOfDay: () => request("/spiritual/quote-of-day"),
  deities: () => request("/spiritual/deities"),
  videos: () => request("/spiritual/videos"),
  cart: () => request("/cart", { auth: true }),
  addToCart: (product_id: string, quantity = 1) =>
    request("/cart/add", { method: "POST", body: { product_id, quantity }, auth: true }),
  updateCart: (product_id: string, quantity: number) =>
    request(`/cart/${product_id}`, { method: "PUT", body: { quantity }, auth: true }),
  removeFromCart: (product_id: string) =>
    request(`/cart/${product_id}`, { method: "DELETE", auth: true }),
  wishlist: () => request("/wishlist", { auth: true }),
  addWishlist: (id: string) =>
    request(`/wishlist/${id}`, { method: "POST", auth: true }),
  removeWishlist: (id: string) =>
    request(`/wishlist/${id}`, { method: "DELETE", auth: true }),
  addresses: () => request("/addresses", { auth: true }),
  addAddress: (a: any) => request("/addresses", { method: "POST", body: a, auth: true }),
  delAddress: (id: string) =>
    request(`/addresses/${id}`, { method: "DELETE", auth: true }),
  checkout: (b: any) => request("/checkout", { method: "POST", body: b, auth: true }),
  orders: () => request("/orders", { auth: true }),
  order: (id: string) => request(`/orders/${id}`, { auth: true }),
  invoiceUrl: async (id: string) => {
    const t = await getToken();
    return { url: `${BASE}/api/orders/${id}/invoice`, token: t };
  },
  // Reviews
  reviews: (productId: string) => request(`/products/${productId}/reviews`),
  addReview: (productId: string, body: { rating: number; comment: string }) =>
    request(`/products/${productId}/reviews`, { method: "POST", body, auth: true }),
  // Loyalty
  loyalty: () => request("/loyalty", { auth: true }),
  // Google Auth
  googleAuth: (session_token: string) =>
    request("/auth/google", { method: "POST", body: { session_token } }),
  // Admin
  adminStats: () => request("/admin/stats", { auth: true }),
  adminOrders: () => request("/admin/orders", { auth: true }),
  adminUpdateOrder: (id: string, status: string) =>
    request(`/admin/orders/${id}/status`, { method: "PUT", body: { status }, auth: true }),
  adminCreateProduct: (b: any) =>
    request("/admin/products", { method: "POST", body: b, auth: true }),
  adminUpdateProduct: (id: string, b: any) =>
    request(`/admin/products/${id}`, { method: "PUT", body: b, auth: true }),
  adminDeleteProduct: (id: string) =>
    request(`/admin/products/${id}`, { method: "DELETE", auth: true }),
  adminAddQuote: (text: string, author: string) =>
    request("/admin/quotes", { method: "POST", body: { text, author }, auth: true }),
};
