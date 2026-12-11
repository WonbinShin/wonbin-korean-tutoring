/**
 * POST /api/booking/create-order   { start: ISO }
 * Creates a $15 PayPal order for the chosen slot (nothing is charged yet).
 */
import { createOrder } from "../_lib/paypal.js";
import { checkStart, slotStillFree, httpError } from "./_validate.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  try {
    const startIso = checkStart(req.body?.start);
    if (!(await slotStillFree(startIso))) throw httpError(409, "Sorry, that time was just taken. Please pick another slot.");
    const order = await createOrder(startIso);
    return res.status(200).json({ id: order.id });
  } catch (e) {
    console.error("[booking] create-order:", e);
    return res.status(e.status || 500).json({ error: e.status ? e.message : "Could not start the payment. Please try again." });
  }
}
