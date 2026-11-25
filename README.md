# Microtopic Mastery: Question Author Training

Training portal for doctors writing Microtopic Question Banks. Doctors read the guide in timed parts, pass a quiz, and write a short explanation for each section. They then get a certificate with a QR code that proves it is genuine.

## How it works
- **Sign in:** name only. Progress is saved in the browser (`localStorage`), so closing or restarting and reopening returns the doctor to the same page, with reading timers preserved.
- **Reading:** content comes straight from `MQB Guide/*.docx` (text, tables, images, callouts). Each part needs 5 minutes on the page. The timer pauses when the tab is hidden or unfocused.
- **Quiz:** the checkpoint quiz from the Word file. 80% to pass. Correct answers are never shown; wrong questions are listed.
- **Explanation:** at least 40 words per section, saved on the server. The next section unlocks after it is sent.
- **Certificate:** issued by the server only when all explanations are on record. The QR opens `/verify`.
- **Reviewers:** `/admin` (password) lists every doctor's explanations.

## Updating the content
Edit the Word files, then run `python scripts/build_content.py`. It rewrites `src/data/modulesData.ts`, `api/_units.ts` and `public/guide-images/`. Never edit those by hand.

## Vercel setup
Add an Upstash Redis store from the Vercel Marketplace, then set these environment variables:

| Name | Purpose |
|---|---|
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Set by the integration (the `KV_REST_API_*` names also work) |
| `CERT_SECRET` | Long random string that signs certificates. Never change it after issuing. |
| `ADMIN_PASSWORD` | Password for `/admin` |

Local run with the API: `npx vercel dev`. UI only: `npm run dev`.

## Known limits
- Quiz answers ship in the page code, so a technical user could find them.
- The server cannot check quiz passes; it checks that every explanation was submitted.
- Progress is per browser. Clearing site data restarts the doctor.
