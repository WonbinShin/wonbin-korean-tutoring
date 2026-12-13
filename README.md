# Real Korean bookstore implementation

This folder contains the website component, Vercel Functions, real-page preview images, and setup instructions for the Real Korean book page.

## Apply to the site

Copy the folders in this package into the repository root of `WonbinShin/wonbin-korean-tutoring`, preserving their paths. The project already provides the React, PayPal, and Vercel runtime used by this code.

The package does not include the five source PDFs or any credentials. PDFs belong in a **private** Vercel Blob store and must not be added to `public/` or committed to Git.

Follow `docs/book-sales-setup.md` before enabling live purchases. Until PayPal, private storage, and Gmail delivery are all configured, checkout stays visibly unavailable; the page never redirects buyers to email to purchase.
