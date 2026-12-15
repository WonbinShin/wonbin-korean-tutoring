import { createHmac } from "node:crypto";

const BOOK_TITLES = {
  1: "Foundations",
  2: "Building",
  3: "Flowing",
  4: "Nuance",
  5: "Fluent",
};

export const KOREAN_LEVELS = [
  "Complete beginner",
  "I can read Hangul",
  "Basic conversation",
  "Intermediate or above",
];

export function productFromBookIds(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 5) return null;
  if (value.some((id) => !Number.isInteger(id) || id < 1 || id > 5)) return null;
  const books = [...new Set(value)].sort((a, b) => a - b);
  if (books.length !== value.length) return null;
  const completeSeries = books.length === 5;
  const labels = books.map((id) => `Book ${id}: ${BOOK_TITLES[id]}`);
  return {
    id: completeSeries ? "bundle" : `books-${books.join("-")}`,
    title: completeSeries
      ? "Real Korean · Complete Series (Books 1–5)"
      : `Real Korean · ${labels.join(", ")}`,
    price: completeSeries ? "20.00" : (books.length * 499 / 100).toFixed(2),
    books,
  };
}

export const BOOK_FILES = {
  1: { path: "RealKorean_Book1_Complete.pdf", filename: "Real-Korean-Book-1-Foundations.pdf", title: "Book 1 · Foundations" },
  2: { path: "RealKorean_Book2_Complete.pdf", filename: "Real-Korean-Book-2-Building.pdf", title: "Book 2 · Building" },
  3: { path: "RealKorean_Book3_Complete.pdf", filename: "Real-Korean-Book-3-Flowing.pdf", title: "Book 3 · Flowing" },
  4: { path: "RealKorean_Book4_Complete.pdf", filename: "Real-Korean-Book-4-Nuance.pdf", title: "Book 4 · Nuance" },
  5: { path: "RealKorean_Book5_Complete.pdf", filename: "Real-Korean-Book-5-Fluent.pdf", title: "Book 5 · Fluent" },
};

export function clean(value, maxLength) {
  return String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, maxLength);
}

function gmailClientId() {
  return process.env.GOOGLE_GMAIL_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
}

function gmailClientSecret() {
  return process.env.GOOGLE_GMAIL_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET;
}

export function downloadsConfigured() {
  return !!(privateBlobBaseUrl() && process.env.BLOB_READ_WRITE_TOKEN);
}

export function deliveryConfigured() {
  return !!(process.env.GOOGLE_GMAIL_REFRESH_TOKEN && gmailClientId() && gmailClientSecret() && downloadsConfigured());
}

export function privateBlobBaseUrl() {
  const storeId = process.env.BLOB_STORE_ID;
  const configuredUrl = process.env.BOOK_BLOB_BASE_URL || (storeId ? `https://${storeId}.private.blob.vercel-storage.com` : "");
  try {
    const url = new URL(configuredUrl);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".private.blob.vercel-storage.com")) return "";
    return url.origin;
  } catch {
    return "";
  }
}

export function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function productForBuyer(product, { name, email, level, goal }) {
  const secret = process.env.BOOK_DOWNLOAD_SECRET || process.env.PAYPAL_CLIENT_SECRET;
  if (!secret) throw new Error("Book checkout signing is not configured.");
  const buyerTag = createHmac("sha256", secret)
    .update(`${name}\0${email.toLowerCase()}\0${level}\0${goal}`)
    .digest("base64url")
    .slice(0, 22);
  return { ...product, id: `${product.id}|${buyerTag}` };
}
