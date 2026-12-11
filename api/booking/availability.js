/**
 * GET /api/booking/availability
 * Open taster-lesson start times (UTC ISO strings) for the next few weeks,
 * after removing everything already in Google / Naver / extra calendars.
 * When Google or PayPal isn't set up yet, returns { enabled: false } and the
 * website falls back to "email me to book".
 */
import { allBusy, googleConfigured } from "../_lib/calendars.js";
import { paypalConfigured } from "../_lib/paypal.js";
import { bookingWindow, computeSlots } from "../_lib/slots.js";
import { CONTACT_EMAIL, LESSON_MINUTES, PRICE_USD, TEACHER_TZ } from "../_lib/booking-config.js";

export default async function handler(req, res) {
  const base = { contactEmail: CONTACT_EMAIL, lessonMinutes: LESSON_MINUTES, price: PRICE_USD, teacherTz: TEACHER_TZ };
  if (!googleConfigured() || !paypalConfigured()) {
    res.setHeader("Cache-Control", "s-maxage=60");
    return res.status(200).json({ ...base, enabled: false, reason: "not-configured" });
  }
  try {
    const now = Date.now();
    const { from, to } = bookingWindow(now);
    const { busy, warnings } = await allBusy(from, to);
    if (warnings.length) console.warn("[booking] calendar warnings:", warnings.join(" | "));
    const slots = computeSlots(busy, now).map((ms) => new Date(ms).toISOString());
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    return res.status(200).json({
      ...base,
      enabled: true,
      paypalClientId: process.env.PAYPAL_CLIENT_ID,
      slots,
      generatedAt: new Date(now).toISOString(),
    });
  } catch (e) {
    console.error("[booking] availability failed:", e);
    res.setHeader("Cache-Control", "no-store");
    // Short, secret-free reason (e.g. "Google token: invalid_grant") so setup problems are visible without digging in logs
    const detail = String(e && e.message ? e.message : e).slice(0, 160);
    return res.status(200).json({ ...base, enabled: false, reason: "error", detail });
  }
}
