import { createHmac } from "node:crypto";

export const BOOK_PRODUCTS = {
  "book-1": { id: "book-1", title: "Real Korean · Book 1: Foundations", price: "4.99", books: [1] },
  "book-2": { id: "book-2", title: "Real Korean · Book 2: Building", price: "4.99", books: [2] },
  "book-3": { id: "book-3", title: "Real Korean · Book 3: Flowing", price: "4.99", books: [3] },
  "book-4": { id: "book-4", title: "Real Korean · Book 4: Nuance", price: "4.99", books: [4] },
  "book-5": { id: "book-5", title: "Real Korean · Book 5: Fluent", price: "4.99", books: [5] },
  bundle: { id: "bundle", title: "Real Korean · Complete Series (Books 1–5)", price: "20.00", books: [1, 2, 3, 4, 5] },
};

export const BOOK_FILES = {
  1: { path: "real-korean/book-1.pdf", filename: "Real-Korean-Book-1-Foundations.pdf", title: "Book 1 · Foundations" },
  2: { path: "real-korean/book-2.pdf", filename: "Real-Korean-Book-2-Building.pdf", title: "Book 2 · Building" },
  3: { path: "real-korean/book-3.pdf", filename: "Real-Korean-Book-3-Flowing.pdf", title: "Book 3 · Flowing" },
  4: { path: "real-korean/book-4.pdf", filename: "Real-Korean-Book-4-Nuance.pdf", title: "Book 4 · Nuance" },
  5: { path: "real-korean/book-5.pdf", filename: "Real-Korean-Book-5-Fluent.pdf", title: "Book 5 · Fluent" },
};

export function clean(value, maxLength) {
  return String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, maxLength);
}

export function downloadsConfigured() {
  return !!(privateBlobBaseUrl() && process.env.BLOB_READ_WRITE_TOKEN);
}

export function deliveryConfigured() {
  return !!(process.env.GOOGLE_GMAIL_REFRESH_TOKEN && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && downloadsConfigured());
}

export function privateBlobBaseUrl() {
  try {
    const url = new URL(process.env.BOOK_BLOB_BASE_URL || "");
    if (url.protocol !== "https:" || !url.hostname.endsWith(".private.blob.vercel-storage.com")) return "";
    return url.origin;
  } catch {
    return "";
  }
}

export function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function productForBuyer(product, name, email) {
  const secret = process.env.BOOK_DOWNLOAD_SECRET || process.env.PAYPAL_CLIENT_SECRET;
  if (!secret) throw new Error("Book checkout signing is not configured.");
  const buyerTag = createHmac("sha256", secret)
    .update(`${name}\0${email.toLowerCase()}`)
    .digest("base64url")
    .slice(0, 22);
  return { ...product, id: `${product.id}|${buyerTag}` };
}
