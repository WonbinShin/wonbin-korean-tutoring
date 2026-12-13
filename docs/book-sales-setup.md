# Real Korean book sales setup

Book PDFs must stay out of the public Git repository. This feature sends time-limited links to Vercel Private Blob files after PayPal confirms the order. The checkout accepts any selection of Levels 1–5 at $4.99 per book, or all five for $20.00. It calculates and checks the selected books and price on the server, then binds the PayPal order to the buyer and checkout details.

## 1. Create the private file store

In the `koreanwonbinssem` Vercel project, open **Storage → Create → Blob**, choose **Private**, and connect the store to this project in Production. Vercel adds `BLOB_READ_WRITE_TOKEN` to the project. Private Blob reads go through the server, which checks a signed seven-day purchase link before streaming the PDF.

## 2. Upload the five PDFs for a new store

Install and sign in to the Vercel CLI, link the local project to `koreanwonbinssem`, and create a local `private-book-files/` folder. Put the five source PDFs in that folder without renaming them. Then run:

```sh
bash scripts/upload-books-to-blob.sh ./private-book-files
```

The script uploads each book to its fixed private path. For Book 1, use the latest source file `RealKorean_Book1_Complete(3).pdf`. The script does not put PDFs in `public/` or commit them to Git. Copy the private Blob URL printed by the first upload and add its origin only (for example, `https://your-store.private.blob.vercel-storage.com`) to the Vercel Production environment variable `BOOK_BLOB_BASE_URL`.

Also add a unique random value as `BOOK_DOWNLOAD_SECRET` in Vercel Production. Keep it private. This signs the download links and binds a PayPal order to the selected books and buyer’s checkout details.

## 2a. Replace only Book 1 in an existing store

The updated Book 1 has 188 pages. To replace the existing private file without touching Books 2–5, download `RealKorean_Book1_Complete(3).pdf` to your computer, then run this from the linked project directory:

```sh
bash scripts/replace-book-1-blob.sh "/path/to/RealKorean_Book1_Complete(3).pdf"
```

This overwrites only `real-korean/book-1.pdf` in the private Blob store. The checkout already maps Level 1 purchases to that path, so once the upload succeeds, future Level 1 purchases receive the revised PDF. The Vercel CLI must be signed in and linked to `koreanwonbinssem` with its private Blob store connected.

## 3. Authorize Gmail delivery

The sender is `wonbinssem@gmail.com`. Gmail sends through the Gmail API using the narrow `gmail.send` scope; it does not use a ChatGPT plan or store a Gmail password.

1. In the Google Cloud project already used for booking, enable **Gmail API**, add `https://www.googleapis.com/auth/gmail.send` to the OAuth app's Data Access scopes, and add `http://127.0.0.1:53683/callback` to the OAuth client's authorized redirect URIs.
2. For production, set the OAuth consent screen to **In production**. An external app left in **Testing** issues refresh tokens that expire after seven days. Google may require verification for the sensitive `gmail.send` scope; until then, the consent screen may show an unverified-app warning.
3. In a terminal linked to this Vercel project, pull the existing OAuth client values into a local-only file and authorize the sender account:

   ```sh
   vercel env pull .env.local --environment=production
   node --env-file=.env.local scripts/google-gmail-auth.mjs
   ```

4. Sign in as `wonbinssem@gmail.com`. Copy the printed `GOOGLE_GMAIL_REFRESH_TOKEN` directly into the Vercel project's **Production** environment variables. Do not put it in Git or send it in chat. Delete `.env.local` when finished.

Google classifies `gmail.send` as a sensitive scope; depending on the OAuth app's publishing and verification state, its consent screen may show an app warning or require additional verification.

## 4. Deploy and check configuration

After the private store, `BOOK_BLOB_BASE_URL`, download secret, and Gmail token are connected, redeploy. `/api/books/config` returns `enabled: true` only when PayPal, Gmail, and private storage are all ready. If it is false, the page leaves online checkout unavailable rather than accepting a payment without a delivery path or redirecting buyers to email to place an order.

Use PayPal Sandbox credentials in a Preview environment to verify the full flow before using Live checkout. A completed order is checked against the selected books, amount, and checkout details, then captured on the server before a seven-day signed download link is emailed. A separate order summary with the buyer’s stated Korean level and optional goal is sent to `wonbinssem@gmail.com`; failure of that summary does not prevent the buyer’s download email from being delivered.

The displayed price is the amount charged for the selected digital books. PayPal’s processing fee is deducted from the seller payout; the checkout does not add a separate PayPal surcharge. Refund requests should be handled under applicable consumer rules, with the actual book previews available before payment.
