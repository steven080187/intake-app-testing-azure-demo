Offline PDF template filling requires pdf-lib.

One-time setup (internet ONCE), run this in the app folder:
curl -L "https://unpkg.com/pdf-lib/dist/pdf-lib.min.js" -o pdf-lib.min.js

After that, everything runs fully offline.


NOTE: This build includes submitAll() wiring for the Submit button on final.html.
Make sure pdf-lib.min.js is present in this folder.
