/**
 * POST /api/booking/book
 *   { orderID, product, starts: [ISO, ...], name, email, level?, goal?, timezone? }
 *
 * Called after the student approves the PayPal payment.
 *   1. If this order's lessons already exist, return them (safe to retry).
 *   2. Check the order matches the product price and the chosen times.
 *   3. Check every time is still free. If not, the payment is NOT captured.
 *   4. Capture the payment.
 *   5. Package only: if the same email paid for a taster in the last
 *      TASTER_REFUND_WINDOW_DAYS days, refund that taster automatically.
 *   6. Create one Google Calendar event per lesson with a Meet link and invite
 *      the student (Google emails the invitations).
 */
import { captureOrder, getOrder, orderMatches, refundOrder } from "../_lib/paypal.js";
import { createLessonEvent, findEventsByOrder, findTasters, patchEvent } from "../_lib/calendars.js";
import { CONTACT_EMAIL, TASTER_REFUND_WINDOW_DAYS } from "../_lib/booking-config.js";
import { isValidTz } from "../_lib/time.js";
import { allStillFree, checkStarts, httpError, parseStarts, productFrom } from "./_validate.js";

const clean = (v, max) => String(v || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN = 60000;

function toLesson(ev) {
  return { start: new Date(ev.start.dateTime).toISOString(), meetLink: ev.hangoutLink || null };
}

/** Refund the student's most recent unrefunded taster. Returns a status line for the calendar. */
async function refundTasterFor(email, packageOrderId) {
  const since = Date.now() - TASTER_REFUND_WINDOW_DAYS * 86400000;
  const tasters = (await findTasters(email, since)).filter((ev) => {
    const p = ev.extendedProperties?.private || {};
    return p.paypalOrderId && p.refunded !== "yes";
  });
  if (!tasters.length) return { refunded: false, note: "No taster lesson with this email, so no taster refund." };
  const ev = tasters[tasters.length - 1];
  const priv = ev.extendedProperties.private;
  try {
    await refundOrder(priv.paypalOrderId);
    await patchEvent(ev.id, {
      extendedProperties: { private: { ...priv, refunded: "yes", refundedFor: packageOrderId } },
      description: `${ev.description || ""}\n\n✅ Taster refunded automatically (student bought the 4-week package, order ${packageOrderId}).`,
    });
    return { refunded: true, note: `✅ Taster refunded automatically (taster order ${priv.paypalOrderId}).` };
  } catch (e) {
    console.error("[booking] taster refund failed:", e);
    return { refunded: false, note: `⚠️ Taster refund FAILED (taster order ${priv.paypalOrderId}). Please refund it in PayPal by hand.` };
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const b = req.body || {};
  const orderID = clean(b.orderID, 64);
  let captured = false;
  try {
    if (!/^[A-Z0-9]{10,40}$/.test(orderID)) throw httpError(400, "Missing payment.");
    const product = productFrom(b.product);
    const name = clean(b.name, 80);
    const email = clean(b.email, 120).toLowerCase();
    const level = clean(b.level, 60);
    const goal = clean(b.goal, 1000);
    const tz = isValidTz(b.timezone) ? b.timezone : "";
    if (!name) throw httpError(400, "Please enter your name.");
    if (!EMAIL_RE.test(email)) throw httpError(400, "Please enter a valid email.");
    const starts = parseStarts(product, b.starts ?? b.start);

    const existing = await findEventsByOrder(orderID);
    if (existing.length >= product.lessons) {
      return res.status(200).json({ ok: true, product: product.id, lessons: existing.map(toLesson), tasterRefunded: null });
    }

    const order = await getOrder(orderID);
    if (!orderMatches(order, product, starts)) throw httpError(400, "This payment doesn't match the selected times.");

    if (order.status !== "COMPLETED") {
      checkStarts(product, starts);
      if (!(await allStillFree(product, starts))) {
        throw httpError(409, "Sorry, one of those times was just taken. You have not been charged. Please pick another.");
      }
      try {
        await captureOrder(orderID);
      } catch (e) {
        if (e.issue !== "ORDER_ALREADY_CAPTURED") throw e;
      }
    }
    captured = true;

    let refund = { refunded: false, note: "" };
    if (product.id === "package" && !existing.length) refund = await refundTasterFor(email, orderID);

    const have = new Set(existing.map((ev) => Date.parse(ev.start.dateTime)));
    const created = [...existing];
    for (let i = 0; i < starts.length; i++) {
      if (have.has(starts[i])) continue;
      const n = product.lessons > 1 ? ` ${i + 1}/${product.lessons}` : "";
      const description = [
        product.id === "taster"
          ? "25-min taster lesson booked on wonbinssem.com"
          : `4-week 1:1 package booked on wonbinssem.com · lesson ${i + 1} of ${product.lessons}`,
        "",
        `Student: ${name}`,
        `Email: ${email}`,
        level ? `Level: ${level}` : null,
        tz ? `Student time zone: ${tz}` : null,
        goal ? `Goal: ${goal}` : null,
        "",
        `Paid: $${product.price} via PayPal (order ${orderID})`,
        product.id === "taster" ? `If this student buys the 4-week package with the same email, the $${product.price} is refunded automatically.` : null,
        refund.note || null,
        product.lessons > 1 ? `All lessons: ${starts.map((s) => new Date(s).toISOString().slice(0, 16).replace("T", " ") + " UTC").join(" · ")}` : null,
        "",
        `Need to reschedule? Email ${CONTACT_EMAIL}`,
      ].filter((x) => x !== null).join("\n");

      created.push(
        await createLessonEvent({
          startMs: starts[i],
          endMs: starts[i] + product.minutes * MIN,
          title: `${product.eventTitle}${n} · ${name}`,
          description,
          studentEmail: email,
          orderId: orderID,
          product: product.id,
          lessonIndex: i + 1,
        })
      );
    }
    created.sort((x, y) => Date.parse(x.start.dateTime) - Date.parse(y.start.dateTime));
    return res.status(200).json({ ok: true, product: product.id, lessons: created.map(toLesson), tasterRefunded: refund.refunded });
  } catch (e) {
    console.error("[booking] book:", e);
    if (captured) {
      return res.status(500).json({
        error: `Your payment went through, but the calendar invite failed. Please email ${CONTACT_EMAIL} with your PayPal receipt and I'll confirm your times right away.`,
      });
    }
    return res.status(e.status || 500).json({ error: e.status ? e.message : "Something went wrong. You have not been charged." });
  }
}
