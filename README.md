# ScoreRami

Score keeper for Tunisian rami, chkobba and belote. A static site: no build step.

- `index.html`: the whole app
- `live.js`: live scores through Supabase, opened by QR code
- `vendor/qrcode.js`: QR code generator by Kazuhiko Arase (MIT)
- `online.html`, `online.js`, `rules.js`: rami played online; `supabase/online.sql` is its referee (run once in Supabase)
- `bots.js`: the computer player, when playing alone
- `cards/`: the deck (court figures from Vector Playing Cards, public domain)
- `sounds/`: card recordings from Casino Audio by Kenney (CC0)
- `vendor/jsqr.js`: QR code reader by Cosmo Wolfe (Apache-2.0)
- `sw.js`, `manifest.webmanifest`, `icons/`: install on a phone and work offline
- `supabase/setup.sql`: database for live scores shared by QR code (run once in Supabase)
- Scores are kept in the browser (`localStorage`)

Run it locally with `python3 -m http.server`, then open http://localhost:8000.

The Rubik font in `fonts/` is under the SIL Open Font License.
