import { Readable } from "node:stream";
import { BOOK_FILES, privateBlobBaseUrl } from "../_lib/books.js";
import { verifyDownloadToken } from "../_lib/book-delivery.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).send("GET only");
  const bookId = Number(Array.isArray(req.query.book) ? req.query.book[0] : req.query.book);
  const token = Array.isArray(req.query.token) ? req.query.token[0] : req.query.token;
  const file = BOOK_FILES[bookId];
  const verified = verifyDownloadToken(token);
  if (!file || !verified || !verified.bookIds.includes(bookId)) return res.status(403).send("This download link is invalid or has expired.");

  const baseUrl = privateBlobBaseUrl();
  const readToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (!baseUrl || !readToken) return res.status(503).send("The book file is temporarily unavailable. Please email wonbinssem@gmail.com.");

  try {
    const pathname = file.path.split("/").map(encodeURIComponent).join("/");
    const blob = await fetch(`${baseUrl}/${pathname}`, {
      headers: { Authorization: `Bearer ${readToken}` },
    });
    if (!blob.ok || !blob.body) {
      if (blob.status === 404) return res.status(404).send("The book file could not be found. Please email wonbinssem@gmail.com.");
      const errorBody = await blob.clone().json().catch(() => null);
      const nestedError = errorBody?.error;
      const safeDetails = [
        typeof nestedError === "string" ? nestedError : null,
        typeof nestedError?.code === "string" ? nestedError.code : null,
        typeof nestedError?.message === "string" ? nestedError.message : null,
        typeof errorBody?.code === "string" ? errorBody.code : null,
        typeof errorBody?.message === "string" ? errorBody.message : null,
      ].filter(Boolean).join(": ").slice(0, 180);
      console.error("[books] private download failed:", {
        bookId,
        status: blob.status,
        details: safeDetails || blob.headers.get("content-type") || "empty error response",
      });
      return res.status(502).send("The book file is temporarily unavailable. Please try again later.");
    }
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (blob.headers.get("content-length")) res.setHeader("Content-Length", blob.headers.get("content-length"));
    return Readable.fromWeb(blob.body).pipe(res);
  } catch (error) {
    console.error("[books] download failed:", error.message);
    return res.status(502).send("The book file is temporarily unavailable. Please try again later.");
  }
}
