// Time-zone helpers using only Intl (no dependencies).

const dtfCache = new Map();
function dtf(tz) {
  if (!dtfCache.has(tz)) {
    dtfCache.set(
      tz,
      new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        weekday: "short",
      })
    );
  }
  return dtfCache.get(tz);
}

const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Wall-clock parts of a UTC instant (ms) in a time zone. */
export function partsInTz(ms, tz) {
  const p = {};
  for (const { type, value } of dtf(tz).formatToParts(new Date(ms))) p[type] = value;
  return {
    y: +p.year,
    mo: +p.month,
    d: +p.day,
    h: +p.hour % 24,
    mi: +p.minute,
    s: +p.second,
    wd: WD[p.weekday],
  };
}

/** Offset (ms) of tz from UTC at instant ms. */
export function tzOffset(ms, tz) {
  const p = partsInTz(ms, tz);
  const asUtc = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** UTC ms for a wall-clock time in tz. */
export function zonedToUtc(y, mo, d, h = 0, mi = 0, s = 0, tz = "UTC") {
  if (!tz || tz === "UTC" || tz === "Z") return Date.UTC(y, mo - 1, d, h, mi, s);
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  let ms = guess - tzOffset(guess, tz);
  // second pass handles DST edges
  ms = guess - tzOffset(ms, tz);
  return ms;
}

export function isValidTz(tz) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
