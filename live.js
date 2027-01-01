// Live scores: the phone that keeps the score publishes a small summary,
// the phones that scan the QR code read it. Database: supabase/setup.sql.
const Live = (() => {
  const API = 'https://bjgfeugctxhbgcmmqbmu.supabase.co/rest/v1/rpc/';
  const KEY = 'sb_publishable_Skj5u3J1L91xwtnjCzEJxA_Bck2qGnG'; // public by design
  const STORE = 'score-rami-share', KEEP = 12 * 3600e3;
  const LABEL = { wait: 'Yetb3ath...', ok: 'El score yetbaddel 3andhom wa7dou.', off: 'Ma fammech internet. Nab3thou ki terja3.' };
  let shares = {}, status = {}, latest = {}, busy = {}, timer = {}, onStatus = () => {};
  try { shares = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) {}

  const store = () => { try { localStorage.setItem(STORE, JSON.stringify(shares)); } catch (e) {} };
  const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijklmnopqrstuvwxyz012345'[b & 31]).join('');
  const set = (game, s) => { status[game] = s; onStatus(game); };

  async function call(fn, body, last) { // last: must still go out while the page closes
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    try {
      const res = await fetch(API + fn, { method: 'POST', keepalive: !!last, cache: 'no-store', signal: stop.signal, headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const text = await res.text();
      if (!res.ok) { let m = ''; try { m = JSON.parse(text); m = m.code === 'PGRST202' ? 'missing' : m.message; } catch (e) {} throw Object.assign(new Error(m || fn + ' ' + res.status), { server: true }); }
      return text ? JSON.parse(text) : null;
    } finally { clearTimeout(t); }
  }

  async function push(game) {
    clearTimeout(timer[game]);
    const s = shares[game], data = latest[game];
    if (!s || !data || busy[game]) return;
    const text = JSON.stringify(data);
    if (text === s.last) return set(game, 'ok');
    busy[game] = true;
    set(game, 'wait');
    let wait = 0;
    try {
      await call('publish_game', { p_id: s.id, p_secret: s.secret, p_data: data, p_ended: !!data.over });
      s.last = text; s.at = Date.now(); store();
      set(game, 'ok');
    } catch (e) { set(game, 'off'); wait = 6000; }
    busy[game] = false;
    if (shares[game] && JSON.stringify(latest[game]) !== s.last) timer[game] = setTimeout(push, wait, game);
  }

  // Called after every change. Does nothing unless this game is shared.
  function sync(game, summary) {
    const s = shares[game];
    if (!s) return;
    if (Date.now() - s.at > KEEP) { delete shares[game]; return store(); }
    latest[game] = summary;
    if (JSON.stringify(summary) === s.last || busy[game]) return;
    clearTimeout(timer[game]);
    timer[game] = setTimeout(push, 500, game);
  }
  function start(game, summary) {
    sync(game, summary);
    if (!shares[game]) { shares[game] = { id: random(16), secret: random(40), at: Date.now(), last: '' }; store(); }
    latest[game] = summary;
    push(game);
    return location.origin + location.pathname + '#g=' + shares[game].id;
  }
  function stop(game) {
    const s = shares[game];
    clearTimeout(timer[game]);
    delete shares[game]; store();
    if (s) call('publish_game', { p_id: s.id, p_secret: s.secret, p_data: { stop: true }, p_ended: true }).catch(() => {});
  }
  addEventListener('online', () => Object.keys(shares).forEach(push));

  function qr(text) {
    const q = qrcode(0, 'M');
    q.addData(text); q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="QR code" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" d="${d}"/></svg>`;
  }

  // Viewer: reads the game every few seconds while the page is on screen.
  function watch(id, show) {
    let t, busy = false;
    const tick = async () => {
      clearTimeout(t);
      if (document.hidden || busy) return;
      busy = true;
      try { const rows = await call('get_game', { p_id: id }); show(rows && rows[0] && !rows[0].data.stop ? { data: rows[0].data } : { gone: true }); }
      catch (e) { show({ offline: true }); }
      busy = false;
      t = setTimeout(tick, 4000);
    };
    document.addEventListener('visibilitychange', tick);
    addEventListener('online', tick);
    tick();
  }

  return { call, sync, start, stop, qr, watch, label: game => LABEL[status[game]] || '', shared: game => !!shares[game], onStatus: f => { onStatus = f; } };
})();
