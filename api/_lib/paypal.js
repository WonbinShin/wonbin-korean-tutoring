// PayPal Orders v2 (server side). Needs a PayPal REST app:
//   PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET   (developer.paypal.com → Apps & Credentials → Live)
//   PAYPAL_ENV = "live" (default) or "sandbox" for testing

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

/** Compact, order-independent tag tying an order to a product and its lesson times (≤127 chars). */
export function orderTag(productId, startsMs) {
  return `${productId}|` + [...startsMs].sort((a, b) => a - b).map((ms) => Math.round(ms / 60000).toString(36)).join(",");
}

export async function createOrder(product, startsMs) {
  const t = await token();
  const r = await fetch(base() + "/v2/checkout/orders", {
    method: "POST",
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        description: product.paypalName,
        custom_id: orderTag(product.id, startsMs),
        amount: { currency_code: "USD", value: product.price },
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

/** Full refund of the (first) capture on an order. Safe to call twice. */
export async function refundOrder(orderId) {
  const order = await getOrder(orderId);
  const cap = order.purchase_units?.[0]?.payments?.captures?.[0];
  if (!cap) throw new Error("PayPal refund: no capture on order");
  if (cap.status === "REFUNDED") return { already: true };
  const t = await token();
  const r = await fetch(base() + "/v2/payments/captures/" + encodeURIComponent(cap.id) + "/refund", {
    method: "POST",
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json", "PayPal-Request-Id": "refund-" + cap.id },
    body: JSON.stringify({ note_to_payer: "Your taster lesson is free because you continued with regular lessons. Thank you!" }),
  });
  const j = await r.json();
  if (!r.ok) {
    const issue = j.details?.[0]?.issue || j.name || r.status;
    if (issue === "CAPTURE_FULLY_REFUNDED") return { already: true };
    throw new Error("PayPal refund: " + issue);
  }
  return j;
}

/** Product price + currency + lesson times check. */
export function orderMatches(order, product, startsMs) {
  const pu = order?.purchase_units?.[0];
  return !!pu && pu.amount?.currency_code === "USD" && pu.amount?.value === product.price && pu.custom_id === orderTag(product.id, startsMs);
}
