// Minimal iCalendar (.ics) parser that turns VEVENTs into busy intervals.
// Handles TZID / UTC / floating times, DURATION, EXDATE, CANCELLED,
// TRANSPARENT (free) events and common RRULEs (DAILY / WEEKLY with BYDAY /
// MONTHLY / YEARLY, INTERVAL, COUNT, UNTIL). All-day events are ignored
// unless marked busy (TRANSP:OPAQUE), matching Google Calendar's default —
// except when the title holds a time ("group lesson 22" → 22:00–23:00), which
// is blocked on that day (see title-time.js).

import { zonedToUtc, partsInTz } from "./time.js";
import { timesFromTitle } from "./title-time.js";

function unfold(text) {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
}

function parseLine(line) {
  const idx = line.indexOf(":");
  if (idx < 0) return null;
  const head = line.slice(0, idx);
  const value = line.slice(idx + 1);
  const [name, ...paramParts] = head.split(";");
  const params = {};
  for (const p of paramParts) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name: name.toUpperCase(), params, value: value.trim() };
}

/** Parse an iCal date/date-time value → { ms, allDay } (ms in UTC). */
export function parseIcsDate(value, params = {}, defaultTz = "UTC") {
  const v = value.trim();
  if (params.VALUE === "DATE" || /^\d{8}$/.test(v)) {
    const y = +v.slice(0, 4), mo = +v.slice(4, 6), d = +v.slice(6, 8);
    return { ms: zonedToUtc(y, mo, d, 0, 0, 0, defaultTz), allDay: true, y, mo, d };
  }
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(v);
  if (!m) return null;
  const [, y, mo, d, h, mi, s = "0", z] = m;
  const tz = z ? "UTC" : params.TZID || defaultTz;
  return { ms: zonedToUtc(+y, +mo, +d, +h, +mi, +s, tz), allDay: false, tz };
}

function parseDuration(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v || "");
  if (!m) return 0;
  const sign = m[1] === "-" ? -1 : 1;
  return sign * (((+m[2] || 0) * 7 + (+m[3] || 0)) * 86400 + (+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) * 1000;
}

const DAY_CODES = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

function expandRrule(rruleStr, startMs, durMs, tz, windowStart, windowEnd, exdates) {
  const r = {};
  for (const part of rruleStr.split(";")) {
    const [k, v] = part.split("=");
    if (k) r[k.toUpperCase()] = v;
  }
  const freq = r.FREQ;
  const interval = Math.max(1, +r.INTERVAL || 1);
  const count = r.COUNT ? +r.COUNT : Infinity;
  const until = r.UNTIL ? (parseIcsDate(r.UNTIL, {}, tz) || {}).ms ?? Infinity : Infinity;
  const byday = r.BYDAY
    ? r.BYDAY.split(",").map((x) => DAY_CODES[x.replace(/^[+-]?\d+/, "")]).filter((x) => x !== undefined)
    : null;

  const base = partsInTz(startMs, tz);
  const out = [];
  let produced = 0;
  const pushOcc = (ms) => {
    if (ms > until) return false;
    produced++;
    if (produced > count) return false;
    if (!exdates.has(ms) && ms + durMs > windowStart && ms < windowEnd) out.push([ms, ms + durMs]);
    return true;
  };
  const occAt = (y, mo, d) => zonedToUtc(y, mo, d, base.h, base.mi, base.s, tz);
  const HARD_LIMIT = 3000;

  if (freq === "DAILY") {
    for (let i = 0; i < HARD_LIMIT; i++) {
      const dt = new Date(Date.UTC(base.y, base.mo - 1, base.d + i * interval));
      const ms = occAt(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
      if (ms > windowEnd || !pushOcc(ms)) break;
    }
  } else if (freq === "WEEKLY") {
    const days = byday && byday.length ? byday : [base.wd];
    // start of the week containing DTSTART (Sunday-based; fine for busy blocking)
    const weekStart = new Date(Date.UTC(base.y, base.mo - 1, base.d - base.wd));
    outer: for (let w = 0; w < HARD_LIMIT; w++) {
      for (const wd of [...days].sort((a, b) => a - b)) {
        const dt = new Date(weekStart.getTime() + (w * interval * 7 + wd) * 86400000);
        const ms = occAt(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
        if (ms < startMs) continue;
        if (ms > windowEnd) break outer;
        if (!pushOcc(ms)) break outer;
      }
    }
  } else if (freq === "MONTHLY") {
    for (let i = 0; i < HARD_LIMIT; i++) {
      const dt = new Date(Date.UTC(base.y, base.mo - 1 + i * interval, 1));
      const y = dt.getUTCFullYear(), mo = dt.getUTCMonth() + 1;
      const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
      if (base.d > last) continue;
      const ms = occAt(y, mo, base.d);
      if (ms > windowEnd || !pushOcc(ms)) break;
    }
  } else if (freq === "YEARLY") {
    for (let i = 0; i < 200; i++) {
      const ms = occAt(base.y + i * interval, base.mo, base.d);
      if (ms > windowEnd || !pushOcc(ms)) break;
    }
  } else {
    pushOcc(startMs);
  }
  return out;
}

/**
 * Busy intervals [startMs, endMs] from ICS text, limited to the window.
 */
export function busyFromIcs(text, windowStart, windowEnd, defaultTz = "UTC", stats = null, titleMinutes = 60) {
  const lines = unfold(text).split("\n");
  const busy = [];
  let ev = null;
  let calTz = defaultTz;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.startsWith("X-WR-TIMEZONE:")) calTz = line.slice(14).trim() || calTz;
    if (line === "BEGIN:VEVENT") { ev = { exdates: [] }; continue; }
    if (line === "END:VEVENT") {
      if (ev) handleEvent(ev);
      ev = null;
      continue;
    }
    if (!ev) continue;
    const p = parseLine(line);
    if (!p) continue;
    if (p.name === "EXDATE") ev.exdates.push(p);
    else ev[p.name] = p;
  }

  function handleEvent(e) {
    if (!e.DTSTART) return;
    if (e.STATUS && e.STATUS.value.toUpperCase() === "CANCELLED") return;
    const st = parseIcsDate(e.DTSTART.value, e.DTSTART.params, calTz);
    if (!st) return;
    if (stats) stats.events = (stats.events || 0) + 1;
    if (st.allDay) {
      const title = (e.SUMMARY?.value || "").replace(/\\([,;\\])/g, "$1").replace(/\\n/gi, " ");
      const times = timesFromTitle(title, titleMinutes);
      if (times.length) {
        if (stats) stats.fromTitles = (stats.fromTitles || 0) + 1;
        let days = 1;
        if (e.DTEND) {
          const en = parseIcsDate(e.DTEND.value, e.DTEND.params, calTz);
          if (en && en.allDay) days = Math.max(1, Math.min(31, Math.round((Date.UTC(en.y, en.mo - 1, en.d) - Date.UTC(st.y, st.mo - 1, st.d)) / 86400000)));
        }
        for (const [a, b] of times) {
          for (let off = 0; off < days; off++) {
            const s0 = zonedToUtc(st.y, st.mo, st.d + off, Math.floor(a / 60), a % 60, 0, calTz);
            const dur = (b - a) * 60000;
            if (e.RRULE) {
              const ex = new Set();
              for (const x of e.exdates) {
                for (const v of x.value.split(",")) {
                  const d = parseIcsDate(v, x.params, calTz);
                  if (d) ex.add(d.allDay ? d.ms + a * 60000 : d.ms);
                }
              }
              busy.push(...expandRrule(e.RRULE.value, s0, dur, calTz, windowStart, windowEnd, ex));
            } else if (s0 + dur > windowStart && s0 < windowEnd) {
              busy.push([s0, s0 + dur]);
            }
          }
        }
        return;
      }
    }
    const transp = e.TRANSP ? e.TRANSP.value.toUpperCase() : st.allDay ? "TRANSPARENT" : "OPAQUE";
    if (transp === "TRANSPARENT") return;
    let endMs;
    if (e.DTEND) {
      const en = parseIcsDate(e.DTEND.value, e.DTEND.params, calTz);
      endMs = en ? en.ms : st.ms;
    } else if (e.DURATION) {
      endMs = st.ms + parseDuration(e.DURATION.value);
    } else {
      endMs = st.ms + (st.allDay ? 86400000 : 0);
    }
    const dur = Math.max(0, endMs - st.ms);
    const tz = st.tz && st.tz !== "UTC" ? st.tz : calTz;
    if (e.RRULE) {
      const ex = new Set();
      for (const x of e.exdates) {
        for (const v of x.value.split(",")) {
          const d = parseIcsDate(v, x.params, tz);
          if (d) ex.add(d.ms);
        }
      }
      busy.push(...expandRrule(e.RRULE.value, st.ms, dur, st.tz === "UTC" ? "UTC" : tz, windowStart, windowEnd, ex));
    } else if (endMs > windowStart && st.ms < windowEnd) {
      busy.push([st.ms, endMs]);
    }
  }
  return busy;
}
