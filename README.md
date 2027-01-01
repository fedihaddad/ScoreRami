# ScoreRami

Score keeper for Tunisian rami and chkobba. A static site: no build step.

- `index.html`: the whole app
- `sw.js`, `manifest.webmanifest`, `icons/`: install on a phone and work offline
- `supabase/setup.sql`: database for live scores shared by QR code (run once in Supabase)
- Scores are kept in the browser (`localStorage`)

Run it locally with `python3 -m http.server`, then open http://localhost:8000.

The Rubik font in `fonts/` is under the SIL Open Font License.
