/**
 * Booking settings for the 25-min taster lesson.
 * Edit this file to change your teaching hours, price or rules, then push.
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

export const LESSON_MINUTES = 25; // length of the taster lesson
export const BUFFER_MINUTES = 5; // free gap kept before and after every busy block
export const SLOT_STEP_MINUTES = 30; // a new slot starts every 30 min (09:00, 09:30, ...)
export const MIN_NOTICE_HOURS = 12; // students can't book anything sooner than this
export const HORIZON_DAYS = 21; // how far ahead students can book

export const PRICE_USD = "15.00";
export const PRODUCT_NAME = "25-min Korean Taster Lesson with Wonbin Ssem";
export const EVENT_TITLE = "Taster lesson"; // calendar event title (student name is appended)
export const CONTACT_EMAIL = "wonbinssem@gmail.com";
