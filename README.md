# ScoreRami

Score keeper for Tunisian rami, chkobba and belote. A static site: no build step.

- `index.html`: the whole app
- `live.js`: live scores through Supabase, opened by QR code
- `vendor/qrcode.js`: QR code generator by Kazuhiko Arase (MIT)
- `room.js`, `online.css`: what both online games share (codes, lobby, sounds, connection, computer seats)
- `online.html`, `online.js`, `rules.js`: rami online; `chkobba.html`, `chkobba.js`, `chk.js`: chkobba online
- `supabase/online.sql`: the referee of both (run again after each change)
- `bots.js`: the computer player, when playing alone
- `cards/`: the deck (court figures from Vector Playing Cards, public domain); `cards/ck/`: the chkobba deck, without corner numbers (court figures from SVG-cards, LGPL-2.1)
- `sounds/`: card recordings from Casino Audio by Kenney (CC0)
- `vendor/jsqr.js`: QR code reader by Cosmo Wolfe (Apache-2.0)
- `sw.js`, `manifest.webmanifest`, `icons/`: install on a phone and work offline
- `supabase/setup.sql`: database for live scores shared by QR code (run once in Supabase)
- Scores are kept in the browser (`localStorage`)

Run it locally with `python3 -m http.server`, then open http://localhost:8000.

The Rubik font in `fonts/` is under the SIL Open Font License.
