/**
 * POST /api/booking/book
 *   { orderID, start, name, email, level?, goal?, timezone? }
 *
 * Called after the student approves the PayPal payment.
 *   1. If this order was already booked, return that booking (safe to retry).
 *   2. Check the order is for this slot and $15.
 *   3. Check the slot is still free. If not, the payment is NOT captured.
 *   4. Capture the payment.
 *   5. Create the Google Calendar event with a Meet link and invite the student
 *      (Google emails them the invitation).
 */
import { captureOrder, getOrder, orderMatches } from "../_lib/paypal.js";
import { createLessonEvent, findEventByOrder } from "../_lib/calendars.js";
import { EVENT_TITLE, LESSON_MINUTES, PRICE_USD, CONTACT_EMAIL } from "../_lib/booking-config.js";
import { isValidTz } from "../_lib/time.js";
import { checkStart, slotStillFree, httpError } from "./_validate.js";

const clean = (v, max) => String(v || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function result(ev, startIso) {
  return {
    ok: true,
    start: ev?.start?.dateTime ? new Date(ev.start.dateTime).toISOString() : startIso,
    meetLink: ev?.hangoutLink || null,
  };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const b = req.body || {};
  const orderID = clean(b.orderID, 64);
  let captured = false;
  try {
    if (!/^[A-Z0-9]{10,40}$/.test(orderID)) throw httpError(400, "Missing payment.");
    const name = clean(b.name, 80);
    const email = clean(b.email, 120).toLowerCase();
    const level = clean(b.level, 60);
    const goal = clean(b.goal, 1000);
    const tz = isValidTz(b.timezone) ? b.timezone : "";
    if (!name) throw httpError(400, "Please enter your name.");
    if (!EMAIL_RE.test(email)) throw httpError(400, "Please enter a valid email.");

    const existing = await findEventByOrder(orderID);
    if (existing) return res.status(200).json(result(existing));

    const startIso = new Date(Date.parse(b.start)).toISOString();
    const order = await getOrder(orderID);
    if (!orderMatches(order, startIso)) throw httpError(400, "This payment doesn't match the selected time.");

    if (order.status !== "COMPLETED") {
      checkStart(startIso);
      if (!(await slotStillFree(startIso))) {
        throw httpError(409, "Sorry, that time was just taken. You have not been charged. Please pick another slot.");
      }
      try {
        await captureOrder(orderID);
      } catch (e) {
        if (e.issue !== "ORDER_ALREADY_CAPTURED") throw e;
      }
    }
    captured = true;

    const startMs = Date.parse(startIso);
    const description = [
      `25-min taster lesson booked on wonbinssem.com`,
      ``,
      `Student: ${name}`,
      `Email: ${email}`,
      level && `Level: ${level}`,
      tz && `Student time zone: ${tz}`,
      goal && `Goal: ${goal}`,
      ``,
      `Paid: $${PRICE_USD} via PayPal (order ${orderID})`,
      `Refund the $${PRICE_USD} if the student books regular lessons.`,
      ``,
      `Need to reschedule? Email ${CONTACT_EMAIL}`,
    ].filter((x) => x !== false && x !== "").join("\n");

    const ev = await createLessonEvent({
      startMs,
      endMs: startMs + LESSON_MINUTES * 60000,
      title: `${EVENT_TITLE} · ${name}`,
      description,
      studentEmail: email,
      orderId: orderID,
    });
    return res.status(200).json(result(ev, startIso));
  } catch (e) {
    console.error("[booking] book:", e);
    if (captured) {
      return res.status(500).json({
        error: `Your payment went through, but the calendar invite failed. Please email ${CONTACT_EMAIL} with your PayPal receipt and I'll confirm your time right away.`,
      });
    }
    return res.status(e.status || 500).json({ error: e.status ? e.message : "Something went wrong. You have not been charged." });
  }
}
