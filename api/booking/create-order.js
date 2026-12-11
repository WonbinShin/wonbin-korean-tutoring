/**
 * POST /api/booking/create-order   { product: "taster" | "package", starts: [ISO, ...] }
 * Creates a PayPal order for the chosen lesson time(s). Nothing is charged yet.
 * (Older clients may send { start } for a taster.)
 */
import { createOrder } from "../_lib/paypal.js";
import { allStillFree, checkStarts, httpError, parseStarts, productFrom } from "./_validate.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  try {
    const b = req.body || {};
    const product = productFrom(b.product);
    const starts = parseStarts(product, b.starts ?? b.start);
    checkStarts(product, starts);
    if (!(await allStillFree(product, starts))) {
      throw httpError(409, "Sorry, one of those times was just taken. Please pick another.");
    }
    const order = await createOrder(product, starts);
    return res.status(200).json({ id: order.id });
  } catch (e) {
    console.error("[booking] create-order:", e);
    return res.status(e.status || 500).json({ error: e.status ? e.message : "Could not start the payment. Please try again." });
  }
}
