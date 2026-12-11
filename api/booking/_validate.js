import { BUFFER_MINUTES, MIN_NOTICE_HOURS, getProduct } from "../_lib/booking-config.js";
import { allBusy } from "../_lib/calendars.js";
import { isFree, isOnGrid } from "../_lib/slots.js";

const MIN = 60000;
const DAY = 86400000;
const GRACE = 10 * MIN; // a slot picked just before a cutoff can still be paid for

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

export function productFrom(id) {
  const p = getProduct(id || "taster");
  if (!p) throw httpError(400, "Unknown lesson type.");
  return p;
}

/** Parse the requested lesson start times (ISO strings) → sorted ms. Shape only, no time rules. */
export function parseStarts(product, starts) {
  const list = (Array.isArray(starts) ? starts : [starts]).map((s) => Date.parse(s));
  if (list.length !== product.lessons || list.some((ms) => !Number.isFinite(ms))) {
    throw httpError(400, product.lessons === 1 ? "Please pick a time." : `Please pick ${product.lessons} lesson times.`);
  }
  return list.sort((a, b) => a - b);
}

/** Time rules: notice, booking window, grid, no overlap between the student's own lessons. */
export function checkStarts(product, startsMs, now = Date.now()) {
  const first = startsMs[0];
  if (first < now + MIN_NOTICE_HOURS * 3600000 - GRACE) throw httpError(409, "One of those times is too soon. Please pick another.");
  if (first > now + product.firstWithinDays * DAY + GRACE) {
    throw httpError(400, `The first lesson needs to be within ${Math.round(product.firstWithinDays / 7)} weeks.`);
  }
  for (const ms of startsMs) {
    if (ms > now + product.horizonDays * DAY + GRACE) throw httpError(400, "One of those times is too far ahead.");
    if (!isOnGrid(ms, { lesson: product.minutes })) throw httpError(400, "One of those times isn't available.");
  }
  for (let i = 1; i < startsMs.length; i++) {
    if (startsMs[i] - startsMs[i - 1] < (product.minutes + BUFFER_MINUTES) * MIN) {
      throw httpError(400, "Two of your lessons overlap. Please pick different times.");
    }
  }
}

/** True when every lesson time is still free in all connected calendars. */
export async function allStillFree(product, startsMs) {
  const from = startsMs[0] - 3 * 3600000;
  const to = startsMs[startsMs.length - 1] + product.minutes * MIN + 3 * 3600000;
  const { busy } = await allBusy(from, to);
  return startsMs.every((s) => isFree(s, s + product.minutes * MIN, busy));
}
