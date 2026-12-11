// PayPal Orders v2 (server side). Needs a PayPal REST app:
//   PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET   (developer.paypal.com → Apps & Credentials → Live)
//   PAYPAL_ENV = "live" (default) or "sandbox" for testing

import { PRICE_USD, PRODUCT_NAME } from "./booking-config.js";

const base = () =>
  process.env.PAYPAL_ENV === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";

export function paypalConfigured() {
  return !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
}

async function token() {
  const auth = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString("base64");
  const r = await fetch(base() + "/v1/oauth2/token", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const j = await r.json();
  if (!r.ok) throw new Error("PayPal token: " + (j.error_description || r.status));
  return j.access_token;
}

export async function createOrder(startIso) {
  const t = await token();
  const r = await fetch(base() + "/v2/checkout/orders", {
    method: "POST",
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        description: PRODUCT_NAME,
        custom_id: startIso.slice(0, 127),
        amount: { currency_code: "USD", value: PRICE_USD },
      }],
      application_context: { shipping_preference: "NO_SHIPPING", brand_name: "Wonbin Ssem" },
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("PayPal create: " + (j.message || r.status));
  return j;
}

export async function getOrder(id) {
  const t = await token();
  const r = await fetch(base() + "/v2/checkout/orders/" + encodeURIComponent(id), {
    headers: { Authorization: `Bearer ${t}` },
  });
  const j = await r.json();
  if (!r.ok) throw new Error("PayPal get: " + (j.message || r.status));
  return j;
}

export async function captureOrder(id) {
  const t = await token();
  const r = await fetch(base() + "/v2/checkout/orders/" + encodeURIComponent(id) + "/capture", {
    method: "POST",
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json", "PayPal-Request-Id": "cap-" + id },
  });
  const j = await r.json();
  if (!r.ok) {
    const issue = j.details?.[0]?.issue || j.name || r.status;
    const err = new Error("PayPal capture: " + issue);
    err.issue = issue;
    throw err;
  }
  return j;
}

/** Amount + currency check on a captured / approved order. */
export function orderMatches(order, startIso) {
  const pu = order?.purchase_units?.[0];
  return !!pu && pu.amount?.currency_code === "USD" && pu.amount?.value === PRICE_USD && pu.custom_id === startIso;
}
