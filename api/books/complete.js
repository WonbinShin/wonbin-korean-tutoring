import { captureOrder, getOrder, orderMatches, paypalConfigured } from "../_lib/paypal.js";
import { BOOK_PRODUCTS, clean, deliveryConfigured, productForBuyer, validEmail } from "../_lib/books.js";
import { sendBookDelivery } from "../_lib/book-delivery.js";

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!paypalConfigured() || !deliveryConfigured()) return res.status(503).json({ error: "Book delivery is not ready yet. Please email wonbinssem@gmail.com." });

  const body = req.body || {};
  const orderID = clean(body.orderID, 64);
  let paymentCompleted = false;
  try {
    if (!/^[A-Z0-9]{10,40}$/.test(orderID)) throw httpError(400, "Missing PayPal payment.");
    const product = BOOK_PRODUCTS[clean(body.productId, 20)];
    if (!product) throw httpError(400, "Choose a valid book.");
    const name = clean(body.name, 80);
    const email = clean(body.email, 120).toLowerCase();
    if (!name) throw httpError(400, "Please enter your name.");
    if (!validEmail(email)) throw httpError(400, "Please enter a valid email.");

    let order = await getOrder(orderID);
    if (!orderMatches(order, productForBuyer(product, name, email), [])) throw httpError(400, "This PayPal payment does not match the selected book or delivery email.");
    if (order.status !== "COMPLETED") {
      if (order.status !== "APPROVED") throw httpError(409, "PayPal has not approved this payment yet.");
      try {
        const capture = await captureOrder(orderID);
        if (capture.status !== "COMPLETED") order = await getOrder(orderID);
        else order = capture;
      } catch (error) {
        if (error.issue !== "ORDER_ALREADY_CAPTURED") throw error;
        order = await getOrder(orderID);
      }
    }
    if (order.status !== "COMPLETED") throw httpError(409, "PayPal has not completed this payment yet.");
    paymentCompleted = true;

    const delivery = await sendBookDelivery({ orderID, name, email, bookIds: product.books });
    return res.status(200).json({ ok: true, email: delivery.email });
  } catch (error) {
    if (paymentCompleted) {
      console.error("[books] delivery failed after completed payment:", error.message);
      return res.status(502).json({ error: "Your payment went through, but the delivery email could not be sent. Please contact wonbinssem@gmail.com with your PayPal receipt." });
    }
    console.error("[books] complete failed:", error.message);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Payment could not be confirmed. Please try again." });
  }
}
