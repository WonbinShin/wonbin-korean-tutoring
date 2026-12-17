import { captureOrder, getOrder, orderMatches, paypalConfigured } from "../_lib/paypal.js";
import { clean, deliveryConfigured, KOREAN_LEVELS, productForBuyer, productFromBookIds, validEmail } from "../_lib/books.js";
import { sendBookDelivery, sendOrderNotification } from "../_lib/book-delivery.js";

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!paypalConfigured() || !deliveryConfigured()) return res.status(503).json({ error: "Book delivery is not ready yet. Please contact wonbinssem@gmail.com with your PayPal receipt." });

  const body = req.body || {};
  const orderID = clean(body.orderID, 64);
  let paymentCompleted = false;
  try {
    if (!/^[A-Z0-9]{10,40}$/.test(orderID)) throw httpError(400, "Missing PayPal payment.");
    const product = productFromBookIds(body.bookIds);
    if (!product) throw httpError(400, "Choose a valid book.");
    const name = clean(body.name, 80);
    const email = clean(body.email, 120).toLowerCase();
    const level = clean(body.level, 60);
    const goal = clean(body.goal, 500);
    if (!name) throw httpError(400, "Please enter your name.");
    if (!validEmail(email)) throw httpError(400, "Please enter a valid email.");
    if (!KOREAN_LEVELS.includes(level)) throw httpError(400, "Choose your Korean level.");
    const buyer = { name, email, level, goal };

    let order = await getOrder(orderID);
    if (!orderMatches(order, productForBuyer(product, buyer), [])) throw httpError(400, "This PayPal payment does not match the selected books or checkout details.");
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
    try {
      await sendOrderNotification({ orderID, name, email, bookIds: product.books, amount: product.price, level, goal });
    } catch (error) {
      console.error("[books] seller notification failed:", error.message);
    }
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
