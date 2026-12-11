/**
 * GET /api/booking/availability?product=taster|package
 * Open lesson start times (UTC ISO strings) after removing everything already
 * in Google / Naver / extra calendars. Until Google + PayPal are set up it
 * returns { enabled: false } and the website falls back to "email me to book".
 */
import { allBusy, googleConfigured } from "../_lib/calendars.js";
import { paypalConfigured } from "../_lib/paypal.js";
import { bookingWindow, computeSlots } from "../_lib/slots.js";
import { CONTACT_EMAIL, TEACHER_TZ, getProduct } from "../_lib/booking-config.js";

export default async function handler(req, res) {
  const product = getProduct(req.query?.product || "taster") || getProduct("taster");
  const base = {
    contactEmail: CONTACT_EMAIL,
    teacherTz: TEACHER_TZ,
    product: product.id,
    price: product.price,
    lessonMinutes: product.minutes,
    lessons: product.lessons,
    firstWithinDays: product.firstWithinDays,
    horizonDays: product.horizonDays,
  };
  if (!googleConfigured() || !paypalConfigured()) {
    res.setHeader("Cache-Control", "s-maxage=60");
    return res.status(200).json({ ...base, enabled: false, reason: "not-configured" });
  }
  try {
    const now = Date.now();
    const { from, to } = bookingWindow(product.horizonDays, now);
    const { busy, warnings, sources } = await allBusy(from, to);
    if (warnings.length) console.warn("[booking] calendar warnings:", warnings.join(" | "));
    const slots = computeSlots(busy, now, { lesson: product.minutes, horizon: product.horizonDays }).map((ms) =>
      new Date(ms).toISOString()
    );
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    return res.status(200).json({
      ...base,
      enabled: true,
      paypalClientId: process.env.PAYPAL_CLIENT_ID,
      slots,
      // which optional calendars were read; e.g. ["naver: …"] when Naver failed
      calendarWarnings: warnings.map((w) => w.slice(0, 160)),
      // e.g. { naver: { connected: true, calendars: 3, events: 41, fromTitles: 12 } } — counts only
      calendars: sources,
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
