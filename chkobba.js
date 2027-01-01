// Chkobba: the table. room.js holds what every game shares; chk.js the rules and the computer.
const FILE = ['A', '2', '3', '4', '5', '6', '7', 'D', 'V', 'R'], SUITS = ['S', 'H', 'C', 'D'], SPOKEN = ['pique', 'coeur', 'trèfle', 'carreau'];
const CALL = ['Las', 'Dou', 'Tris', 'Kwatrou', 'Chinkou', 'Sis', 'Sab3a', 'Moujira', 'Kawwal', 'Rayy'];
const call = c => c === 36 ? 'Sab3a el 7aya' : CALL[c % 10], cardName = c => CALL[c % 10] + ' ' + SPOKEN[Chk.suit(c)];
const card = (c, cls) => pic('ck/' + FILE[c % 10] + SUITS[Chk.suit(c)], cls);
const plus = () => '';
Object.assign(ERR, { musttake: 'Lazem te5ou: el carta hedhi tekel.', take: 'El kwaret hedhom ma yjiwech 9adha.', card: 'El carta hedhi mouch 3andek.' });

// What is on show runs a little behind the referee: each play is acted out, so nobody misses what was taken.
let shown = [], held = [], queue = [], now = null, seen = 0, round = '', playing = 0;
const waiting = () => !!now || queue.length > 0, pace = () => 700, fit = size;
const picked = () => held.find(c => sel.has(c));
const key = v => v.rounds.length + '/' + v.score.join();

function accept(v, own) {
  if (V && v.v < V.v) return;
  const was = V; V = v;
  if (!was || was.turn !== v.turn || was.phase !== v.phase) { note = ''; ask = ''; }
  if (!v.table) { shown = held = []; if (v.phase === 'deal') snd('shuffle'); return; }
  if (v.phase === 'deal') { if (was?.phase !== 'deal') snd('shuffle'); shown = []; held = []; queue = []; now = null; round = ''; return; }
  const fresh = v.log.filter(e => e.i > seen), same = was?.table && v.phase === 'play' ? round === key(v) : round !== '';
  if (!was || !same || fresh.length && fresh[0].i !== seen + 1) { // first look, or too much was missed: show it as it is
    const start = was && was.phase !== 'play' && v.phase === 'play' && !v.log.length;
    clearTimeout(playing); playing = 0; queue = []; now = null; shown = v.table; held = v.hand; round = key(v); seen = v.log.at(-1)?.i || 0; sel.clear();
    if (start) dealSounds(); else if (myTurn()) knock(.2);
    dealt = !!start; titles(); return;
  }
  seen = v.log.at(-1)?.i || 0;
  const mineFirst = own === 'play' && now; // already on the table since the touch
  if (mineFirst) Object.assign(now, fresh.shift());
  queue.push(...fresh);
  if (mineFirst) settle(); else next();
}
const titles = () => { document.title = (myTurn() ? 'Dourek! ' : '') + 'Chkobba en ligne'; };
const dealSounds = () => { for (let i = 0; i < 7; i++) snd('draw', i * .12, .8); };
function next() {
  if (now) return;
  now = queue.shift() || null;
  if (now) { snd('throw'); settle(); } else finish();
}
function settle() { // the played card lies beside what it takes, then they leave together
  clearTimeout(playing);
  playing = setTimeout(() => {
    const e = now;
    playing = 0; now = null;
    shown = e.t.length ? shown.filter(c => !e.t.includes(c)) : shown.concat(e.c); held = held.filter(c => c !== e.c);
    if (e.t.length) snd('down');
    lastPut = e.t.length ? null : e.c;
    next(); draw();
  }, now.k ? 1900 : now.t.length ? 1150 : 380);
  if (now.k) { snd('throw', .12, 1.2); snd('fan', .3, 1.2, 1); snd('chips', .7, 1, 2); try { navigator.vibrate?.([80, 60, 160]); } catch (e) {} }
}
let lastPut = null;
function finish() { // caught up with the referee
  if (!V?.hand) return;
  const more = V.hand.filter(c => !held.includes(c)).length;
  if (V.phase === 'play') { shown = V.table; held = V.hand; if (more) { dealt = true; for (let i = 0; i < 4; i++) snd('draw', i * .12, .8); } if (V.turn === V.seat) { knock(.3); try { navigator.vibrate?.(120); } catch (e) {} } }
  sel.forEach(c => held.includes(c) || sel.delete(c));
  if (V.phase !== 'play') { shown = []; held = []; snd('fan', .1, 1, 1); }
  titles();
}
function before(name, arg) { if (name === 'play') { now = { p: V.seat, c: arg.c, t: arg.t, k: false }; snd('throw'); draw(); } }
function after() { if (now && !playing) { now = null; held = V.hand || []; } } // the referee refused

// ----- the table -----
function state() {
  if (note) return [note, 'bad'];
  if (off) return ['Ma fammech internet, n3awdou njarbou...', 'bad'];
  if (now) return [`${face(now.p)} ${now.p === V.seat ? 'Inti' : nm(now.p)}: ${call(now.c)}${now.t.length ? ' te5ou ' + now.t.map(call).join(' + ') : ''}`, now.t.length ? 'good' : ''];
  if (V.phase !== 'play' || waiting()) return ['', ''];
  if (!myTurn()) return gone(V.turn) ? [`${gone(V.turn)[0]} ${nm(V.turn)} ${gone(V.turn)[2]}`, 'bad'] : [`Dour ${face(V.turn)} ${nm(V.turn)}`, ''];
  const c = picked();
  if (c === undefined) return ['Dourek: e5tar carta', 'bad'];
  const o = Chk.options(shown, c);
  return o.length ? [o.length > 1 ? `${call(c)}: fama ${o.length} tori9` : `${call(c)} te5ou ${o[0].map(call).join(' + ')}`, 'good'] : [`${call(c)}: to93ed 3al tawla`, ''];
}
function actions() {
  if (V.phase === 'play' && !waiting() && V.turn !== V.seat && V.late && !bot(V.turn)) return btn('skip', 'Kammel 3la ' + nm(V.turn));
  const c = picked(), o = c === undefined ? [] : Chk.options(shown, c);
  return btn('go', c !== undefined && !o.length ? 'Tayach' : '5oudh', myTurn() && c !== undefined ? 'class="go"' : 'disabled');
}
function overlay() {
  const c = picked();
  if (ask === 'way' && c !== undefined && myTurn()) return `<div class="over"><section class="box"><h2>Chnoua te5ou bel ${call(c)}?</h2><div class="ways">${Chk.options(shown, c).map((t, i) => btn('way:' + i, t.map(x => card(x)).join(''), `aria-label="${t.map(cardName).join(' w ')}"`)).join('')}</div>${btn('ask:', 'Batel')}</section></div>`;
  if (waiting()) return '';
  const o = common(); if (o) return o;
  if (V.phase !== 'round' && V.phase !== 'over') return '';
  const r = V.rounds.at(-1), hi = Math.max(...V.score), win = sides().filter(i => V.score[i] === hi), yes = '<b class="yes">✓</b>';
  const baji = k => r.w[k] === null ? ' <small class="mut">(baji)</small>' : '';
  const row = (t, f) => `<tr><td>${t}</td>${sides().map(i => `<td>${f(i)}</td>`).join('')}</tr>`;
  return `<div class="over"><section class="box"><h2 style="font-size:26px">${V.phase === 'over' ? `${sideName(win[0])} reb7${V.team ? 'ou' : ''}!` : 'Wfe el tour'}</h2>
  ${V.phase === 'round' && hi >= V.limit ? '<p>Ta3adol: nzidou tour bech na3rfou chkoun yerba7.</p>' : ''}
  <table><thead><tr><th></th>${sides().map(i => `<th>${sideName(i)}</th>`).join('')}</tr></thead><tbody>${row('Karta' + baji(0), i => `${r.k[i]} ${r.w[0] === i ? yes : ''}`)}${row('Dinari' + baji(1), i => `${r.d[i]} ${r.w[1] === i ? yes : ''}`)}${row('Sab3a el 7aya', i => r.w[2] === i ? yes : '')}${row('Bermila' + baji(3), i => r.w[3] === i ? yes : '')}${row('Chkobba', i => r.c[i] || '')}${row('<b>El tour</b>', i => `<b>+${r.v[i]}</b>`)}${row('<b>El majmou3</b>', i => `<b style="font-size:22px">${V.score[i]}</b>`)}</tbody></table>
  <p class="err">${note}</p>${btn('next', V.phase === 'over' ? 'Revanche' : 'El tour el jey', 'class="go"')}${btn('sheet', 'Chouf el score')}</section></div>`;
}
function table() {
  const [st, cls] = state(), c = picked(), can = c !== undefined && myTurn() ? new Set(Chk.options(shown, c).flat()) : new Set();
  const lay = shown.concat(now && !shown.includes(now.c) ? now.c : []);
  const mark = x => now ? (x === now.c ? 'new' : now.t.includes(x) ? 'hit' : '') : can.has(x) ? 'can' : x === lastPut ? 'land' : '';
  return `<div class="stage chk ${rot() ? 'rot' : ''} ${wide() ? 'wide' : ''}"><div class="table">${bar(i => V.won ? `<small>${V.won[i]} kwaret</small>` : '')}
  <div class="felt"><div class="pods">${pods(p => V.counts?.[p] ?? '')}</div>
  <div class="mid"><div class="stock" role="img" aria-label="El paquet: ${V.stock ?? 0}">${V.stock ? back.repeat(Math.min(3, Math.ceil(V.stock / 8))) + `<small>${V.stock}</small>` : '<span class="hole"></span>'}</div></div>
  <div class="mat" data-a="mat">${lay.map(x => `<span class="c ${mark(x)}" role="img" aria-label="${cardName(x)}">${card(x)}${x === now?.c && !now.k ? `<b>${call(x)}</b>` : ''}</span>`).join('')}</div>
  ${now?.k ? `<div class="shout" role="alert"><small>${face(now.p)} ${nm(now.p)}</small>CHKOBBA!</div>` : ''}</div>
  <p class="status ${cls}" role="status">${st}</p>
  <div class="mine">${held.filter(x => x !== now?.c).map((x, i) => `<button type="button" data-c="${x}" class="${sel.has(x) ? 'sel' : ''} ${dealt ? 'in' : ''}" ${dealt ? `style="animation-delay:${i * 120}ms"` : ''} aria-pressed="${sel.has(x)}" aria-label="${cardName(x)}">${card(x)}</button>`).join('')}</div>
  <div class="acts">${actions()}</div></div>${overlay()}</div>`;
}
// The cards on the table are as big as the room allows.
function size() {
  const m = app.querySelector('.mat');
  if (!m?.children.length) return;
  for (let w = 92; w >= 30; w -= 2) { m.style.setProperty('--w', w + 'px'); if (m.scrollHeight <= m.clientHeight + 1 && m.scrollWidth <= m.clientWidth + 1) return; }
}

// ----- playing a card -----
function put(c) {
  if (!myTurn()) { note = ERR.turn; return draw(); }
  const o = Chk.options(shown, c);
  sel = new Set([c]);
  if (o.length > 1) { ask = 'way'; return draw(); }
  act('play', { c, t: o[0] || [] });
}
function press(a, x) {
  const c = picked();
  if (c === undefined) return false;
  if (a === 'go' || a === 'mat') return put(c), true;
  if (a === 'way') { ask = ''; return act('play', { c, t: Chk.options(shown, c)[+x] }), true; }
  return false;
}
// Touch a card to see what it takes, touch it again (or drag it up) to play it.
function tap(c) { if (sel.has(c) && myTurn()) return put(c); sel = new Set(sel.has(c) ? [] : [c]); note = ''; draw(); }
app.addEventListener('pointerdown', e => { const b = e.target.closest('.mine [data-c]'); if (!b || drag || e.button) return; e.preventDefault(); drag = { b, c: +b.dataset.c, ...pt(e), p: e.pointerId, on: false }; });
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.p) return;
  const at = pt(e), dx = at.x - drag.x, dy = at.y - drag.y;
  if (!drag.on && Math.hypot(dx, dy) < 9) return;
  if (!drag.b.isConnected) { drag = null; return; }
  const felt = app.querySelector('.felt');
  drag.on = true; drag.b.classList.add('drag'); drag.b.style.transform = `translate(${dx}px,${dy}px) scale(1.05)`;
  drag.out = at.y < rect(felt).bottom; felt.classList.toggle('drop', drag.out && myTurn());
});
addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.p) return;
  const d = drag; drag = null;
  if (!d.on) tap(d.c); else if (d.out) put(d.c); else draw();
});
addEventListener('pointercancel', () => { if (drag) { drag = null; draw(); } });
begin();
