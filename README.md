# Microtopic Mastery: Question Author Training

Training and testing portal for doctors writing Microtopic Question Banks. Admins issue candidate IDs, candidates read the guide, take proctored tests and write explanations, and earn a certificate with a QR code that proves it is genuine.

## How it works
- **Sign in:** admin-issued candidate ID + PIN (`MTM-XXXXXXXX`). Five wrong PINs lock that ID for 15 minutes. Sessions last 12 hours. Progress is stored on the server, so candidates continue on any device.
- **Reading:** content comes straight from `MQB Guide/*.docx`. No reading timer.
- **Test player:** every quiz and test runs through the same server-graded player.
  - The server holds the answer key, timer and attempt record. Questions arrive without answers, shuffled per attempt.
  - Fullscreen is required. Leaving the window or fullscreen, copying, or pressing a screenshot key is a violation. After the test's violation limit the attempt auto-submits and fails.
  - Answers autosave. A closed browser can resume the same attempt until the server deadline.
  - Candidate name and ID are watermarked over every page.
- **Training quizzes:** one per unit (80% to pass), generated from the Word files. Passing is required before the explanation and certificate; the server checks this.
- **Custom tests:** admins create them in `/admin` (time limit, pass mark, attempts, violation limit, shuffle, publish). Candidates see them under **Tests**.
- **Explanation:** at least 40 words per unit, saved on the server.
- **Certificate:** issued only when every quiz is passed and every explanation is on record. The QR opens `/verify`.
- **Integrity during reading:** copy, select, save, print and right-click are blocked; the page blurs when the tab loses focus; tab switches, copy attempts and PrintScreen are logged.

## Admin (`/admin`)
- **Candidates:** create IDs in bulk (PINs are shown once, with copy and CSV), reset PINs, disable accounts, and open a candidate to see every attempt (per-question responses, violations), explanations and reading activity.
- **Tests:** create, edit, publish and delete custom tests.
- **Results:** every submitted attempt, with CSV export.

## Updating the content
Edit the Word files, then run `python scripts/build_content.py`. It rewrites `src/data/modulesData.ts`, `api/_units.ts`, `api/_quizzes.ts` (answer keys, server only) and `public/guide-images/`. Never edit those by hand.

## Vercel setup
Add a Redis store (Upstash from the Vercel Marketplace, or any `REDIS_URL`), then set:

| Name | Purpose |
|---|---|
| `REDIS_URL` or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | Storage (`KV_REST_API_*` also work) |
| `CERT_SECRET` | Long random string (16+ chars) that signs certificates and sessions. Never change it after issuing certificates. |
| `ADMIN_PASSWORD` | Password for `/admin` |

Local run with the API: `npx vercel dev`. UI only: `npm run dev`.

## Known limits
- A browser cannot truly block screenshots, a phone camera or a second device. The player deters, detects and records; it does not guarantee.
- The admin area uses one shared password with no lockout. Use a long one.
- Training quiz settings (10+ minutes, 3 violations, unlimited attempts) are fixed in `api/_tests.ts`.
