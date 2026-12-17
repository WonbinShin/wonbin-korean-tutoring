import { createHmac, timingSafeEqual } from "node:crypto";
import { BOOK_FILES } from "./books.js";

const SENDER = "wonbinssem@gmail.com";
const TOKEN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

function htmlEscape(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function sign(payload) {
  const key = process.env.BOOK_DOWNLOAD_SECRET || process.env.PAYPAL_CLIENT_SECRET;
  if (!key) throw new Error("Book download signing is not configured.");
  return createHmac("sha256", key).update(`wonbinssem-books\0${payload}`).digest("base64url");
}

function makeDownloadToken(orderID, bookIds) {
  const payload = Buffer.from(JSON.stringify({ orderID, bookIds, exp: Date.now() + TOKEN_LIFETIME_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyDownloadToken(token) {
  const [payload, signature, extra] = String(token || "").split(".");
  if (!payload || !signature || extra) return null;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  let data;
  try { data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); } catch { return null; }
  if (!data || !/^([A-Z0-9]{10,40})$/.test(data.orderID) || !Array.isArray(data.bookIds) || !Number.isFinite(data.exp) || data.exp <= Date.now()) return null;
  if (data.bookIds.some((id) => !BOOK_FILES[id])) return null;
  return data;
}

async function accessToken() {
  const refreshToken = process.env.GOOGLE_GMAIL_REFRESH_TOKEN;
  const clientId = process.env.GOOGLE_GMAIL_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_GMAIL_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET;
  if (!refreshToken || !clientId || !clientSecret) throw new Error("Gmail delivery is not configured.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.access_token) {
    // Client IDs and provider error descriptions are safe to log; never log OAuth secrets or tokens.
    console.error("[books] Gmail token refresh failed:", {
      status: response.status,
      error: result.error || "missing_access_token",
      errorDescription: typeof result.error_description === "string" ? result.error_description.slice(0, 180) : undefined,
      clientId,
    });
    throw new Error("Gmail authorization needs to be refreshed.");
  }
  return result.access_token;
}

function wrapBase64(value) {
  const encoded = Buffer.from(value, "utf8").toString("base64");
  return encoded.match(/.{1,76}/g)?.join("\r\n") || "";
}

function buildEmail({ name, email, bookIds, token }) {
  const firstName = htmlEscape(name);
  const baseUrl = process.env.PUBLIC_SITE_URL || "https://wonbinssem.com";
  const bookLinks = bookIds.map((id) => {
    const book = BOOK_FILES[id];
    const url = `${baseUrl}/api/books/download?book=${id}&token=${encodeURIComponent(token)}`;
    return { ...book, url };
  });
  const text = [
    `Hi ${name},`,
    "",
    "Thank you for purchasing Real Korean. Your download links are ready:",
    "",
    ...bookLinks.map((book) => `${book.title}: ${book.url}`),
    "",
    "These private links expire in 7 days. Please save this email while you study.",
    "",
    "Happy studying,\nWonbin Ssem",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f7f5f0;color:#192b39;font-family:Arial,sans-serif"><div style="max-width:600px;margin:24px auto;padding:34px 28px;background:#fffefa"><p style="margin:0 0 12px;color:#c87b5e;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:bold">The Real Korean Series</p><h1 style="margin:0 0 18px;font-family:Georgia,serif;font-size:30px;font-weight:normal">Your books are ready, ${firstName}.</h1><p style="color:#58636b;line-height:1.7">Thank you for supporting my independently made Korean textbooks. Use the secure links below to download your PDFs.</p>${bookLinks.map((book) => `<p style="margin:14px 0;padding:15px;border:1px solid #e7e2d8"><a style="color:#192b39;font-weight:bold;text-decoration:none" href="${book.url}">${htmlEscape(book.title)} <span style="color:#c87b5e">Download PDF</span></a></p>`).join("")}<p style="margin-top:22px;color:#66727a;font-size:12px;line-height:1.7">These private links expire in 7 days. Please save this email while you study. If a link does not work, reply to this message or contact <a href="mailto:${SENDER}" style="color:#4b7485">${SENDER}</a>.</p><p style="margin:25px 0 0;color:#192b39">Happy studying,<br><b>Wonbin Ssem</b></p></div></body></html>`;
  const boundary = `rk_${Date.now().toString(36)}`;
  const subject = `=?UTF-8?B?${Buffer.from("Your Real Korean books are ready", "utf8").toString("base64")}?=`;
  const mime = [
    `To: ${email}`,
    `From: Wonbin Ssem <${SENDER}>`,
    `Reply-To: ${SENDER}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(text),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(html),
    `--${boundary}--`,
    "",
  ].join("\r\n");
  return { raw: Buffer.from(mime, "utf8").toString("base64url"), bookLinks };
}

export async function sendBookDelivery({ orderID, name, email, bookIds }) {
  const token = makeDownloadToken(orderID, bookIds);
  const { raw } = buildEmail({ name, email, bookIds, token });
  const bearer = await accessToken();
  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    console.error("[books] Gmail send failed:", response.status, result.error?.status || result.error?.message || "unknown error");
    throw new Error("Payment completed, but the delivery email could not be sent. Please contact wonbinssem@gmail.com with your PayPal receipt.");
  }
  return { email };
}

export async function sendOrderNotification({ orderID, name, email, bookIds, amount, level, goal }) {
  const bearer = await accessToken();
  const titles = bookIds.map((id) => BOOK_FILES[id]?.title || `Book ${id}`).join(", ");
  const text = [
    "A Real Korean book order has been completed.",
    "",
    `Buyer: ${name}`,
    `Email: ${email}`,
    `Books: ${titles}`,
    `Amount: $${amount} USD`,
    `Korean level: ${level}`,
    `Learning goal: ${goal || "Not provided"}`,
    `PayPal order: ${orderID}`,
  ].join("\n");
  const subject = `=?UTF-8?B?${Buffer.from("New Real Korean book order", "utf8").toString("base64")}?=`;
  const mime = [
    `To: ${SENDER}`,
    `From: Wonbin Ssem <${SENDER}>`,
    `Reply-To: ${SENDER}`,
    `Subject: ${subject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(text),
  ].join("\r\n");
  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: Buffer.from(mime, "utf8").toString("base64url") }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(`Gmail order notification failed (${response.status}): ${result.error?.status || "unknown error"}`);
  }
}

export const bookFile = (bookId) => BOOK_FILES[bookId] || null;
