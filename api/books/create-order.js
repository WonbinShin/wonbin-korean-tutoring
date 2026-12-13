import { createOrder, paypalConfigured } from "../_lib/paypal.js";
import { clean, deliveryConfigured, KOREAN_LEVELS, productForBuyer, productFromBookIds, validEmail } from "../_lib/books.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!paypalConfigured() || !deliveryConfigured()) return res.status(503).json({ error: "Secure book checkout is being prepared. Please try again later." });
  try {
    const body = req.body || {};
    const product = productFromBookIds(body.bookIds);
    if (!product) return res.status(400).json({ error: "Choose a valid book." });
    const name = clean(body.name, 80);
    const email = clean(body.email, 120).toLowerCase();
    const level = clean(body.level, 60);
    const goal = clean(body.goal, 500);
    if (!name) return res.status(400).json({ error: "Please enter your name." });
    if (!validEmail(email)) return res.status(400).json({ error: "Please enter a valid email." });
    if (!KOREAN_LEVELS.includes(level)) return res.status(400).json({ error: "Choose your Korean level." });
    const buyer = { name, email, level, goal };
    const order = await createOrder({ ...productForBuyer(product, buyer), paypalName: product.title }, []);
    return res.status(200).json({ id: order.id });
  } catch (error) {
    console.error("[books] create-order failed:", error.message);
    return res.status(500).json({ error: "Could not start PayPal checkout. Please try again." });
  }
}
