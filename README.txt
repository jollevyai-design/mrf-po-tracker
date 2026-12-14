MRF & PO TRACKER — OFFLINE EDITION (iPhone)

This is an offline-first installable web app. Host the files on an HTTPS website such as GitHub Pages, open the site once in Safari while online, then use Share > Add to Home Screen.

IMPORTANT:
- Upload the CONTENTS of this folder to the ROOT of your GitHub repository. Do not upload only the ZIP.
- Required files: index.html, styles.css, app.js, manifest.json, sw.js, icon-192.png, icon-512.png.
- Open the site in Safari, wait for it to load fully, then Add to Home Screen.
- Open it once while online so the service worker can cache the app. After that, core app functions work offline.
- Records and attachments are stored in IndexedDB on this iPhone/browser only.
- Clearing Safari website data can delete records. Use Complete Backup regularly. It creates one ZIP containing all records plus actual image/PDF attachments. Store the ZIP in Files/iCloud Drive. Restore accepts the complete ZIP backup; older JSON backups without embedded attachment bytes cannot restore those attachments.
- CSV export is Excel-compatible. It is not a native .xlsx workbook.
- "Take photo" opens the iPhone camera capture flow. It is not a multi-page scanner with automatic edge detection.
- Scheduled iOS notifications are not included. Upcoming and overdue dates are shown inside the app.
- This app has no login, no cloud sync, and no account system.
