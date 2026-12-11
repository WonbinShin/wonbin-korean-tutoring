// Reads busy time from Google Calendar (API), Naver Calendar (CalDAV) and any
// extra .ics URLs, and creates the lesson event in Google Calendar.
//
// Environment variables (Vercel → Settings → Environment Variables):
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN  (required)
//   GOOGLE_CALENDAR_ID        calendar that receives lesson events (default "primary")
//   GOOGLE_BUSY_CALENDAR_IDS  extra Google calendars to block, comma separated (optional)
//   NAVER_CALDAV_USER         Naver ID (optional)
//   NAVER_CALDAV_PASSWORD     Naver app password for CalDAV (optional)
//   NAVER_CALDAV_CALENDAR_URLS  only if auto-discovery fails, comma separated (optional)
//   EXTRA_ICS_URLS            any other secret iCal (.ics) links, comma separated (optional)

import { busyFromIcs } from "./ics.js";
import { TEACHER_TZ, TITLE_TIME_MINUTES } from "./booking-config.js";

const list = (v) => (v || "").split(",").map((s) => s.trim()).filter(Boolean);

export function googleConfigured() {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN);
}

let cachedToken = null;
export async function googleToken() {
  if (cachedToken && cachedToken.exp > Date.now() + 60000) return cachedToken.value;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Google token: " + ([j.error, j.error_description].filter(Boolean).join(" / ") || r.status));
  cachedToken = { value: j.access_token, exp: Date.now() + (j.expires_in || 3000) * 1000 };
  return cachedToken.value;
}

const mainCalendar = () => process.env.GOOGLE_CALENDAR_ID || "primary";

async function googleBusy(fromMs, toMs) {
  const token = await googleToken();
  const ids = [mainCalendar(), ...list(process.env.GOOGLE_BUSY_CALENDAR_IDS)];
  const r = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      timeMin: new Date(fromMs).toISOString(),
      timeMax: new Date(toMs).toISOString(),
      items: ids.map((id) => ({ id })),
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Google freeBusy: " + (j.error?.message || r.status));
  const busy = [];
  for (const [id, cal] of Object.entries(j.calendars || {})) {
    if (cal.errors?.length) throw new Error(`Google calendar ${id}: ${cal.errors[0].reason}`);
    for (const b of cal.busy || []) busy.push([Date.parse(b.start), Date.parse(b.end)]);
  }
  return busy;
}

// ---------- Naver CalDAV ----------
const NAVER_BASE = "https://caldav.calendar.naver.com";

function naverAuth() {
  const u = process.env.NAVER_CALDAV_USER, p = process.env.NAVER_CALDAV_PASSWORD;
  if (!u || !p) return null;
  return "Basic " + Buffer.from(`${u}:${p}`).toString("base64");
}

async function dav(url, method, body, depth, auth) {
  const r = await fetch(url, {
    method,
    headers: { Authorization: auth, "Content-Type": "application/xml; charset=utf-8", Depth: String(depth) },
    body,
  });
  const text = await r.text();
  if (r.status >= 400) throw new Error(`Naver CalDAV ${method} ${r.status}`);
  return text;
}

const hrefIn = (xml, tag) => {
  const m = new RegExp(`<(?:\\w+:)?${tag}[^>]*>\\s*<(?:\\w+:)?href[^>]*>([^<]+)<`, "i").exec(xml);
  return m ? m[1].trim() : null;
};
const abs = (href) => (href.startsWith("http") ? href : NAVER_BASE + href);

let naverCalendars = null;
async function discoverNaver(auth) {
  if (naverCalendars) return naverCalendars;
  const manual = list(process.env.NAVER_CALDAV_CALENDAR_URLS);
  if (manual.length) return (naverCalendars = manual);
  const p1 = await dav(NAVER_BASE + "/", "PROPFIND",
    `<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:current-user-principal/></d:prop></d:propfind>`, 0, auth);
  const principal = hrefIn(p1, "current-user-principal");
  if (!principal) throw new Error("Naver CalDAV: no principal");
  const p2 = await dav(abs(principal), "PROPFIND",
    `<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-home-set/></d:prop></d:propfind>`, 0, auth);
  const home = hrefIn(p2, "calendar-home-set");
  if (!home) throw new Error("Naver CalDAV: no calendar home");
  const p3 = await dav(abs(home), "PROPFIND",
    `<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:displayname/></d:prop></d:propfind>`, 1, auth);
  const cals = [];
  for (const resp of p3.split(/<(?:\w+:)?response[\s>]/i).slice(1)) {
    if (!/<(?:\w+:)?calendar[\s/>]/i.test(resp)) continue; // only calendar collections
    const m = /<(?:\w+:)?href[^>]*>([^<]+)</i.exec(resp);
    if (m) cals.push(abs(m[1].trim()));
  }
  if (!cals.length) throw new Error("Naver CalDAV: no calendars found");
  return (naverCalendars = cals);
}

const icsStamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const decodeXml = (t) =>
  t.replace(/^\s*<!\[CDATA\[/, "").replace(/\]\]>\s*$/, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Split a multistatus body into { href, data } items (data = iCal text or null). */
function davItems(xml) {
  return xml.split(/<(?:\w+:)?response[\s>]/i).slice(1).map((r) => {
    const href = /<(?:\w+:)?href[^>]*>([^<]+)</i.exec(r);
    const data = /<(?:\w+:)?calendar-data[^>]*>([\s\S]*?)<\/(?:\w+:)?calendar-data>/i.exec(r);
    return { href: href ? href[1].trim() : null, data: data ? decodeXml(data[1]) : null };
  });
}

const VEVENT_FILTER = (range) => `<c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT">${range}</c:comp-filter></c:comp-filter></c:filter>`;
const queryBody = (range) => `<?xml version="1.0" encoding="utf-8"?>
<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop>${VEVENT_FILTER(range)}</c:calendar-query>`;
const multigetBody = (hrefs) => `<?xml version="1.0" encoding="utf-8"?>
<c:calendar-multiget xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop>${hrefs.map((h) => `<d:href>${h}</d:href>`).join("")}</c:calendar-multiget>`;

async function multiget(url, hrefs, auth) {
  const out = [];
  for (let i = 0; i < hrefs.length; i += 50) {
    out.push(...davItems(await dav(url, "REPORT", multigetBody(hrefs.slice(i, i + 50)), 1, auth)).filter((x) => x.data));
  }
  return out;
}

/**
 * Event iCal texts for one calendar. Tries, in order:
 *   1. calendar-query with a time range
 *   2. if only links came back → calendar-multiget for them
 *   3. if nothing came back → calendar-query without a time range, then a full
 *      listing + multiget (the parser keeps only events inside the window)
 */
async function naverCalendarEvents(url, fromMs, toMs, auth, dbg) {
  const range = `<c:time-range start="${icsStamp(fromMs)}" end="${icsStamp(toMs)}"/>`;
  let items = davItems(await dav(url, "REPORT", queryBody(range), 1, auth)).filter((x) => x.href && !x.href.endsWith("/"));
  dbg.query = items.length;
  if (items.length && !items.some((x) => x.data)) {
    items = await multiget(url, items.map((x) => x.href), auth);
    dbg.via = "multiget";
  }
  if (!items.length) {
    items = davItems(await dav(url, "REPORT", queryBody(""), 1, auth)).filter((x) => x.href && !x.href.endsWith("/"));
    dbg.queryAll = items.length;
    if (items.length && !items.some((x) => x.data)) items = await multiget(url, items.map((x) => x.href), auth);
    if (!items.length) {
      const listing = davItems(await dav(url, "PROPFIND", `<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:getetag/></d:prop></d:propfind>`, 1, auth))
        .map((x) => x.href).filter((h) => h && /\.ics$/i.test(h));
      dbg.listing = listing.length;
      items = listing.length ? await multiget(url, listing, auth) : [];
    }
    dbg.via = "full";
  }
  dbg.withData = items.filter((x) => x.data).length;
  return items.map((x) => x.data).filter(Boolean);
}

async function naverBusy(fromMs, toMs, stats) {
  const auth = naverAuth();
  if (!auth) return [];
  stats.connected = true;
  const cals = await discoverNaver(auth);
  const busy = [];
  stats.perCalendar = [];
  for (const url of cals) {
    const dbg = {};
    stats.perCalendar.push(dbg);
    try {
      for (const ics of await naverCalendarEvents(url, fromMs, toMs, auth, dbg)) {
        busy.push(...busyFromIcs(ics, fromMs, toMs, TEACHER_TZ, stats, TITLE_TIME_MINUTES));
      }
    } catch (e) {
      dbg.error = e.message.slice(0, 80);
    }
  }
  stats.calendars = cals.length;
  stats.events = stats.events || 0;
  stats.fromTitles = stats.fromTitles || 0;
  return busy;
}

async function icsBusy(fromMs, toMs, stats) {
  const busy = [];
  for (const url of list(process.env.EXTRA_ICS_URLS)) {
    stats.connected = true;
    const r = await fetch(url.replace(/^webcal:/, "https:"));
    if (!r.ok) throw new Error(`ICS ${r.status}`);
    busy.push(...busyFromIcs(await r.text(), fromMs, toMs, TEACHER_TZ, stats, TITLE_TIME_MINUTES));
  }
  return busy;
}

/**
 * All busy intervals across every connected calendar.
 * Google is required; Naver and extra ICS failures are reported in `warnings`
 * so one flaky source never takes the whole booking page down.
 */
export async function allBusy(fromMs, toMs) {
  const busy = await googleBusy(fromMs, toMs);
  const warnings = [];
  // counts only (no titles), shown in /api/booking/availability for setup checks
  const sources = { naver: { connected: false }, ics: { connected: false } };
  for (const [name, fn] of [["naver", naverBusy], ["ics", icsBusy]]) {
    try {
      busy.push(...(await fn(fromMs, toMs, sources[name])));
    } catch (e) {
      warnings.push(`${name}: ${e.message}`);
    }
  }
  return { busy, warnings, sources };
}

// ---------- events ----------
const eventsUrl = () =>
  `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(mainCalendar())}/events`;

async function listEvents(params) {
  const token = await googleToken();
  const u = new URL(eventsUrl());
  for (const [k, v] of params) u.searchParams.append(k, v);
  const r = await fetch(u, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json();
  if (!r.ok) throw new Error("Google events.list: " + (j.error?.message || r.status));
  return j.items || [];
}

/** Every event created for a PayPal order (1 for a taster, up to 4 for a package). */
export function findEventsByOrder(orderId) {
  return listEvents([
    ["privateExtendedProperty", `paypalOrderId=${orderId}`],
    ["singleEvents", "true"],
    ["maxResults", "20"],
  ]);
}

/** Paid taster lessons booked with this email since sinceMs (past or upcoming). */
export function findTasters(email, sinceMs) {
  return listEvents([
    ["privateExtendedProperty", "product=taster"],
    ["privateExtendedProperty", `studentEmail=${email}`],
    ["timeMin", new Date(sinceMs).toISOString()],
    ["singleEvents", "true"],
    ["maxResults", "20"],
  ]);
}

export async function patchEvent(eventId, body) {
  const token = await googleToken();
  const r = await fetch(`${eventsUrl()}/${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Google events.patch: " + (j.error?.message || r.status));
  return j;
}

export async function createLessonEvent({ startMs, endMs, title, description, studentEmail, orderId, product, lessonIndex }) {
  const token = await googleToken();
  const r = await fetch(`${eventsUrl()}?conferenceDataVersion=1&sendUpdates=all`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      summary: title,
      description,
      start: { dateTime: new Date(startMs).toISOString() },
      end: { dateTime: new Date(endMs).toISOString() },
      attendees: [{ email: studentEmail }],
      reminders: { useDefault: true },
      extendedProperties: {
        private: {
          paypalOrderId: orderId,
          source: "wonbinssem.com",
          product,
          studentEmail,
          lessonIndex: String(lessonIndex),
        },
      },
      conferenceData: { createRequest: { requestId: `${orderId}-${lessonIndex}`, conferenceSolutionKey: { type: "hangoutsMeet" } } },
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Google events.insert: " + (j.error?.message || r.status));
  return j;
}
