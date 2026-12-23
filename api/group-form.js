// Tells the site whether a group-class Google Form still accepts responses.
// Google redirects a closed form from /viewform to /closedform.
const FORMS = {
  "jan-2027":
    "https://docs.google.com/forms/d/e/1FAIpQLSe5vN0Oi3C4249FMiAAp1X42C3J8GVu6WD0aIMYvTt7k8_yTw/viewform",
};

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "GET only" });
  const url = Object.hasOwn(FORMS, req.query.id) ? FORMS[req.query.id] : null;
  if (!url) return res.status(404).json({ error: "Unknown form" });

  let open = null; // null = could not tell
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const path = new URL(r.url).pathname;
    if (path.endsWith("/closedform")) open = false;
    else if (r.ok && path.endsWith("/viewform")) open = true;
    await r.body?.cancel();
  } catch {
    // leave open as null
  }

  res.setHeader(
    "Cache-Control",
    open === null ? "no-store" : "public, s-maxage=300, stale-while-revalidate=60",
  );
  return res.status(200).json({ open });
}
