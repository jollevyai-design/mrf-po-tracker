# MRF & PO Tracker — iPhone PWA (Private)

This is a browser-installable iPhone web app. It does not require a Mac or App Store installation. Once hosted on HTTPS, open it in Safari and use Share → Add to Home Screen.

## Included
- Private email/password account through Supabase Auth
- Cloud records with owner-only database access policies
- MRF number, PO number, supplier, description, request date, delivery date, status and notes
- Create, edit, delete, search, filter
- Dashboard totals, overdue watchlist, upcoming deliveries
- Reports and Excel-compatible CSV export
- Attach PDF or camera image; upload to private cloud Storage
- Refresh cloud records every 30 seconds while app is open
- iPhone Home Screen PWA shell

## Limitations
- This is a PWA, not a native App Store app.
- CSV opens in Excel/Numbers; it is not a native `.xlsx` workbook.
- Safari camera input captures a photo or selects a file. For automatic edge detection/cropping, scan with iPhone Notes and attach the resulting PDF.
- Reminders in this starter are checked while the app is open. Background push requires a separate push service.
- Hosting and Supabase setup are still required; this ZIP is source code, not a live hosted website.

## Setup — no Mac required
1. Create a Supabase project at https://supabase.com.
2. Run `Backend/schema.sql` in Supabase SQL Editor.
3. In Project Settings → API, copy the Project URL and anon/public (publishable) key. Never use the service-role secret key.
4. Host the website files (`index.html`, `styles.css`, `app.js`, `manifest.webmanifest`, `sw.js`, and both icon PNGs) on an HTTPS host such as GitHub Pages or Netlify.
5. Open the hosted HTTPS URL in Safari. Enter the Supabase URL and public key on the setup screen.
6. Create your private account and sign in. Use the same account on each iPhone.
7. Safari Share → Add to Home Screen.

## Scanner workflow
Tap New → Scan / attach document. For multipage edge detection, use iPhone Notes → Scan Documents → save PDF → attach the PDF here.

## Security
SQL uses Supabase Auth and row-level security. The anon/public key is intended for browser apps only with RLS enabled. Never expose the service-role key.
