import { createOrder, paypalConfigured } from "../_lib/paypal.js";
import { BOOK_PRODUCTS, clean, deliveryConfigured, productForBuyer, validEmail } from "../_lib/books.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!paypalConfigured() || !deliveryConfigured()) return res.status(503).json({ error: "Book checkout is not ready yet. Please email wonbinssem@gmail.com." });
  try {
    const body = req.body || {};
    const product = BOOK_PRODUCTS[clean(body.productId, 20)];
    if (!product) return res.status(400).json({ error: "Choose a valid book." });
    const name = clean(body.name, 80);
    const email = clean(body.email, 120).toLowerCase();
    if (!name) return res.status(400).json({ error: "Please enter your name." });
    if (!validEmail(email)) return res.status(400).json({ error: "Please enter a valid email." });
    const order = await createOrder({ ...productForBuyer(product, name, email), paypalName: product.title }, []);
    return res.status(200).json({ id: order.id });
  } catch (error) {
    console.error("[books] create-order failed:", error.message);
    return res.status(500).json({ error: "Could not start PayPal checkout. Please try again." });
  }
}
