// Reads lesson times written in an event title, for all-day events that have
// no real time set, e.g. "group lesson 22" → 22:00–23:00.
//
// Understood:  22 · 22시 · 9시반 · 9시 30분 · 21:30 · 9pm · 20-21 · 14시~16시 · 21:30-22:20
// Ignored:     numbers glued to other text or followed by 회/주/번/일/월/년/명/개/% …
//              (TOPIK 109회, 3주차, D-3, v2, 1:1)
// Every time found is blocked (more than one → all of them), each for
// defaultMinutes unless a range gives the end.

const PRE = "(^|[\\s(\\[,·|])";
const END = "(?=$|[\\s)\\],.!·|])";
const TIME = "(\\d{1,2})(?::([0-5]\\d))?\\s*(시\\s*반|시\\s*(\\d{1,2})\\s*분|시|[ap]\\.?m\\.?)?";
const RANGE_RE = new RegExp(`${PRE}${TIME}\\s*[-~–]\\s*${TIME}${END}`, "gi");
const SINGLE_RE = new RegExp(`${PRE}${TIME}${END}`, "gi");

function toMinutes(h, m, suffix, korMin) {
  let hour = +h;
  let min = m ? +m : 0;
  const s = (suffix || "").toLowerCase().replace(/[\s.]/g, "");
  if (s === "시반") min = 30;
  else if (s.startsWith("시") && korMin) min = +korMin;
  else if (s === "pm" && hour < 12) hour += 12;
  else if (s === "am" && hour === 12) hour = 0;
  if (hour > 24 || min > 59) return null;
  return hour * 60 + min;
}

/** → list of [startMinute, endMinute] within the day, or [] when the title has no time. */
export function timesFromTitle(title, defaultMinutes = 60) {
  if (!title) return [];
  let text = String(title);
  const out = [];
  text = text.replace(RANGE_RE, (whole, pre, h1, m1, s1, k1, h2, m2, s2, k2) => {
    const a = toMinutes(h1, m1, s1, k1);
    let b = toMinutes(h2, m2, s2 || s1, k2);
    // "9-10pm" style: carry pm to the start when it makes sense
    if (a !== null && b !== null && /p/i.test(s2 || "") && !s1 && a + 12 * 60 < b) {
      out.push([a + 12 * 60, b]);
      return pre + " ";
    }
    if (a !== null && b !== null && b > a) {
      out.push([a, b]);
      return pre + " ";
    }
    return whole;
  });
  for (const m of text.matchAll(SINGLE_RE)) {
    const a = toMinutes(m[2], m[3], m[4], m[5]);
    if (a !== null && a < 24 * 60) out.push([a, Math.min(a + defaultMinutes, 24 * 60)]);
  }
  return out;
}
