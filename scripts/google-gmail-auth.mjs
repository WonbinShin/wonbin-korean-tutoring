#!/usr/bin/env node
/**
 * One-time OAuth grant for the order-delivery email sender.
 *
 * Run after loading GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET from the linked
 * Vercel project. The consent is limited to sending email with Gmail.
 */
import http from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error("Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET. Load the project environment first.");
  process.exit(1);
}

const port = 53683;
const redirect = `http://127.0.0.1:${port}/callback`;
const expectedState = randomBytes(24).toString("base64url");
const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
auth.search = new URLSearchParams({
  client_id: clientId,
  redirect_uri: redirect,
  response_type: "code",
  access_type: "offline",
  prompt: "consent",
  scope: "https://www.googleapis.com/auth/gmail.send",
  state: expectedState,
}).toString();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, redirect);
  if (url.pathname !== "/callback") return res.end("Waiting for Google sign-in…");
  const receivedState = url.searchParams.get("state") || "";
  const stateA = Buffer.from(receivedState);
  const stateB = Buffer.from(expectedState);
  if (stateA.length !== stateB.length || !timingSafeEqual(stateA, stateB)) {
    res.statusCode = 400;
    res.end("The sign-in check did not match. Close this page and try again.");
    server.close();
    return;
  }
  const code = url.searchParams.get("code");
  if (!code) {
    res.statusCode = 400;
    res.end("Google authorization was not completed. You can close this tab.");
    console.error("Google sign-in failed:", url.searchParams.get("error") || "unknown error");
    server.close();
    return;
  }

  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirect, grant_type: "authorization_code" }),
    });
    const token = await response.json();
    if (!response.ok || !token.refresh_token) throw new Error(token.error_description || token.error || "Google did not return a refresh token.");
    res.end("Connected. Return to the terminal; copy the refresh token into Vercel as GOOGLE_GMAIL_REFRESH_TOKEN.");
    console.log("\nGOOGLE_GMAIL_REFRESH_TOKEN=" + token.refresh_token + "\n");
  } catch (error) {
    res.statusCode = 500;
    res.end("Could not complete Google authorization. Check the terminal and try again.");
    console.error("Google authorization failed:", error.message);
  } finally {
    server.close();
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log("\nSign in to wonbinssem@gmail.com and allow send-only access:\n\n" + auth.toString() + "\n");
  console.log("This local callback listens only on 127.0.0.1 until authorization finishes.\n");
});
