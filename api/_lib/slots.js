// Turns weekly hours + busy intervals into bookable start times (UTC ms).

import { TEACHER_TZ, WEEKLY_HOURS, BUFFER_MINUTES, SLOT_STEP_MINUTES, MIN_NOTICE_HOURS } from "./booking-config.js";
import { partsInTz, zonedToUtc } from "./time.js";

const MIN = 60000;

export function bookingWindow(horizonDays, nowMs = Date.now()) {
  return { from: nowMs, to: nowMs + (horizonDays + 1) * 86400000 };
}

/** Is [start, end) free given busy intervals (with buffer on both sides)? */
export function isFree(startMs, endMs, busy, bufferMs = BUFFER_MINUTES * MIN) {
  for (const [bs, be] of busy) {
    if (startMs < be + bufferMs && endMs > bs - bufferMs) return false;
  }
  return true;
}

/** Does a start time fall on the slot grid inside the weekly hours? */
export function isOnGrid(startMs, cfg = {}) {
  const tz = cfg.tz || TEACHER_TZ;
  const hours = cfg.hours || WEEKLY_HOURS;
  const p = partsInTz(startMs, tz);
  if (p.s !== 0 || p.mi % (cfg.step || SLOT_STEP_MINUTES) !== 0) return false;
  const startMin = p.h * 60 + p.mi;
  const endMin = startMin + cfg.lesson;
  return (hours[p.wd] || []).some(([a, b]) => {
    const [ah, am] = a.split(":").map(Number);
    const [bh, bm] = b.split(":").map(Number);
    return startMin >= ah * 60 + am && endMin <= bh * 60 + bm;
  });
}

/**
 * cfg: { lesson (minutes, required), horizon (days, required), tz?, hours?, step?, notice?, buffer? }
 */
export function computeSlots(busy, nowMs, cfg) {
  const tz = cfg.tz || TEACHER_TZ;
  const hours = cfg.hours || WEEKLY_HOURS;
  const lesson = cfg.lesson * MIN;
  const step = (cfg.step || SLOT_STEP_MINUTES) * MIN;
  const earliest = nowMs + (cfg.notice ?? MIN_NOTICE_HOURS) * 3600000;
  const latest = nowMs + cfg.horizon * 86400000;
  const today = partsInTz(nowMs, tz);
  const out = [];
  for (let i = 0; i <= cfg.horizon; i++) {
    const day = new Date(Date.UTC(today.y, today.mo - 1, today.d + i));
    const y = day.getUTCFullYear(), mo = day.getUTCMonth() + 1, d = day.getUTCDate();
    const wd = day.getUTCDay();
    for (const [a, b] of hours[wd] || []) {
      const [ah, am] = a.split(":").map(Number);
      const [bh, bm] = b.split(":").map(Number);
      const winStart = zonedToUtc(y, mo, d, ah, am, 0, tz);
      const winEnd = zonedToUtc(y, mo, d, bh, bm, 0, tz);
      for (let s = winStart; s + lesson <= winEnd; s += step) {
        if (s < earliest || s > latest) continue;
        if (isFree(s, s + lesson, busy, (cfg.buffer ?? BUFFER_MINUTES) * MIN)) out.push(s);
      }
    }
  }
  return out;
}
