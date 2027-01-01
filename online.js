{
const app = document.getElementById('app'), STORE = 'rami-online';
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const btn = (a, t, x = '', on) => `<button type="button" data-a="${a}" ${on === undefined ? '' : `aria-pressed="${!!on}"`} ${x}>${t}</button>`;
const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUIT = ['S', 'H', 'C', 'D'], SAY = ['pique', 'coeur', 'trèfle', 'carreau'];
const cardName = c => Rami.joker(c) ? 'joker' : RANK[Rami.rank(c)] + ' ' + SAY[Rami.suit(c)];
const card = c => {
  if (Rami.joker(c)) return '<span class="k jk"><b>JOKER</b><svg class="m"><use href="#sj"/></svg></span>';
  const r = Rami.rank(c), s = Rami.suit(c);
  return `<span class="k ${s % 2 ? 'red' : ''}"><b>${RANK[r]}</b><svg class="s"><use href="#s${s}"/></svg>${r > 10 ? `<img src="cards/${RANK[r]}${SUIT[s]}.webp" alt="" draggable="false">` : `<svg class="m"><use href="#s${s}"/></svg>`}</span>`;
};
const back = '<span class="k back"></span>';
const ERR = {
  gone: 'Et tawla hedhi ma 3adch mawjouda.', started: 'El lo3ba bdet deja.', taken: 'El blasa hedhi 5dhaha wa7ed e5er.', name: 'Ekteb esmek.', full: 'Fama barcha twawel taw. 3awed ba3d chwaya.',
  turn: 'Mouch dourek.', drawn: 'Deja jbedt.', draw: 'Ejbed carta 9bal.', min: 'Lazem 71 wala akther bech tahbet.', must: 'Lazem tahbet bel carta elli 5dhitha, wala trajja3ha.',
  keep: 'Lazem tab9alek carta bech ttayachha.', meld: 'Mouch formet s7i7a.', notdown: 'Lazem tahbet 9bal.', late: 'Fama chkoun hbat: ma 3adch tnajem friche.', early: 'Estanna chwaya.', missing: 'El online mazel ma tfa33elch fi Supabase.', phase: 'Et tawla tbadlet, 3awed chouf.'
};
const why = e => e.server ? ERR[e.message] || 'Fama mochkla, 3awed.' : 'Ma fammech internet, 3awed.';

let mine = {}, form = { name: '', n: 4, team: true, limit: 1000 }, err = '', busy = false;
try { const o = JSON.parse(localStorage.getItem(STORE)); if (o) { mine = o.mine || {}; form = Object.assign(form, o.form); } } catch (e) {}
const keep = () => { try { const ids = Object.keys(mine).sort((a, b) => mine[b].at - mine[a].at).slice(0, 5); mine = Object.fromEntries(ids.map(i => [i, mine[i]])); localStorage.setItem(STORE, JSON.stringify({ mine, form })); } catch (e) {} };

const id = /^#r=([a-z0-9]{6,20})$/.exec(location.hash)?.[1];
let V = null, order = [], sel = new Set(), sure = null, note = '', fresh = new Set(), dealt = false, sheet = false, off = false, dead = '', timer, drag = null, by = 0;
const token = () => mine[id]?.token;
const link = () => location.origin + location.pathname + '#r=' + id;
const nm = p => esc(V.names[p]), side = p => V.team ? p % 2 : p;
const first = s => s.length > 12 ? s.split(/\s+/)[0] : s;
const sideName = i => V.team ? [i, i + 2].map(p => esc(first(V.names[p] || ''))).join(' & ') : nm(i);
const sides = () => V.score.map((_, i) => i);

// ----- pages before the game -----
const startPage = () => {
  const last = Object.entries(mine).sort((a, b) => b[1].at - a[1].at)[0];
  return `<div class="page"><header><h1>Rami en ligne</h1>${btn('home', 'Jeux')}</header>
  ${last ? `<section class="box"><h2>3andek tawla me7loula</h2>${btn('open:' + last[0], 'Erja3 lel tawla', 'class="go"')}</section>` : ''}
  <section class="box"><h2>A3mel tawla</h2><label>Esmek<input id="name" maxlength="18" autocomplete="off" value="${esc(form.name)}"></label>
  <div class="row">${btn('team:1', 'Équipe (4)', '', form.team)}${btn('team:0', 'Kol wahed wahdou', '', !form.team)}</div>
  ${form.team ? '' : `<div class="row">${[2, 3, 4].map(n => btn('n:' + n, n + ' la3eb', '', form.n === n)).join('')}</div>`}
  <div><p style="font-weight:500;margin-bottom:6px">Tor7 youfa fi</p><div class="row">${[500, 1000, 1500, 2500].map(n => btn('lim:' + n, n, '', form.limit === n)).join('')}</div></div>
  <p class="err" role="alert">${err}</p>${btn('create', 'A3mel et tawla', 'class="go"')}<p class="mut">Ba3dha tab3ath el lien wala el QR l s7abek.</p></section></div>`;
};
const seatsHtml = pick => {
  const one = p => V.names[p] ? `<div>${nm(p)}${p === V.seat ? ' (inti)' : ''}</div>` : pick ? btn('sit:' + p, 'O93ed hna') : '<div style="font-weight:400">Nestannaw...</div>';
  return V.team ? `<div class="seats"><h3>Équipe 1</h3>${one(0)}${one(2)}</div><div class="seats"><h3>Équipe 2</h3>${one(1)}${one(3)}</div>` : `<div class="seats">${V.names.map((_, p) => one(p)).join('')}</div>`;
};
const lobby = () => {
  const inside = V.seat !== null, left = V.names.filter(x => !x).length;
  return `<div class="page"><header><h1>Rami en ligne</h1>${btn('leave', 'Jeux')}</header>
  <section class="box"><h2>${inside ? `Mazel ${left} la3eb` : 'Od5ol lel tawla'}</h2><p class="mut">Tor7 youfa fi ${V.limit}</p>
  ${inside ? '' : `<label>Esmek<input id="name" maxlength="18" autocomplete="off" value="${esc(form.name)}"></label>`}${seatsHtml(!inside)}<p class="err" role="alert">${err}</p></section>
  ${inside ? `<section class="box qr"><h2>Yscaniw hedha bech yod5lou</h2>${Live.qr(link())}${btn('copy', 'Ansa5 el lien', 'class="go"')}<p class="mut" role="status">${note}</p></section>` : ''}</div>`;
};
const notice = (a, b) => `<div class="page"><header><h1>Rami en ligne</h1>${btn('leave', 'Jeux')}</header><section class="box"><h2>${a}</h2><p>${b}</p></section></div>`;

// ----- the table -----
const myTurn = () => V.phase === 'play' && V.turn === V.seat;
const chosen = () => V.hand.filter(c => sel.has(c));
const LOG = {
  place: e => `${nm(e.p)} tayach placé: +30`, down: e => `${nm(e.p)} hbat b ${e.x}`, take: e => `${nm(e.p)} 5dha el matyoucha`, add: e => `${nm(e.p)} zed 3la formet`, swap: e => `${nm(e.p)} 5dha el joker`,
  skip: e => `Kammelna 3la ${nm(e.p)}`, close: e => `${nm(e.p)} sakker`, friche: () => 'El kol 9bel el friche', bad: e => `${nm(e.p)}: friche`
};
function move(m) { // what the chosen cards can do to a formet on the table
  const c = chosen();
  if (!myTurn() || !V.drawn || !V.down[V.seat] || !c.length || V.must !== null) return null;
  const j = m.c.find(Rami.joker);
  if (c.length === 1 && !Rami.joker(c[0]) && j !== undefined && Rami.norm(m.c.filter(x => x !== j).concat(c))) return 'swap';
  return c.length < V.hand.length && Rami.norm(m.c.concat(c)) ? 'add' : null;
}
const placeable = c => !Rami.joker(c) && V.melds.some(m => Rami.norm(m.c.concat(c)));
function status() {
  if (note) return [note, 'bad'];
  if (off) return ['Ma fammech internet, n3awdou njarbou...', 'bad'];
  if (V.phase !== 'play') return ['', ''];
  if (!myTurn()) return [`Dour ${nm(V.turn)}`, ''];
  if (!V.drawn) return ['Dourek: ejbed mel paquet wala 5oudh el matyoucha', 'bad'];
  if (V.must !== null) return ['Ahbet bel carta elli 5dhitha, wala rajja3ha', 'bad'];
  if (!sel.size) return ['Dourek: e5tar kwaret bech tahbet, wala wa7da bech ttayachha', 'bad'];
  const b = Rami.best(chosen(), 0, true);
  if (b.pts) return [V.down[V.seat] || b.pts >= 71 ? `Formet s7i7a: ${b.pts}` : `Formet s7i7a: ${b.pts}, mazel ${71 - b.pts} bech tahbet`, ''];
  return [sel.size > 2 ? 'El kwaret hedhom mouch formet' : '', ''];
}
function actions() {
  const out = [btn('sort', 'Ratteb', 'class="small"')], c = chosen();
  if (V.phase === 'play' && !V.melds.length) { const k = V.fr.filter(Boolean).length; out.push(btn('friche', V.bad ? 'Friche!' : 'Friche' + (k ? ` ${k}/${V.n}` : ''), V.bad ? 'class="go"' : '', V.bad ? undefined : V.fr[V.seat])); }
  if (myTurn() && V.drawn) {
    const b = c.length ? Rami.best(c, 0, true) : { pts: 0, melds: [] }, ok = b.pts && c.length < V.hand.length && (V.down[V.seat] || b.pts >= 71);
    if (V.must !== null) out.push(btn('untake', 'Rajja3ha'));
    out.push(btn('down', 'Ahbet' + (b.pts ? ' ' + b.pts : ''), ok ? 'class="go"' : 'disabled'));
    if (V.must === null) out.push(btn('discard', sure !== null && c[0] === sure ? 'Placé +30, akked' : 'Tayach', c.length === 1 ? 'class="go"' : 'disabled'));
  } else if (V.phase === 'play' && !myTurn() && V.late) out.push(btn('skip', 'Kammel 3la ' + nm(V.turn)));
  return out.join('');
}
const fan = () => {
  const n = Math.max(7, Math.ceil(order.length / 2));
  return `<div class="fan" style="--n:${n}">${order.map((c, i) => `<button type="button" data-c="${c}" class="${sel.has(c) ? 'sel' : ''} ${dealt || fresh.has(c) ? 'in' : ''}" ${dealt ? `style="animation-delay:${i * 60}ms"` : ''} aria-pressed="${sel.has(c)}" aria-label="${cardName(c)}">${card(c)}</button>`).join('')}</div>`;
};
const history = () => `<div class="scroll"><table><thead><tr><th>Jarya</th>${sides().map(i => `<th>${sideName(i)}</th>`).join('')}</tr></thead><tbody>${V.rounds.map((r, k) => `<tr><td>${k + 1}${r.f ? ' friche' : ''}</td>${r.v.map((x, i) => `<td>${x}${r.w === i ? ' ✓' : ''}</td>`).join('')}</tr>`).reverse().join('')}</tbody></table></div>`;
function overlay() {
  if (sheet) return `<div class="over"><section class="box"><h2>El score, youfa fi ${V.limit}</h2><div class="row">${sides().map(i => `<p style="flex:1"><b style="font-size:28px">${V.score[i] + V.pls[i]}</b><br>${sideName(i)}</p>`).join('')}</div>${V.rounds.length ? history() : ''}${btn('sheet', 'Sakker', 'class="go"')}${btn('leave', 'O5rej lel Jeux')}<p class="mut">Ken 5rajt, et tawla to93ed w tnajem terja3elha.</p></section></div>`;
  if (V.phase === 'deal') {
    const d = (V.starter + V.n - 1) % V.n, me = d === V.seat;
    return `<div class="over"><section class="box" style="text-align:center"><div class="deck" aria-hidden="true">${back.repeat(4)}</div><h2>${me ? '3lik inti tmachki w tfarra9' : nm(d) + ' ymachki w yfarra9'}</h2><p>${V.starter === V.seat ? 'Inti' : nm(V.starter)} ${V.starter === V.seat ? 'tebda' : 'yebda'} el jarya.</p>${me || V.late ? btn('deal', 'Machki w farra9', 'class="go"') : ''}${V.rounds.length ? btn('sheet', 'Chouf el score') : ''}<p class="err">${note}</p></section></div>`;
  }
  if (V.phase === 'round' || V.phase === 'over') {
    const r = V.rounds.at(-1), lo = Math.min(...V.score), win = sides().filter(i => V.score[i] === lo), hi = Math.max(...V.score);
    return `<div class="over"><section class="box"><h2 style="font-size:26px">${V.phase === 'over' ? (win.length > 1 ? 'Ta3adol: ' : '') + win.map(sideName).join(' w ') + (win.length > 1 ? '' : ' reb7!') : r.f ? 'Friche' : nm(r.c) + ' sakker!'}</h2>
    ${V.phase === 'over' && hi > lo ? `<p>5sar: ${sides().filter(i => V.score[i] === hi).map(sideName).join(' w ')} (${hi})</p>` : ''}${r.f ? `<p>N3awdou el jarya, w ${nm(r.j)} yebda.</p>` : ''}
    <table><thead><tr><th></th><th>El jarya</th><th>El majmou3</th></tr></thead><tbody>${sides().map(i => `<tr><td>${sideName(i)}</td><td>${r.v[i] > 0 ? '+' : ''}${r.v[i]}</td><td><b>${V.score[i]}</b></td></tr>`).join('')}</tbody></table>${r.s ? `<p class="mut">Joker fadhil: ${r.s}, +${r.s * 50} 3al lo5rin.</p>` : ''}
    ${(V.shown || []).map((h, p) => h.length && p !== r.c ? `<div><p class="mut">${nm(p)}${V.down[p] ? '' : ': ma hbatch'}</p><div class="shown">${h.map(card).join('')}</div></div>` : '').join('')}
    <p class="err">${note}</p>${btn('next', V.phase === 'over' ? 'Revanche' : 'El jarya el jeya', 'class="go"')}${btn('sheet', 'Chouf el score')}</section></div>`;
  }
  return '';
}
function table() {
  const others = [...Array(V.n - 1).keys()].map(i => (V.seat + V.n - 1 - i) % V.n), [st, cls] = status(), say = V.log.slice(-2).map(e => LOG[e.a]?.(e)).filter(Boolean), on = myTurn() && !V.drawn;
  return `<div class="table"><div class="bar">${btn('sheet', 'Score')}<p>${sides().map(i => `<span>${sideName(i)}<b>${V.score[i] + V.pls[i]}</b></span>`).join('')}</p></div>
  <div class="felt"><div class="pods">${others.map(p => `<div class="pod ${V.phase === 'play' && V.turn === p ? 'on' : ''}"><strong>${nm(p)}</strong>${V.counts[p]} kwaret${V.down[p] ? ', hbat' : ''}${V.fr[p] && !V.melds.length ? ', friche?' : ''}</div>`).join('')}</div>
  <div class="mid">${btn('draw', back + `<small>${V.stock}</small>`, `class="${on ? 'glow' : ''}" aria-label="Ejbed mel paquet"`)}${btn('take', (V.top === null ? '<span class="k" style="opacity:.25"></span>' : card(V.top)) + '<small>Matyoucha</small>', `class="${on && V.top !== null ? 'glow' : ''}" aria-label="5oudh el matyoucha: ${V.top === null ? 'fer8a' : cardName(V.top)}"`)}<div class="say" role="status"><b>${myTurn() ? 'Dourek' : ''}</b>${say.join('<br>')}</div></div>
  <div class="melds">${V.melds.map((m, i) => { const k = move(m); return btn('meld:' + i, m.c.map(card).join(''), `class="meld ${k ? 'ok' : ''}" aria-label="Formet: ${m.c.map(cardName).join(', ')}"`); }).join('')}</div></div>
  <p class="status ${cls}" role="status">${st}</p><div class="hand">${fan()}</div><div class="acts">${actions()}</div></div>${overlay()}`;
}

// ----- drawing and talking to the referee -----
function draw() {
  if (drag?.on) return;
  const top = app.querySelector('.melds')?.scrollTop, old = document.activeElement, key = old?.dataset?.a ? `[data-a="${old.dataset.a}"]` : old?.dataset?.c ? `[data-c="${old.dataset.c}"]` : '', typed = old?.id === 'name' ? [old.selectionStart, old.selectionEnd] : null;
  app.innerHTML = !id ? startPage() : dead ? notice('Mouch momkna', dead) : !V ? notice('Estanna...', off ? 'Ma fammech internet, n3awdou njarbou.' : 'Ndawrou 3la et tawla.') : V.phase === 'lobby' ? lobby() : V.seat === null ? notice('Et tawla bdet', 'El blayes el kol m3ebbyin.') : table();
  fresh.clear(); dealt = false;
  const m = app.querySelector('.melds'); if (m && top) m.scrollTop = top;
  if (typed) { const i = document.getElementById('name'); i?.focus(); i?.setSelectionRange(...typed); } else if (key) app.querySelector(key)?.focus({ preventScroll: true });
}
function accept(v) {
  if (V && v.v < V.v) return;
  const was = V, round = was && (was.phase !== 'play') && v.phase === 'play';
  V = v;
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
  if (!was || was.phase !== v.phase || was.turn !== v.turn) { note = ''; sure = null; }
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
      if (!busy) { if (v.same) { if (v.late !== V.late || was) { V.late = v.late; draw(); } } else { accept(v); draw(); } }
    } catch (e) {
      if (e.server && e.message === 'gone') { dead = ERR.gone; delete mine[id]; keep(); draw(); return; }
      if (e.server && e.message === 'missing') { dead = ERR.missing; draw(); return; }
      if (!off) { off = true; draw(); }
    }
  }
  clearTimeout(timer);
  timer = setTimeout(poll, V && V.hand && myTurn() ? 4000 : 1600);
}
async function act(name, arg = {}) {
  if (busy) return;
  busy = true; note = '';
  try { const v = await Live.call('rami_act', { p_id: id, p_token: token() || null, p_act: name, p_arg: arg }); if (['down', 'add', 'swap', 'discard'].includes(name)) sel.clear(); off = false; accept(v); }
  catch (e) { note = why(e); }
  busy = false; sure = null; draw();
  clearTimeout(timer); timer = setTimeout(poll, 1000);
}
async function enter(fn, body, room) {
  if (busy) return;
  form.name = document.getElementById('name').value.trim(); keep();
  if (!form.name) { err = ERR.name; return draw(); }
  busy = true; err = '';
  try {
    const r = await Live.call(fn, { ...body, p_name: form.name });
    mine[r.id] = { token: r.token, at: Date.now() }; keep();
    if (!room) { location.hash = 'r=' + r.id; return; }
    V = null;
  } catch (e) { err = why(e); }
  busy = false; draw(); poll();
}
function play(a, x) {
  if (a === 'home' || a === 'leave') { location.href = './'; return; }
  if (a === 'open') { location.hash = 'r=' + x; return; }
  if (!id || V?.phase === 'lobby') { const i = document.getElementById('name'); if (i) form.name = i.value; }
  if (a === 'team') { form.team = x === '1'; form.n = 4; }
  if (a === 'n') form.n = +x;
  if (a === 'lim') form.limit = +x;
  if (a === 'create') return enter('rami_create', { p_n: form.team ? 4 : form.n, p_team: form.team, p_limit: form.limit });
  if (a === 'sit') return enter('rami_join', { p_id: id, p_seat: +x }, true);
  if (a === 'copy') { navigator.clipboard?.writeText(link()).then(() => { note = 'Tnsa5: ab3thou l s7abek.'; draw(); }, () => { note = esc(link()); draw(); }); return; }
  if (a === 'sheet') sheet = !sheet;
  if (a === 'sort') { by++; sortHand(); }
  if (['deal', 'next', 'friche', 'skip', 'untake'].includes(a)) return act(a);
  if (a === 'draw' || a === 'take') {
    if (!myTurn()) note = ERR.turn; else if (V.drawn) note = ERR.drawn; else if (a === 'draw' || V.top !== null) return act(a);
  }
  if (a === 'down') return act('down', { m: Rami.best(chosen(), 0, true).melds });
  if (a === 'meld') { const m = V.melds[x], k = move(m); if (k) return act(k, { m: +x, c: chosen() }); if (sel.size) note = V.down[V.seat] ? ERR.meld : ERR.notdown; }
  if (a === 'discard') { const c = chosen()[0]; if (placeable(c) && sure !== c) { sure = c; note = 'Hedhi placé: ken ttayachha te5ou +30.'; } else return act('discard', { c }); }
  draw();
}
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { if (!['discard', 'sort', 'sheet'].includes(b.dataset.a)) note = ''; const [a, x] = b.dataset.a.split(':'); play(a, x); } else if (e.detail === 0) { const c = e.target.closest('[data-c]'); if (c) tap(+c.dataset.c); } });
const tap = c => { sel.has(c) ? sel.delete(c) : sel.add(c); note = ''; sure = null; draw(); };

// Tap a card to choose it, drag it to move it in the hand.
const slot = e => { const f = app.querySelector('.fan'), all = [...f.children], b = all[0].getBoundingClientRect(), n = +f.style.getPropertyValue('--n'), pitch = parseFloat(getComputedStyle(f).gridTemplateColumns), box = f.getBoundingClientRect(), left = box.left + (box.width - pitch * n) / 2, row = Math.max(0, Math.min(Math.ceil(all.length / n) - 1, Math.floor((e.clientY - box.top) / (b.height + 6)))); return Math.max(0, Math.min(all.length - 1, row * n + Math.max(0, Math.min(n - 1, Math.floor((e.clientX - left) / pitch))))); };
app.addEventListener('pointerdown', e => { const b = e.target.closest('.fan [data-c]'); if (!b || drag || e.button) return; e.preventDefault(); drag = { b, c: +b.dataset.c, x: e.clientX, y: e.clientY, p: e.pointerId, on: false }; });
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.p) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on && Math.hypot(dx, dy) < 9) return;
  if (!drag.b.isConnected) { drag = null; return; }
  drag.on = true; drag.b.classList.add('drag'); drag.b.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`;
  const to = slot(e); app.querySelectorAll('.fan .ins').forEach(x => x.classList.remove('ins'));
  app.querySelector('.fan').children[to]?.classList.add('ins'); drag.to = to;
});
addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.p) return;
  const d = drag; drag = null;
  if (!d.on) return tap(d.c);
  const from = order.indexOf(d.c);
  if (from >= 0 && d.to !== undefined) { order.splice(from, 1); order.splice(d.to, 0, d.c); saveOrder(); }
  draw();
});
addEventListener('pointercancel', () => { if (drag) { drag = null; draw(); } });
document.addEventListener('visibilitychange', poll);
addEventListener('online', poll);
addEventListener('hashchange', () => location.reload());
draw(); poll();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
