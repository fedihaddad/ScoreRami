{
const app = document.getElementById('app'), STORE = 'rami-online';
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const btn = (a, t, x = '', on) => `<button type="button" data-a="${a}" ${on === undefined ? '' : `aria-pressed="${!!on}"`} ${x}>${t}</button>`;
const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUIT = ['S', 'H', 'C', 'D'], SAY = ['pique', 'coeur', 'trèfle', 'carreau'];
const cardName = c => Rami.joker(c) ? 'joker' : RANK[Rami.rank(c)] + ' ' + SAY[Rami.suit(c)];
const file = c => Rami.joker(c) ? 'X' + (1 + c % 2) : RANK[Rami.rank(c)] + SUIT[Rami.suit(c)];
const pic = (f, cls = '', style = '') => `<span class="k ${cls}" style="${style}"><img src="cards/${f}.webp" alt="" draggable="false"></span>`;
const card = (c, cls, style) => pic(file(c), cls, style), back = pic('back');
const FACES = [...'😎🤠🦁🐺🦊🐯🦅🐍🐢🦈🐙🤖👽👻👑🎩🔥🐫'];
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ERR = {
  gone: 'Et tawla hedhi ma 3adch mawjouda.', started: 'El lo3ba bdet deja.', taken: 'El blasa hedhi 5dhaha wa7ed e5er.', name: 'Ekteb esmek.', full: 'Fama barcha twawel taw. 3awed ba3d chwaya.',
  turn: 'Mouch dourek.', drawn: 'Deja jbedt.', draw: 'Ejbed carta 9bal.', min: 'Ma yekfich bech tahbet.', must: 'Lazem tahbet bel carta elli 5dhitha, wala trajja3ha.',
  keep: 'Lazem tab9alek carta bech ttayachha.', meld: 'Mouch formet s7i7a.', notdown: 'Lazem tahbet 9bal.', late: 'Fama chkoun hbat.', early: 'Estanna chwaya.', code: 'Ekteb el code mta3 et tor7.', cam: 'Ma najjamnech n7ellou el caméra: ekteb el code.', missing: 'El online mazel ma tfa33elch fi Supabase.', phase: 'Et tawla tbadlet, 3awed chouf.'
};
const why = e => e.server ? ERR[e.message] || 'Fama mochkla, 3awed.' : 'Ma fammech internet, 3awed.';

let mine = {}, form = { name: '', n: 4, team: true, limit: 1000, face: Math.floor(Math.random() * FACES.length), rot: false, mute: false }, err = '', busy = false;
try { const o = JSON.parse(localStorage.getItem(STORE)); if (o) { mine = o.mine || {}; form = Object.assign(form, o.form); } } catch (e) {}
const keep = () => { try { const ids = Object.keys(mine).sort((a, b) => mine[b].at - mine[a].at).slice(0, 5); mine = Object.fromEntries(ids.map(i => [i, mine[i]])); localStorage.setItem(STORE, JSON.stringify({ mine, form })); } catch (e) {} };

let id = /^#r=([a-z0-9]{6,20})$/.exec(location.hash)?.[1];
// Goes to a table without reloading the page, so the sounds stay allowed by the phone.
const go = i => { stopCam(); window.history.pushState(null, '', '#r=' + i); id = i; V = null; order = []; view = ''; err = ''; dead = ''; busy = false; draw(); poll(); };
let V = null, order = [], sel = new Set(), sure = null, note = '', ask = '', flash = null, view = '', flying = null, lastTop, fresh = new Set(), dealt = false, sheet = false, off = false, dead = '', timer, drag = null, by = 0;
const token = () => mine[id]?.token;
const bot = p => mine[id]?.bots?.[p]; // the computer's seats and their keys, kept by this phone
const link = () => location.origin + location.pathname + '#r=' + id;
const nm = p => esc(V.names[p]), side = p => V.team ? p % 2 : p;
// Why a player is not there: left the game, closed the page, or lost the connection.
const GONE = { out: ['🚪', '5raj', '5raj mel tor7'], away: ['💤', 'Barra', 'sakker el page wala téléphonou'], off: ['📡', 'Bla cnx', 't9osset 3lih el connexion'] };
const gone = p => p === V.seat || bot(p) ? null : GONE[V.here?.[p]];
const first = s => s.length > 12 ? s.split(/\s+/)[0] : s;
const sideName = i => V.team ? [i, i + 2].map(p => esc(first(V.names[p] || ''))).join(' & ') : nm(i);
const sides = () => V.score.map((_, i) => i);

const face = p => FACES[V.icons?.[p] ?? (p * 5 + 2) % FACES.length] || FACES[0];
const faces = () => `<div><p style="font-weight:500;margin-bottom:6px">E5tar taswirtek</p><div class="faces">${FACES.map((f, i) => btn('face:' + i, f, `aria-label="Taswira ${i + 1}"`, form.face === i)).join('')}</div></div>`;

// ----- the screen: upright or sideways -----
const flat = () => innerWidth > innerHeight * 1.2;     // the screen itself is wide
const rot = () => form.rot && !flat(), wide = () => rot() || flat();
// Finger and boxes in the table's own directions, also when the table is turned.
const pt = e => rot() ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY };
const rect = el => { const r = el.getBoundingClientRect(); return rot() ? { left: r.top, top: innerWidth - r.right, bottom: innerWidth - r.left, width: r.height, height: r.width } : r; };
// Formets are shrunk until they all show: whole cards first, then only their top half.
function fit() {
  const m = app.querySelector('.melds');
  if (!m?.children.length) return;
  const ok = w => { m.style.setProperty('--w', w + 'px'); return m.scrollHeight <= m.clientHeight + 1 && m.scrollWidth <= m.clientWidth + 1; };
  for (let w = 62; w >= 44; w -= 2) if (ok(w)) return;
  m.classList.add('half');
  for (let w = 62; w >= 20; w -= 2) if (ok(w)) return;
}

// ----- sounds -----
// Recordings of real cards. Each kind has several takes, so the same one is never heard twice in a row.
const TAKES = { draw: 6, throw: 4, down: 4, shuffle: 0, fan: 2, tap: 2, chips: 2 }, LOUD = { draw: .7, throw: .9, down: .8, shuffle: .8, fan: .6, tap: .55, chips: .6 };
let ctx = null; const bank = {}, lastTake = {};
// Downloaded as the page opens; a phone only lets them play after the first touch.
const raw = form.mute ? [] : load();
function load() { return Object.entries(TAKES).flatMap(([k, n]) => n ? Array.from({ length: n }, (_, i) => k + (i + 1)) : [k]).map(f => [f, fetch(`sounds/${f}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)]); }
function wake() {
  if (form.mute) return;
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  if (!ctx) {
    ctx = new A();
    if (!raw.length) raw.push(...load());
    raw.forEach(([f, got]) => got.then(b => b && ctx.decodeAudioData(b, x => { bank[f] = x; }, () => {})));
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
function snd(kind, at = 0, loud = 1, take = 0) {
  const n = TAKES[kind];
  if (n && !take) { take = 1 + Math.floor(Math.random() * n); if (take === lastTake[kind]) take = take % n + 1; lastTake[kind] = take; }
  const buffer = bank[n ? kind + take : kind];
  if (form.mute || !ctx || !buffer || document.hidden) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; g.gain.value = LOUD[kind] * loud;
  s.connect(g).connect(ctx.destination); s.start(ctx.currentTime + at);
}
const knock = at => { snd('tap', at, 1, 1); snd('tap', at + .13, .8, 2); };
addEventListener('pointerdown', wake, true); addEventListener('click', wake, true);
// What changed on the table since the last look, as sounds. Own moves were already heard when touched.
function hear(was, v, own) {
  const on = m => m.reduce((n, x) => n + x.c.length, 0), up = v.pls && was.pls ? v.pls.findIndex((x, i) => x > was.pls[i]) : -1;
  if (was.phase !== 'play' && v.phase === 'play') { for (let i = 0; i < 8; i++) snd('draw', i * .12, .8); if (v.turn === v.seat) knock(1.3); return; }
  if (was.phase !== 'play') return;
  if (!own) { if (v.stock < was.stock || v.pile < was.pile) snd('draw'); if (v.pile > was.pile) snd('throw'); }
  if (on(v.melds) > on(was.melds)) snd('down');
  if (v.phase !== 'play') { if (v.rounds.at(-1).c !== null) { snd('throw', .1, 1.1); snd('fan', .35, 1.2, 1); } return; }
  if (up >= 0) { snd('chips', .2, 1, 1); snd('chips', .36, 1, 2); }
  if (v.turn === v.seat && was.turn !== v.turn) knock(.45);
  const e = up >= 0 && [...v.log].reverse().find(x => x.a === 'place' || x.a === 'back');
  if (e) { flash = { p: e.p, t: Date.now() + 2400 }; setTimeout(() => { if (flash && Date.now() >= flash.t) { flash = null; draw(); } }, 2500); }
}

// ----- pages before the game -----
const startPage = () => {
  const last = Object.entries(mine).sort((a, b) => b[1].at - a[1].at)[0], name = `<label>Esmek<input id="name" maxlength="18" autocomplete="off" value="${esc(form.name)}"></label>`;
  if (view === 'new' || view === 'solo') return `<div class="page"><header><h1>${view === 'solo' ? 'Wahdek' : 'Tor7 jdid'}</h1>${btn('view:', 'Rja3')}</header><section class="box">${name}${faces()}
  <div class="row">${btn('team:1', 'Équipe (4)', '', form.team)}${btn('team:0', 'Kol wahed wahdou', '', !form.team)}</div>
  ${form.team ? '' : `<div class="row">${[2, 3, 4].map(n => btn('n:' + n, n + ' la3eb', '', form.n === n)).join('')}</div>`}
  <div><p style="font-weight:500;margin-bottom:6px">Tor7 youfa fi</p><div class="row">${[500, 1000, 1500, 2500].map(n => btn('lim:' + n, n, '', form.limit === n)).join('')}</div></div>
  <p class="err" role="alert">${err}</p>${btn('create', 'Ebda el tor7', 'class="go"')}</section></div>`;
  if (view === 'join') return `<div class="page"><header><h1>Od5ol l tor7</h1>${btn('view:', 'Rja3')}</header><section class="box"><h2>Ekteb el code</h2><input id="code" inputmode="numeric" maxlength="12" autocomplete="off" aria-label="El code mta3 et tor7" placeholder="000000"><p class="err" role="alert">${err}</p>${btn('enter', 'Od5ol', 'class="go"')}</section>${btn('view:scan', 'Scanni el QR code', 'class="big"')}</div>`;
  if (view === 'scan') return `<div class="page"><header><h1>Scanni el QR</h1>${btn('view:join', 'Rja3')}</header><video id="cam" playsinline muted></video><p>7ot el QR code fi west el taswira.</p></div>`;
  return `<div class="page"><header><h1>Rami en ligne</h1>${btn('home', 'Jeux')}</header>
  ${btn('view:solo', 'El3ab wahdek<small>Did el ordinateur</small>', 'class="big"')}${btn('view:new', 'Tor7 jdid<small>A3mel tawla w 3ayet l s7abek</small>', 'class="big"')}${btn('view:join', 'Od5ol l tor7<small>B QR code wala bel code</small>', 'class="big"')}
  ${last ? btn('open:' + last[0], 'Erja3 lel tor7 elli bdetou') : ''}</div>`;
};
// Camera: reads a table's QR code, and only follows the code inside it.
let stream = null;
const stopCam = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };
async function scan() {
  const fail = () => { stopCam(); if (view === 'scan') { view = 'join'; err = ERR.cam; draw(); } };
  try {
    if (!window.jsQR) await new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'vendor/jsqr.js'; e.onload = ok; e.onerror = no; document.head.append(e); });
    const got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    if (view !== 'scan') return got.getTracks().forEach(t => t.stop());
    stream = got;
    const v = document.getElementById('cam'), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    v.srcObject = stream; await v.play();
    const look = () => {
      if (!stream || view !== 'scan') return;
      if (v.videoWidth) {
        const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); c.width = v.videoWidth * k; c.height = v.videoHeight * k; x.drawImage(v, 0, 0, c.width, c.height);
        const m = /#r=([a-z0-9]{6,20})$/.exec(jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data || '');
        if (m) { stopCam(); go(m[1]); return; }
      }
      setTimeout(look, 180);
    };
    look();
  } catch (e) { fail(); }
}
const seatsHtml = pick => {
  const one = p => V.names[p] ? `<div><span style="font-size:24px;line-height:1" aria-hidden="true">${face(p)}</span>${nm(p)}${p === V.seat ? ' (inti)' : ''}${gone(p) ? `<small style="font-weight:400">${gone(p)[0]} ${gone(p)[1]}</small>` : ''}</div>` : pick ? btn('sit:' + p, 'O93ed hna') : '<div style="font-weight:400">Nestannaw...</div>';
  return V.team ? `<div class="seats"><h3>Équipe 1</h3>${one(0)}${one(2)}</div><div class="seats"><h3>Équipe 2</h3>${one(1)}${one(3)}</div>` : `<div class="seats">${V.names.map((_, p) => one(p)).join('')}</div>`;
};
const lobby = () => {
  const inside = V.seat !== null, left = V.names.filter(x => !x).length;
  return `<div class="page"><header><h1>Rami en ligne</h1>${btn('leave', 'Jeux')}</header>
  <section class="box"><h2>${inside ? `Mazel ${left} la3eb` : 'Od5ol lel tawla'}</h2><p class="mut">Tor7 youfa fi ${V.limit}</p>
  ${inside ? '' : `<label>Esmek<input id="name" maxlength="18" autocomplete="off" value="${esc(form.name)}"></label>${faces()}`}${seatsHtml(!inside)}<p class="err" role="alert">${err}</p></section>
  ${inside ? `<section class="box qr"><h2>El code mta3 et tor7</h2><p class="code">${esc(id)}</p><p class="mut">Yektbouh fi "Od5ol l tor7", wala yscaniw hedha:</p>${Live.qr(link())}${btn('copy', 'Ansa5 el lien', 'class="go"')}<p class="mut" role="status">${note}</p></section>` : ''}</div>`;
};
const notice = (a, b) => `<div class="page"><header><h1>Rami en ligne</h1>${btn('leave', 'Jeux')}</header><section class="box"><h2>${a}</h2><p>${b}</p></section></div>`;

// ----- the table -----
const myTurn = () => V.phase === 'play' && V.turn === V.seat;
const need = () => V.high ? V.high.x + 1 : 71; // points to go down: 71, then more than the best so far
const chosen = () => V.hand.filter(c => sel.has(c));
const plus = p => flash && flash.p === p && Date.now() < flash.t ? '<em class="plus">+30</em>' : '';
function moves(m) { // what the chosen cards can do to a formet on the table: take its joker, be added, or both
  const c = chosen();
  if (!myTurn() || !V.drawn || !V.down[V.seat] || !c.length || V.must !== null) return [];
  return [Rami.swap(m.c, c) && 'swap', c.length < V.hand.length && Rami.norm(m.c.concat(c)) && 'add'].filter(Boolean);
}
function onMeld(i) { // does it, or asks when there is a choice
  const k = moves(V.melds[i]);
  if (k.length === 1) act(k[0], { m: i, c: chosen() }); else if (k.length) { ask = 'joker' + i; draw(); }
  return k.length > 0;
}
const placeable = c => !Rami.joker(c) && V.melds.some(m => Rami.norm(m.c.concat(c)) || Rami.swap(m.c, [c]));
function status() {
  if (note) return [note, 'bad'];
  if (off) return ['Ma fammech internet, n3awdou njarbou...', 'bad'];
  if (V.phase !== 'play') return ['', ''];
  if (!myTurn()) return gone(V.turn) ? [`${gone(V.turn)[0]} ${nm(V.turn)} ${gone(V.turn)[2]}`, 'bad'] : [`Dour ${face(V.turn)} ${nm(V.turn)}`, ''];
  if (!V.drawn) return ['Dourek: ejbed carta', 'bad'];
  if (V.must !== null) return ['Ahbet biha, wala rajja3ha (+30)', 'bad'];
  if (!sel.size) return ['Dourek: tayach carta', 'bad'];
  const b = Rami.best(chosen(), 0, true);
  if (b.pts) return [V.down[V.seat] || b.pts >= need() ? `Formet s7i7a: ${b.pts}` : `Formet s7i7a: ${b.pts}, lazem ${need()}`, 'good'];
  return ['', ''];
}
function actions() {
  const out = [btn('sort', 'Ratteb', 'class="small"')], c = chosen();
  if (V.phase === 'play' && !V.melds.length) { const k = V.fr.filter(Boolean).length; out.push(btn('friche', V.bad ? 'Friche!' : 'Friche' + (k ? ` ${k}/${V.n}` : ''), V.bad ? 'class="go"' : '', V.bad ? undefined : V.fr[V.seat])); }
  if (myTurn() && V.drawn) {
    const b = c.length ? Rami.best(c, 0, true) : { pts: 0, melds: [] }, ok = b.pts && c.length < V.hand.length && (V.down[V.seat] || b.pts >= need());
    if (V.must !== null) out.push(btn('ask:untake', 'Rajja3ha'));
    out.push(btn('down', 'Ahbet' + (b.pts ? ' ' + b.pts : ''), ok ? 'class="go"' : 'disabled'));
  } else if (V.phase === 'play' && !myTurn() && V.late && !bot(V.turn)) out.push(btn('skip', 'Kammel 3la ' + nm(V.turn)));
  return out.join('');
}
const fan = () => {
  const n = wide() ? Math.max(8, order.length) : Math.max(7, Math.ceil(order.length / 2));
  return `<div class="fan ${sel.size && Rami.best(chosen(), 0, true).pts ? 'ok' : ''}" style="--n:${n}">${order.map((c, i) => `<button type="button" data-c="${c}" class="${sel.has(c) ? 'sel' : ''} ${c === flying ? 'gone' : ''} ${dealt || fresh.has(c) ? 'in' : ''}" ${dealt ? `style="animation-delay:${i * 60}ms"` : ''} aria-pressed="${sel.has(c)}" aria-label="${cardName(c)}">${card(c)}</button>`).join('')}</div>`;
};
const history = () => `<div class="scroll"><table><thead><tr><th>Jarya</th>${sides().map(i => `<th>${sideName(i)}</th>`).join('')}</tr></thead><tbody>${V.rounds.map((r, k) => `<tr><td>${k + 1}${r.f ? ' friche' : ''}</td>${r.v.map((x, i) => `<td>${x}${r.w === i ? ' ✓' : ''}</td>`).join('')}</tr>`).reverse().join('')}</tbody></table></div>`;
function overlay() {
  if (sure !== null) return `<div class="over"><section class="box" style="text-align:center"><div class="deck">${card(sure)}</div><h2>Hedhi placé</h2><p>Ken ttayachha, +30 3likom.</p>${btn('discard:' + sure, 'Tayachha', 'class="go"')}${btn('nodrop', 'Le, 5alliha')}</section></div>`;
  const box = (c, h, p, yes, no) => `<div class="over"><section class="box" style="text-align:center"><div class="deck">${card(c)}</div><h2>${h}</h2><p>${p}</p>${yes}${no}</section></div>`, no = btn('ask:', 'Le');
  if (ask === 'take' && V.top !== null && !V.drawn) return box(V.top, 'Te5ou el matyoucha?', `Lazem tahbet biha taw b ${need()} wala akther. Ken trajja3ha: +30.`, btn('take:1', 'Ne5ouha', 'class="go"'), no);
  if (ask === 'untake' && V.must !== null) return box(V.must, 'Trajja3ha?', 'Ghalta: +30 3likom.', btn('untake', 'Rajja3ha', 'class="go"'), no);
  const jm = ask.startsWith('joker') && V.melds[+ask.slice(5)];
  if (jm && moves(jm).length === 2) return box(jm.c.find(Rami.joker), 'Te5ou el joker?', 'Wala tzid el carta w el joker yab9a 3al tawla.', btn('put:swap', 'Ne5ou el joker', 'class="go"'), btn('put:add', 'Nzid el carta bark') + btn('ask:', 'Batel'));
  if (sheet) return `<div class="over"><section class="box"><h2>El score, youfa fi ${V.limit}</h2><div class="row">${sides().map(i => `<p style="flex:1"><b style="font-size:28px">${V.score[i] + V.pls[i]}</b><br>${sideName(i)}</p>`).join('')}</div>${V.rounds.length ? history() : ''}${btn('sheet', 'Sakker', 'class="go"')}${btn('leave', 'O5rej lel Jeux')}<p class="mut">Ken 5rajt, et tawla to93ed w tnajem terja3elha.</p></section></div>`;
  if (V.phase === 'deal') {
    const d = (V.starter + V.n - 1) % V.n, me = d === V.seat;
    return `<div class="over"><section class="box" style="text-align:center"><div class="deck mix" aria-hidden="true">${back.repeat(4)}</div><h2>${me ? '3lik inti tmachki w tfarra9' : nm(d) + ' ymachki w yfarra9'}</h2><p>${V.starter === V.seat ? 'Inti' : nm(V.starter)} ${V.starter === V.seat ? 'tebda' : 'yebda'} el jarya.</p>${gone(d) ? `<p class="err">${gone(d)[0]} ${nm(d)} ${gone(d)[2]}</p>` : ''}${me || V.late && !bot(d) ? btn('deal', 'Machki w farra9', 'class="go"') : ''}${V.rounds.length ? btn('sheet', 'Chouf el score') : ''}<p class="err">${note}</p></section></div>`;
  }
  if (V.phase === 'round' || V.phase === 'over') {
    const r = V.rounds.at(-1), lo = Math.min(...V.score), win = sides().filter(i => V.score[i] === lo), hi = Math.max(...V.score);
    return `<div class="over"><section class="box w"><div class="res"><div><h2 style="font-size:26px">${V.phase === 'over' ? (win.length > 1 ? 'Ta3adol: ' : '') + win.map(sideName).join(' w ') + (win.length > 1 ? '' : ' reb7!') : r.f ? 'Friche' : face(r.c) + ' ' + nm(r.c) + ' sakker!'}</h2>
    ${V.phase === 'over' && hi > lo ? `<p>5sar: ${sides().filter(i => V.score[i] === hi).map(sideName).join(' w ')} (${hi})</p>` : ''}${r.f ? `<p>N3awdou el jarya, w ${nm(r.j)} yebda.</p>` : ''}
    <table><thead><tr><th></th><th>El jarya</th><th>El majmou3</th></tr></thead><tbody>${sides().map(i => `<tr><td>${sideName(i)}</td><td>${r.v[i] > 0 ? '+' : ''}${r.v[i]}</td><td><b>${V.score[i]}</b></td></tr>`).join('')}</tbody></table>${r.s ? `<p class="mut">Joker fadhil: ${r.s}, +${r.s * 50} 3al lo5rin.</p>` : ''}
    <p class="err">${note}</p>${btn('next', V.phase === 'over' ? 'Revanche' : 'El jarya el jeya', 'class="go"')}${btn('sheet', 'Chouf el score')}</div><div>
    ${(V.shown || []).map((h, p) => h.length && p !== r.c ? `<div><p class="mut">${face(p)} ${nm(p)}${V.down[p] ? '' : ': ma hbatch'}</p><div class="shown">${h.map(c => card(c)).join('')}</div></div>` : '').join('')}</div></div></section></div>`;
  }
  return '';
}
function table() {
  const others = [...Array(V.n - 1).keys()].map(i => (V.seat + V.n - 1 - i) % V.n), [st, cls] = status(), on = myTurn() && !V.drawn;
  const heap = flying !== null ? [...(V.heap || []), flying] : V.heap || (V.top === null ? [] : [V.top]), top = heap.at(-1), land = top !== undefined && top !== lastTop && flying === null;
  lastTop = top;
  const turnIt = svg('<rect x="8" y="3" width="8" height="13" rx="2"/><path d="M3 12v4a5 5 0 0 0 5 5h2m-2-2 2 2-2 2M21 12V8a5 5 0 0 0-3-4.600"/>'), loud = svg(`<path d="M4 9v6h4l5 4V5L8 9z"/>${form.mute ? '<path d="m17 9 5 6m0-6-5 6"/>' : '<path d="M16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/>'}`);
  return `<div class="stage ${rot() ? 'rot' : ''} ${wide() ? 'wide' : ''}"><div class="table"><div class="bar">${btn('sheet', sides().map(i => `<span>${sideName(i)}<b>${V.score[i] + V.pls[i]}</b></span>`).join(''), `class="sc ${V.score.length > 2 ? 'many' : ''}"`)}${flat() ? '' : btn('rot', turnIt, 'aria-label="Dawwar et tawla"')}${btn('mute', loud, `aria-label="${form.mute ? 'Cha33el es sout' : 'Sakker es sout'}"`)}</div>
  <div class="felt ${V.melds.length > 5 ? 'busy' : ''} ${V.melds.length ? '' : 'none'}"><div class="pods">${others.map(p => `<div class="pod ${V.phase === 'play' && V.turn === p ? 'on' : ''} ${V.down[p] ? 'hb' : ''} ${gone(p) ? 'gone' : ''}"><i class="ava" aria-hidden="true">${face(p)}</i><strong>${nm(p)}</strong><span>${gone(p) ? gone(p)[1] : V.fr[p] && !V.melds.length ? 'Friche?' : V.counts[p]}</span>${gone(p) ? `<em class="why" aria-hidden="true">${gone(p)[0]}</em>` : ''}${plus(p)}</div>`).join('')}</div>
  <div class="mid">${btn('draw', (V.stock ? back.repeat(Math.min(3, V.stock)) : '<span class="hole"></span>') + `<small>${V.stock}</small>`, `class="stock ${on ? 'glow' : ''}" aria-label="Ejbed mel paquet, ${V.stock} kwaret"`)}${btn('take', '<span class="hole"></span>' + heap.map((c, i) => card(c, land && i === heap.length - 1 ? 'land' : '', `rotate:${(c * 37) % 17 - 8}deg`)).join(''), `class="${on && V.top !== null ? 'glow' : ''}" aria-label="El matyoucha: ${V.top === null ? 'fer8a' : cardName(V.top)}"`)}${V.high ? `<p class="top">Man3a <b>${V.high.x}</b></p>` : ''}</div>
  <div class="melds">${V.melds.map((m, i) => { const k = moves(m).length; return btn('meld:' + i, m.c.map(c => card(c)).join(''), `class="meld ${k ? 'ok' : ''}" aria-label="Formet: ${m.c.map(cardName).join(', ')}"`); }).join('')}</div></div>
  <p class="status ${cls}" role="status" style="position:relative">${st}${plus(V.seat)}</p><div class="hand">${fan()}</div><div class="acts">${actions()}</div></div>${overlay()}</div>`;
}

// ----- drawing and talking to the referee -----
function draw() {
  if (drag?.on) return;
  const old = document.activeElement, key = old?.dataset?.a ? `[data-a="${old.dataset.a}"]` : old?.dataset?.c ? `[data-c="${old.dataset.c}"]` : '', typed = old?.id === 'name' ? [old.selectionStart, old.selectionEnd] : null;
  if (view !== 'scan') stopCam();
  app.innerHTML = !id ? startPage() : dead ? notice('Mouch momkna', dead) : !V ? notice('Estanna...', off ? 'Ma fammech internet, n3awdou njarbou.' : 'Ndawrou 3la et tawla.') : V.phase === 'lobby' ? lobby() : V.seat === null ? notice('Et tawla bdet', 'El blayes el kol m3ebbyin.') : table();
  fresh.clear(); dealt = false;
  fit(); bots();
  if (typed) { const i = document.getElementById('name'); i?.focus(); i?.setSelectionRange(...typed); } else if (key) app.querySelector(key)?.focus({ preventScroll: true });
}
function accept(v, own) {
  if (V && v.v < V.v) return;
  const was = V, round = was && (was.phase !== 'play') && v.phase === 'play';
  V = v;
  if (v.phase === 'deal' && v.hand && was?.phase !== 'deal') snd('shuffle');
  if (was && v.hand && (was.hand || was.phase === 'lobby')) hear(was, v, own);
  if (v.hand) {
    const has = new Set(v.hand);
    if (round || !was) order = [];
    const add = v.hand.filter(c => !order.includes(c));
    order = order.filter(c => has.has(c)).concat(add);
    if (round) { sortHand(); dealt = true; sel.clear(); by = 0; } else if (was) add.forEach(c => fresh.add(c)); else { try { const o = JSON.parse(sessionStorage.getItem(STORE + id)) || []; order.sort((a, b) => (o.indexOf(a) + 1 || 99) - (o.indexOf(b) + 1 || 99)); } catch (e) {} }
    sel.forEach(c => has.has(c) || sel.delete(c));
    saveOrder();
    if (was && myTurn() && !(was.turn === v.turn && was.phase === 'play')) { try { navigator.vibrate?.(120); } catch (e) {} }
    document.title = myTurn() ? 'Dourek! Rami en ligne' : 'Rami en ligne';
  }
  if (!was || was.phase !== v.phase || was.turn !== v.turn) { note = ''; sure = null; ask = ''; }
}
const saveOrder = () => { try { sessionStorage.setItem(STORE + id, JSON.stringify(order)); } catch (e) {} };
function sortHand() {
  const s = c => Rami.joker(c) ? 9 : Rami.suit(c), r = c => Rami.joker(c) ? 99 : Rami.rank(c);
  order.sort(by % 2 ? (a, b) => r(a) - r(b) || s(a) - s(b) : (a, b) => s(a) - s(b) || r(a) - r(b));
  saveOrder();
}
async function poll() {
  clearTimeout(timer);
  if (!id || dead || document.hidden) return;
  if (!busy) {
    try {
      const v = await Live.call('rami_get', { p_id: id, p_token: token() || null, p_v: V ? V.v : 0 }), was = off;
      off = false;
      if (!busy) { if (v.same) { if (v.late !== V.late || was || String(v.here) !== String(V.here)) { V.late = v.late; V.here = v.here; draw(); } } else { accept(v); draw(); } }
    } catch (e) {
      if (e.server && e.message === 'gone') { dead = ERR.gone; delete mine[id]; keep(); draw(); return; }
      if (e.server && e.message === 'missing') { dead = ERR.missing; draw(); return; }
      if (!off) { off = true; draw(); }
    }
  }
  clearTimeout(timer);
  timer = setTimeout(poll, V && V.hand && myTurn() ? 4000 : 1600);
  bots();
}
// ----- the computer's turns: one move at a time, at a speed the eye can follow -----
let botTimer = 0, asked = '';
function bots() {
  if (botTimer || !mine[id]?.bots || !V?.hand || document.hidden) return;
  const dealer = (V.starter + V.n - 1) % V.n, round = V.rounds.length + '-' + V.score.join();
  const vote = V.phase === 'play' && !V.melds.length && V.fr[V.seat] && asked !== round;
  const p = V.phase === 'deal' ? dealer : V.phase === 'play' ? V.turn : -1;
  if (!vote && !bot(p)) return;
  const wait = vote ? 700 : V.phase === 'deal' ? 1600 : V.log.length || V.pile || V.drawn && V.stock < 108 - 14 * V.n - 1 ? 650 : 2300;
  botTimer = setTimeout(async () => {
    const room = id;
    try {
      if (busy || drag?.on) return;
      const look = s => Live.call('rami_get', { p_id: room, p_token: bot(s), p_v: 0 }), act = (s, a, x = {}) => Live.call('rami_act', { p_id: room, p_token: bot(s), p_act: a, p_arg: x });
      if (vote) {
        asked = round;
        for (let s = 0; s < V.n; s++) if (bot(s)) {
          const v = await look(s);
          if (v.phase !== 'play' || v.melds.length) break;
          if (v.fr[s]) continue;
          if (!Bot.agree(v)) { note = 'El ordinateur ma 9belch el friche.'; break; }
          await act(s, 'friche');
        }
      } else if (V.phase === 'deal') await act(p, 'deal');
      else { const v = await look(p); if (v.phase === 'play' && v.turn === p) { const m = Bot.move(v); await act(p, m.a, m.x); } }
    } catch (e) { /* the next look at the table tries again */ }
    finally { botTimer = 0; }
    if (note) draw();
    if (id === room) poll();
  }, wait);
}
async function act(name, arg = {}) {
  if (busy) return;
  busy = true; note = '';
  if (name === 'discard') { flying = arg.c; snd('throw'); draw(); } else if (name === 'draw' || name === 'take') snd('draw'); else if (name === 'untake') snd('throw');
  try { const v = await Live.call('rami_act', { p_id: id, p_token: token() || null, p_act: name, p_arg: arg }); if (['down', 'add', 'swap', 'discard'].includes(name)) sel.clear(); off = false; accept(v, ['draw', 'take', 'untake', 'discard'].includes(name)); }
  catch (e) { note = why(e); }
  busy = false; sure = null; flying = null; ask = ''; draw();
  clearTimeout(timer); timer = setTimeout(poll, 1000);
}
async function enter(fn, body, room) {
  if (busy) return;
  form.name = document.getElementById('name').value.trim(); keep();
  if (!form.name) { err = ERR.name; return draw(); }
  busy = true; err = '';
  try {
    const r = await Live.call(fn, { ...body, p_name: form.name });
    const seats = view === 'solo' && !room ? [null] : null;
    if (seats) { // fill every other seat with the computer
      const names = ['Hamma', 'Zohra', 'Mongi', 'Salha', 'Bechir', 'Khadija'].filter(x => x !== form.name).sort(() => Math.random() - .5), pics = FACES.map((_, i) => i).filter(i => i !== form.face).sort(() => Math.random() - .5);
      for (let s = 1; s < body.p_n; s++) {
        const j = await Live.call('rami_join', { p_id: r.id, p_name: names[s], p_seat: s });
        seats.push(j.token);
        await Live.call('rami_act', { p_id: r.id, p_token: j.token, p_act: 'icon', p_arg: { i: pics[s] } }).catch(() => {});
      }
    }
    mine[r.id] = { token: r.token, at: Date.now(), ...(seats && { bots: seats }) }; keep();
    await Live.call('rami_act', { p_id: r.id, p_token: r.token, p_act: 'icon', p_arg: { i: form.face } }).catch(() => {});
    if (!room) { go(r.id); return; }
    V = null;
  } catch (e) { err = why(e); }
  busy = false; draw(); poll();
}
function play(a, x) {
  if (a === 'view') { view = x; err = ''; draw(); if (x === 'scan') scan(); return; }
  if (a === 'enter') { const c = document.getElementById('code').value.toLowerCase().replace(/[^a-z0-9]/g, ''); if (c.length < 6) { err = ERR.code; return draw(); } return go(c); }
  if (a === 'leave') bye('out');
  if (a === 'home' || a === 'leave') { location.href = './'; return; }
  if (a === 'open') return go(x);
  if (!id || V?.phase === 'lobby') { const i = document.getElementById('name'); if (i) form.name = i.value; }
  if (a === 'team') { form.team = x === '1'; form.n = 4; }
  if (a === 'n') form.n = +x;
  if (a === 'lim') form.limit = +x;
  if (a === 'face') form.face = +x;
  if (a === 'rot') { form.rot = !form.rot; keep(); }
  if (a === 'mute') { form.mute = !form.mute; keep(); wake(); }
  if (a === 'ask') ask = x || '';
  if (a === 'put') return act(x, { m: +ask.slice(5), c: chosen() });
  if (a === 'create') return enter('rami_create', { p_n: form.team ? 4 : form.n, p_team: form.team, p_limit: form.limit });
  if (a === 'sit') return enter('rami_join', { p_id: id, p_seat: +x }, true);
  if (a === 'copy') { navigator.clipboard?.writeText(link()).then(() => { note = 'Tnsa5: ab3thou l s7abek.'; draw(); }, () => { note = esc(link()); draw(); }); return; }
  if (a === 'sheet') sheet = !sheet;
  if (a === 'sort') { by++; sortHand(); snd('fan', 0, .8, 2); }
  if (['deal', 'next', 'friche', 'skip', 'untake'].includes(a)) return act(a);
  if (a === 'nodrop') sure = null;
  if (a === 'take' && myTurn() && V.drawn && sel.size === 1) return toss(chosen()[0]);
  if (a === 'draw' || a === 'take') {
    if (!myTurn()) note = ERR.turn; else if (V.drawn) note = ERR.drawn; else if (a === 'take' && V.top !== null && !V.down[V.seat] && !x) ask = 'take'; else if (a === 'draw' || V.top !== null) return act(a);
  }
  if (a === 'down') return act('down', { m: Rami.best(chosen(), 0, true).melds });
  if (a === 'meld') { if (onMeld(+x)) return; if (sel.size) note = V.down[V.seat] ? ERR.meld : ERR.notdown; }
  if (a === 'discard') return act('discard', { c: +x });
  draw();
}
// Throw a card: dropped on the table, or chosen and then a tap on the pile.
function toss(c) {
  if (!myTurn()) note = ERR.turn; else if (!V.drawn) note = ERR.draw; else if (V.must === c) ask = 'untake'; else if (V.must !== null) note = ERR.must;
  else if (placeable(c)) sure = c; else return act('discard', { c });
  draw();
}
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { note = ''; const [a, x] = b.dataset.a.split(':'); play(a, x); } else if (e.detail === 0) { const c = e.target.closest('[data-c]'); if (c) tap(+c.dataset.c); } });
const tap = c => { sel.has(c) ? sel.delete(c) : sel.add(c); note = ''; sure = null; draw(); };

// Tap a card to choose it, drag it to move it in the hand.
const slot = ({ x, y }) => {
  const f = app.querySelector('.fan'), all = [...f.children], h = rect(all[0]).height, n = +f.style.getPropertyValue('--n'), pitch = parseFloat(getComputedStyle(f).gridTemplateColumns), box = rect(f);
  const left = box.left + (box.width - pitch * (n + (wide() ? .75 : .5))) / 2, row = Math.max(0, Math.min(Math.ceil(all.length / n) - 1, Math.floor((y - box.top) / (h + 6))));
  return Math.max(0, Math.min(all.length - 1, row * n + Math.max(0, Math.min(n - 1, Math.floor((x - left) / pitch)))));
};
app.addEventListener('pointerdown', e => { const b = e.target.closest('.fan [data-c]'); if (!b || drag || e.button) return; e.preventDefault(); drag = { b, c: +b.dataset.c, ...pt(e), p: e.pointerId, on: false }; });
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.p) return;
  const at = pt(e), dx = at.x - drag.x, dy = at.y - drag.y;
  if (!drag.on && Math.hypot(dx, dy) < 9) return;
  if (!drag.b.isConnected) { drag = null; return; }
  drag.on = true; drag.b.classList.add('drag'); drag.b.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`;
  const felt = app.querySelector('.felt'), out = at.y < rect(felt).bottom;
  felt.classList.toggle('drop', out && myTurn() && V.drawn);
  drag.out = out; drag.over = out ? document.elementFromPoint(e.clientX, e.clientY)?.closest('.meld') : null;
  const to = slot(at); app.querySelectorAll('.fan .ins').forEach(x => x.classList.remove('ins'));
  if (!out) app.querySelector('.fan').children[to]?.classList.add('ins'); drag.to = to;
});
addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.p) return;
  const d = drag; drag = null;
  if (!d.on) return tap(d.c);
  if (d.out) { // onto a formet that takes it, otherwise onto the pile
    const i = d.over ? +d.over.dataset.a.split(':')[1] : -1, was = new Set(sel);
    sel = new Set(was.has(d.c) ? was : [d.c]);
    if (i >= 0 && V.melds[i] && onMeld(i)) return;
    sel = was;
    return toss(d.c);
  }
  const from = order.indexOf(d.c);
  if (from >= 0 && d.to !== undefined) { order.splice(from, 1); order.splice(d.to, 0, d.c); saveOrder(); }
  draw();
});
addEventListener('pointercancel', () => { if (drag) { drag = null; draw(); } });
// Tells the table when this phone goes quiet on purpose, so the others can tell it from a lost connection.
let left = false;
function bye(how) {
  if (left || !id || !token() || !V || V.seat === null) return;
  left = how === 'out';
  Live.call('rami_act', { p_id: id, p_token: token(), p_act: how, p_arg: {} }, true).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.hidden) bye('away'); poll(); });
addEventListener('pageshow', e => { left = false; if (e.persisted) poll(); });
addEventListener('resize', () => { if (V?.hand && !drag?.on) draw(); });
addEventListener('online', poll);
addEventListener('hashchange', () => location.reload());
draw(); poll();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
