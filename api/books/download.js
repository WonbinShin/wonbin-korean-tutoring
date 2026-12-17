import { Readable } from "node:stream";
import { get } from "@vercel/blob";
import { BOOK_FILES, downloadsConfigured } from "../_lib/books.js";
import { verifyDownloadToken } from "../_lib/book-delivery.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).send("GET only");
  const bookId = Number(Array.isArray(req.query.book) ? req.query.book[0] : req.query.book);
  const token = Array.isArray(req.query.token) ? req.query.token[0] : req.query.token;
  const file = BOOK_FILES[bookId];
  const verified = verifyDownloadToken(token);
  if (!file || !verified || !verified.bookIds.includes(bookId)) return res.status(403).send("This download link is invalid or has expired.");

  if (!downloadsConfigured()) return res.status(503).send("The book file is temporarily unavailable. Please email wonbinssem@gmail.com.");

  try {
    // Use Vercel's SDK so the connected store and its OIDC credentials are
    // resolved by the supported private-Blob flow.
    const blob = await get(file.path, { access: "private", useCache: false });
    if (!blob || blob.statusCode !== 200 || !blob.stream) {
      console.warn("[books] private download not found:", { bookId });
      return res.status(404).send("The book file could not be found. Please email wonbinssem@gmail.com.");
    }

    res.setHeader("Content-Type", blob.blob.contentType || "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (blob.headers.get("content-length")) res.setHeader("Content-Length", blob.headers.get("content-length"));
    return Readable.fromWeb(blob.stream).pipe(res);
  } catch (error) {
    const name = typeof error?.name === "string" ? error.name : "BlobError";
    const code = typeof error?.code === "string" ? error.code : null;
    console.error("[books] private download failed:", { bookId, name, code });
    return res.status(502).send("The book file is temporarily unavailable. Please try again later.");
  }
}
