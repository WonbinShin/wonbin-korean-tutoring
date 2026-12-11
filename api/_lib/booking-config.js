/**
 * Booking settings. Edit this file to change hours, prices or rules, then push.
 *
 * Times below are in TEACHER_TZ (your own time zone). Students always see
 * the slots converted to their own time zone on the website.
 */
export const TEACHER_TZ = "Asia/Seoul";

// When students may book, per weekday (0 = Sunday ... 6 = Saturday).
// Each entry is a list of [start, end] windows in TEACHER_TZ, "HH:MM".
// Anything already in your Google / Naver calendars is removed automatically,
// so these windows can be generous.
export const WEEKLY_HOURS = {
  0: [["09:00", "23:00"]], // Sun
  1: [["09:00", "23:00"]], // Mon
  2: [["09:00", "23:00"]], // Tue
  3: [["09:00", "23:00"]], // Wed
  4: [["09:00", "23:00"]], // Thu
  5: [["09:00", "23:00"]], // Fri
  6: [["09:00", "23:00"]], // Sat
};

export const BUFFER_MINUTES = 5; // free gap kept before and after every busy block
export const SLOT_STEP_MINUTES = 30; // a new slot starts every 30 min (09:00, 09:30, ...)
export const MIN_NOTICE_HOURS = 12; // students can't book anything sooner than this
export const CONTACT_EMAIL = "wonbinssem@gmail.com";

// All-day events with a time in the title ("group lesson 22") block that time
// for this many minutes (a range like "20-21" or "14시~16시" uses its own end).
export const TITLE_TIME_MINUTES = 60;

/**
 * What students can buy.
 *   minutes        length of each lesson
 *   lessons        how many times the student picks
 *   firstWithinDays  the first lesson must start within this many days
 *   horizonDays    every lesson must start within this many days
 */
export const PRODUCTS = {
  taster: {
    price: "15.00",
    minutes: 25,
    lessons: 1,
    firstWithinDays: 21,
    horizonDays: 21,
    paypalName: "25-min Korean Taster Lesson with Wonbin Ssem",
    eventTitle: "Taster lesson",
  },
  package: {
    price: "119.99",
    minutes: 50,
    lessons: 4,
    firstWithinDays: 21,
    horizonDays: 42,
    paypalName: "4-week 1:1 Korean Lessons with Wonbin Ssem (4 x 50 min)",
    eventTitle: "1:1 lesson",
  },
};

// A student who paid for a taster within this many days (same email) gets the
// taster refunded automatically when they buy the package.
export const TASTER_REFUND_WINDOW_DAYS = 60;

export function getProduct(id) {
  const p = PRODUCTS[id];
  if (!p) return null;
  return { id, ...p };
}
