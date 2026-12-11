import { HORIZON_DAYS, LESSON_MINUTES, MIN_NOTICE_HOURS } from "../_lib/booking-config.js";
import { allBusy } from "../_lib/calendars.js";
import { isFree, isOnGrid } from "../_lib/slots.js";

/** Normalise and sanity-check a requested start time. Returns ISO string or throws. */
export function checkStart(start) {
  const ms = Date.parse(start);
  if (!Number.isFinite(ms)) throw httpError(400, "Invalid time.");
  const now = Date.now();
  // 10-minute grace so a slot chosen just before the cutoff can still be paid for
  if (ms < now + MIN_NOTICE_HOURS * 3600000 - 10 * 60000) throw httpError(409, "That time is too soon. Please pick another slot.");
  if (ms > now + (HORIZON_DAYS + 1) * 86400000) throw httpError(400, "That time is too far ahead.");
  if (!isOnGrid(ms)) throw httpError(400, "That isn't an available time.");
  return new Date(ms).toISOString();
}

export async function slotStillFree(startIso) {
  const s = Date.parse(startIso);
  const e = s + LESSON_MINUTES * 60000;
  const { busy } = await allBusy(s - 3 * 3600000, e + 3 * 3600000);
  return isFree(s, e, busy);
}

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}
