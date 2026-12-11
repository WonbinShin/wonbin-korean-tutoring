#!/usr/bin/env node
/**
 * One-time helper: get a Google refresh token for the booking calendar.
 *
 *   node scripts/google-auth.mjs <GOOGLE_CLIENT_ID> <GOOGLE_CLIENT_SECRET>
 *
 * 1. A Google sign-in link is printed. Open it, choose the Google account whose
 *    calendar should receive lessons, and allow access.
 * 2. The refresh token is printed. Paste it into Vercel as GOOGLE_REFRESH_TOKEN.
 *
 * The OAuth client must be of type "Desktop app" (Google Cloud Console →
 * APIs & Services → Credentials). No packages needed; uses Node 18+.
 */
import http from "node:http";

const [clientId, clientSecret] = process.argv.slice(2);
if (!clientId || !clientSecret) {
  console.error("Usage: node scripts/google-auth.mjs <CLIENT_ID> <CLIENT_SECRET>");
  process.exit(1);
}
const PORT = 53682;
const redirect = `http://127.0.0.1:${PORT}/callback`;
const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
auth.search = new URLSearchParams({
  client_id: clientId,
  redirect_uri: redirect,
  response_type: "code",
  access_type: "offline",
  prompt: "consent",
  scope: "https://www.googleapis.com/auth/calendar",
}).toString();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, redirect);
  if (url.pathname !== "/callback") return res.end();
  const code = url.searchParams.get("code");
  if (!code) {
    res.end("No code: " + (url.searchParams.get("error") || "unknown"));
    return;
  }
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirect, grant_type: "authorization_code" }),
  });
  const j = await r.json();
  if (!j.refresh_token) {
    res.end("Failed: " + JSON.stringify(j));
    console.error(j);
  } else {
    res.end("Done. Go back to the terminal and copy the refresh token.");
    console.log("\nGOOGLE_REFRESH_TOKEN=" + j.refresh_token + "\n");
  }
  server.close();
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("\nOpen this link in your browser and allow calendar access:\n\n" + auth.toString() + "\n");
});
