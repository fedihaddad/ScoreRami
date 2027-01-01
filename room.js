// What every online game shares: tables and codes, the lobby, sounds, connection, turning the screen, computer seats.
// Loaded after G is set; the game's own file adds accept, table, press, before, after, waiting, pace, fit, and calls begin().
const app = document.getElementById('app'), STORE = 'rami-online';
// G, set by the game's own file before this one runs: { key, name, page, round, limits, create }
const PAGE = { rami: 'online.html', chk: 'chkobba.html' };
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const btn = (a, t, x = '', on) => `<button type="button" data-a="${a}" ${on === undefined ? '' : `aria-pressed="${!!on}"`} ${x}>${t}</button>`;
const pic = (f, cls = '', style = '') => `<span class="k ${cls}" style="${style}"><img src="cards/${f}.webp" alt="" draggable="false"></span>`, back = pic('back');
const FACES = [...'😎🤠🦁🐺🦊🐯🦅🐍🐢🦈🐙🤖👽👻👑🎩🔥🐫'];
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ERR = {
  gone: 'Et tawla hedhi ma 3adch mawjouda.', started: 'El lo3ba bdet deja.', taken: 'El blasa hedhi 5dhaha wa7ed e5er.', name: 'Ekteb esmek.', full: 'Fama barcha twawel taw. 3awed ba3d chwaya.',
  turn: 'Mouch dourek.', drawn: 'Deja jbedt.', draw: 'Ejbed carta 9bal.', min: 'Ma yekfich bech tahbet.', must: 'Lazem tahbet bel carta elli 5dhitha, wala trajja3ha.',
  keep: 'Lazem tab9alek carta bech ttayachha.', meld: 'Mouch formet s7i7a.', notdown: 'Lazem tahbet 9bal.', late: 'Fama chkoun hbat.', early: 'Estanna chwaya.', code: 'Ekteb el code mta3 et tor7.', cam: 'Ma najjamnech n7ellou el caméra: ekteb el code.', missing: 'El online mazel ma tfa33elch fi Supabase.', phase: 'Et tawla tbadlet, 3awed chouf.'
};
const why = e => e.server ? ERR[e.message] || 'Fama mochkla, 3awed.' : 'Ma fammech internet, 3awed.';

let mine = {}, form = { name: '', n: 4, team: true, limits: {}, face: Math.floor(Math.random() * FACES.length), rot: false, mute: false }, err = '', busy = false;
try { const o = JSON.parse(localStorage.getItem(STORE)); if (o) { mine = o.mine || {}; form = Object.assign(form, o.form); } } catch (e) {}
if (!form.limits) form.limits = {};
const limit = () => G.limits.includes(form.limits[G.key]) ? form.limits[G.key] : G.limits[1];
const seats = () => G.pairs ? (form.n === 2 ? 2 : 4) : form.team ? 4 : form.n;
const keep = () => { try { const ids = Object.keys(mine).sort((a, b) => mine[b].at - mine[a].at).slice(0, 5); mine = Object.fromEntries(ids.map(i => [i, mine[i]])); localStorage.setItem(STORE, JSON.stringify({ mine, form })); } catch (e) {} };

let id = /^#r=([a-z0-9]{6,20})$/.exec(location.hash)?.[1];
// Goes to a table without reloading the page, so the sounds stay allowed by the phone.
const go = i => { if ((mine[i]?.g || G.key) !== G.key) { location.href = PAGE[mine[i].g] + '#r=' + i; return; } stopCam(); window.history.pushState(null, '', '#r=' + i); id = i; V = null; order = []; view = ''; err = ''; dead = ''; busy = false; draw(); poll(); };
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
// ----- pages before the game -----
const startPage = () => {
  const last = Object.entries(mine).sort((a, b) => b[1].at - a[1].at)[0], name = `<label>Esmek<input id="name" maxlength="18" autocomplete="off" value="${esc(form.name)}"></label>`;
  if (view === 'new' || view === 'solo') return `<div class="page"><header><h1>${view === 'solo' ? 'Wahdek' : 'Tor7 jdid'}</h1>${btn('view:', 'Rja3')}</header><section class="box">${name}${faces()}
  ${G.pairs ? `<div class="row">${[[2, '1 vs 1'], [4, '2 vs 2']].map(([n, t]) => btn('n:' + n, t, '', seats() === n)).join('')}</div>` : `<div class="row">${btn('team:1', 'Équipe (4)', '', form.team)}${btn('team:0', 'Kol wahed wahdou', '', !form.team)}</div>`}
  ${G.pairs || form.team ? '' : `<div class="row">${[2, 3, 4].map(n => btn('n:' + n, n + ' la3eb', '', form.n === n)).join('')}</div>`}
  <div><p style="font-weight:500;margin-bottom:6px">Tor7 youfa fi</p><div class="row">${G.limits.map(n => btn('lim:' + n, n, '', limit() === n)).join('')}</div></div>
  <p class="err" role="alert">${err}</p>${btn('create', 'Ebda el tor7', 'class="go"')}</section></div>`;
  if (view === 'join') return `<div class="page"><header><h1>Od5ol l tor7</h1>${btn('view:', 'Rja3')}</header><section class="box"><h2>Ekteb el code</h2><input id="code" inputmode="numeric" maxlength="12" autocomplete="off" aria-label="El code mta3 et tor7" placeholder="000000"><p class="err" role="alert">${err}</p>${btn('enter', 'Od5ol', 'class="go"')}</section>${btn('view:scan', 'Scanni el QR code', 'class="big"')}</div>`;
  if (view === 'scan') return `<div class="page"><header><h1>Scanni el QR</h1>${btn('view:join', 'Rja3')}</header><video id="cam" playsinline muted></video><p>7ot el QR code fi west el taswira.</p></div>`;
  return `<div class="page"><header><h1>${G.name} en ligne</h1>${btn('home', 'Jeux')}</header>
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
  return `<div class="page"><header><h1>${G.name} en ligne</h1>${btn('leave', 'Jeux')}</header>
  <section class="box"><h2>${inside ? `Mazel ${left} la3eb` : 'Od5ol lel tawla'}</h2><p class="mut">Tor7 youfa fi ${V.limit}</p>
  ${inside ? '' : `<label>Esmek<input id="name" maxlength="18" autocomplete="off" value="${esc(form.name)}"></label>${faces()}`}${seatsHtml(!inside)}<p class="err" role="alert">${err}</p></section>
  ${inside ? `<section class="box qr"><h2>El code mta3 et tor7</h2><p class="code">${esc(id)}</p><p class="mut">Yektbouh fi "Od5ol l tor7", wala yscaniw hedha:</p>${Live.qr(link())}${btn('copy', 'Ansa5 el lien', 'class="go"')}<p class="mut" role="status">${note}</p></section>` : ''}</div>`;
};
const notice = (a, b) => `<div class="page"><header><h1>${G.name} en ligne</h1>${btn('leave', 'Jeux')}</header><section class="box"><h2>${a}</h2><p>${b}</p></section></div>`;

// ----- the table -----
const myTurn = () => V.phase === 'play' && V.turn === V.seat && !waiting();
// The parts every table has: scores and buttons, the other players, the sheets.
const past = () => `<div class="scroll"><table><thead><tr><th>${G.round}</th>${sides().map(i => `<th>${sideName(i)}</th>`).join('')}</tr></thead><tbody>${V.rounds.map((r, k) => `<tr><td>${k + 1}${r.f ? ' friche' : ''}</td>${r.v.map((x, i) => `<td>${x}${r.w === i ? ' ✓' : ''}</td>`).join('')}</tr>`).reverse().join('')}</tbody></table></div>`;
function bar(extra = () => '') {
  const turnIt = svg('<rect x="8" y="3" width="8" height="13" rx="2"/><path d="M3 12v4a5 5 0 0 0 5 5h2m-2-2 2 2-2 2M21 12V8a5 5 0 0 0-3-4.600"/>'), loud = svg(`<path d="M4 9v6h4l5 4V5L8 9z"/>${form.mute ? '<path d="m17 9 5 6m0-6-5 6"/>' : '<path d="M16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/>'}`);
  return `<div class="bar">${btn('sheet', sides().map(i => `<span>${sideName(i)}<b>${V.score[i] + V.pls[i]}</b>${extra(i)}</span>`).join(''), `class="sc ${V.score.length > 2 ? 'many' : ''}"`)}${flat() ? '' : btn('rot', turnIt, 'aria-label="Dawwar et tawla"')}${btn('mute', loud, `aria-label="${form.mute ? 'Cha33el es sout' : 'Sakker es sout'}"`)}</div>`;
}
const others = () => [...Array(V.n - 1).keys()].map(i => (V.seat + V.n - 1 - i) % V.n);
const pods = line => others().map(p => `<div class="pod ${V.phase === 'play' && V.turn === p ? 'on' : ''} ${V.down?.[p] ? 'hb' : ''} ${gone(p) ? 'gone' : ''}"><i class="ava" aria-hidden="true">${face(p)}</i><strong>${nm(p)}</strong><span>${gone(p) ? gone(p)[1] : line(p)}</span>${gone(p) ? `<em class="why" aria-hidden="true">${gone(p)[0]}</em>` : ''}${plus(p)}</div>`).join('');
function common() { // the score sheet and the deal
  if (sheet) return `<div class="over"><section class="box"><h2>El score, youfa fi ${V.limit}</h2><div class="row">${sides().map(i => `<p style="flex:1"><b style="font-size:28px">${V.score[i] + V.pls[i]}</b><br>${sideName(i)}</p>`).join('')}</div>${V.rounds.length ? past() : ''}${btn('sheet', 'Sakker', 'class="go"')}${btn('leave', 'O5rej lel Jeux')}<p class="mut">Ken 5rajt, et tawla to93ed w tnajem terja3elha.</p></section></div>`;
  if (V.phase === 'deal') {
    const d = (V.starter + V.n - 1) % V.n, me = d === V.seat;
    return `<div class="over"><section class="box" style="text-align:center"><div class="deck mix" aria-hidden="true">${back.repeat(4)}</div><h2>${me ? '3lik inti tmachki w tfarra9' : nm(d) + ' ymachki w yfarra9'}</h2><p>${V.starter === V.seat ? 'Inti' : nm(V.starter)} ${V.starter === V.seat ? 'tebda' : 'yebda'} el ${G.round.toLowerCase()}.</p>${gone(d) ? `<p class="err">${gone(d)[0]} ${nm(d)} ${gone(d)[2]}</p>` : ''}${me || V.late && !bot(d) ? btn('deal', 'Machki w farra9', 'class="go"') : ''}${V.rounds.length ? btn('sheet', 'Chouf el score') : ''}<p class="err">${note}</p></section></div>`;
  }
  return '';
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
async function poll() {
  clearTimeout(timer);
  if (!id || dead || document.hidden) return;
  if (!busy) {
    try {
      const v = await Live.call('rami_get', { p_id: id, p_token: token() || null, p_v: V ? V.v : 0 }), was = off;
      off = false;
      if (v.game && v.game !== G.key) { if (mine[id]) { mine[id].g = v.game; keep(); } location.replace(PAGE[v.game] + '#r=' + id); return; }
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
  if (botTimer || !mine[id]?.bots || !V?.hand || document.hidden || waiting()) return;
  const dealer = (V.starter + V.n - 1) % V.n, round = V.rounds.length + '-' + V.score.join();
  const vote = V.phase === 'play' && V.fr?.[V.seat] && !V.melds.length && asked !== round;
  const p = V.phase === 'deal' ? dealer : V.phase === 'play' ? V.turn : -1;
  if (!vote && !bot(p)) return;
  const wait = vote ? 700 : V.phase === 'deal' ? 1600 : pace();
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
  before(name, arg);
  try { const v = await Live.call('rami_act', { p_id: id, p_token: token() || null, p_act: name, p_arg: arg }); if (!['deal', 'next', 'friche', 'skip'].includes(name)) sel.clear(); off = false; accept(v, name); }
  catch (e) { note = why(e); }
  busy = false; sure = null; flying = null; ask = ''; after(); draw();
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
    mine[r.id] = { token: r.token, at: Date.now(), g: G.key, ...(seats && { bots: seats }) }; keep();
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
  if (a === 'n') { form.n = +x; if (G.pairs) form.team = form.n === 4; }
  if (a === 'lim') form.limits[G.key] = +x;
  if (a === 'face') form.face = +x;
  if (a === 'rot') { form.rot = !form.rot; keep(); }
  if (a === 'mute') { form.mute = !form.mute; keep(); wake(); }
  if (a === 'ask') ask = x || '';
  if (a === 'create') return enter(G.create, { p_n: seats(), p_team: G.pairs ? seats() === 4 : form.team, p_limit: limit() });
  if (a === 'sit') return enter('rami_join', { p_id: id, p_seat: +x }, true);
  if (a === 'copy') { navigator.clipboard?.writeText(link()).then(() => { note = 'Tnsa5: ab3thou l s7abek.'; draw(); }, () => { note = esc(link()); draw(); }); return; }
  if (a === 'sheet') sheet = !sheet;
  if (['deal', 'next', 'skip'].includes(a)) return act(a);
  if (press(a, x)) return;
  draw();
}
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { note = ''; const [a, x] = b.dataset.a.split(':'); play(a, x); } else if (e.detail === 0) { const c = e.target.closest('[data-c]'); if (c) tap(+c.dataset.c); } });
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
// The game's file calls this once it is ready.
function begin() { draw(); poll(); if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); }
