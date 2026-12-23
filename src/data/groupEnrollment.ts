// The group class that is enrolling right now.
// Next month: update this object and the matching entry in api/group-form.js.
export const ENROLLMENT = {
  id: "jan-2027",
  month: "January",
  theme: "At Home in Korea",
  tagline: "Housing & daily life in Korea, in 4 live lessons.",
  level: "Early-Intermediate",
  formUrl:
    "https://docs.google.com/forms/d/e/1FAIpQLSe5vN0Oi3C4249FMiAAp1X42C3J8GVu6WD0aIMYvTt7k8_yTw/viewform",
  // Never advertise past the last lesson, even if the form is left open.
  endsAt: "2027-01-24T11:00:00+09:00",
  price: "$48",
  priceNote: "4 × 50 min · max 4 per group",
  weeks: [
    { en: "Finding a place", detail: "Rent vs buy, city or country, and what's included." },
    { en: "Moving in", detail: "Furniture, appliances, and where to buy things." },
    { en: "Your neighborhood", detail: "Quiet or lively, walkable, and what's nearby." },
    { en: "The people next door", detail: "Neighbors, holidays & cultural differences." },
  ],
  groups: [
    { day: "Saturdays", time: "10:00 PM KST", dates: "Jan 2, 9, 16, 23" },
    { day: "Sundays", time: "10:00 AM KST", dates: "Jan 3, 10, 17, 24" },
  ],
};
