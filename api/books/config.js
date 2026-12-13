import { paypalConfigured } from "../_lib/paypal.js";
import { deliveryConfigured } from "../_lib/books.js";

export default function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "GET only" });
  const enabled = paypalConfigured() && deliveryConfigured();
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    enabled,
    paypalClientId: enabled ? process.env.PAYPAL_CLIENT_ID : undefined,
    contactEmail: "wonbinssem@gmail.com",
  });
}
