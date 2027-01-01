// Rami: cards, formets, the table. room.js holds what every game shares.
const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUIT = ['S', 'H', 'C', 'D'], SAY = ['pique', 'coeur', 'trèfle', 'carreau'];
const cardName = c => Rami.joker(c) ? 'joker' : RANK[Rami.rank(c)] + ' ' + SAY[Rami.suit(c)];
const file = c => Rami.joker(c) ? 'X' + (1 + c % 2) : RANK[Rami.rank(c)] + SUIT[Rami.suit(c)];
const card = (c, cls, style) => pic(file(c), cls, style);
// Formets are shrunk until they all show: whole cards first, then only their top half.
function fit() {
  const m = app.querySelector('.melds');
  if (!m?.children.length) return;
  const ok = w => { m.style.setProperty('--w', w + 'px'); return m.scrollHeight <= m.clientHeight + 1 && m.scrollWidth <= m.clientWidth + 1; };
  for (let w = 62; w >= 44; w -= 2) if (ok(w)) return;
  m.classList.add('half');
  for (let w = 62; w >= 20; w -= 2) if (ok(w)) return;
}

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

const need = () => V.high ? V.high.x + 1 : 71; // points to go down: 71, then more than the best so far
const chosen = () => V.hand.filter(c => sel.has(c));
const plus = p => flash && flash.p === p && Date.now() < flash.t ? '<em class="plus">+30</em>' : '';
function moves(m) { // what the chosen cards can do to a formet on the table: take its joker, be added, or both
  const c = chosen();
  if (!myTurn() || !V.drawn || !V.down[V.seat] || !c.length || V.must !== null) return [];
  return [Rami.swap(m.c, c) && 'swap', c.length < V.hand.length && Rami.norm(m.c.concat(c)) && 'add'].filter(Boolean);
}
let shutAt = '', shutIs = null;
function shut() { // how the whole hand can go at once, if it can: closing asks for no points
  const k = V.id + V.v;
  if (shutAt !== k) { shutAt = k; shutIs = myTurn() && V.drawn ? Rami.close(V.hand, V.melds.map(m => m.c), V.must) : null; }
  return shutIs;
}
function onMeld(i) { // does it, or asks when there is a choice
  const k = moves(V.melds[i]);
  if (k.length === 1) act(k[0], { m: i, c: chosen() }); else if (k.length) { ask = 'joker' + i; draw(); }
  return k.length > 0;
}
const placeable = c => !Rami.joker(c) && V.melds.some(m => Rami.norm(m.c.concat(c)) || Rami.swap(m.c, [c]));
function state() {
  if (note) return [note, 'bad'];
  if (off) return ['Ma fammech internet, n3awdou njarbou...', 'bad'];
  if (V.phase !== 'play') return ['', ''];
  if (!myTurn()) return gone(V.turn) ? [`${gone(V.turn)[0]} ${nm(V.turn)} ${gone(V.turn)[2]}`, 'bad'] : [`Dour ${face(V.turn)} ${nm(V.turn)}`, ''];
  if (!V.drawn) return ['Dourek: ejbed carta', 'bad'];
  if (shut()) return ['Tnajem tsakker!', 'good'];
  if (V.must !== null) return ['Ahbet biha, wala rajja3ha (+30)', 'bad'];
  if (!sel.size) return ['Dourek: tayach carta', 'bad'];
  const b = Rami.best(chosen(), 0, true);
  if (b.pts) return [V.down[V.seat] || b.pts >= need() ? `Formet s7i7a: ${b.pts}` : `Formet s7i7a: ${b.pts}, lazem ${need()}`, 'good'];
  return ['', ''];
}
function actions() {
  const out = [btn('sort', 'Ratteb', 'class="small"')], c = chosen();
  if (V.phase === 'play' && !V.melds.length && !shut()) { const k = V.fr.filter(Boolean).length; out.push(btn('friche', V.bad ? 'Friche!' : 'Friche' + (k ? ` ${k}/${V.n}` : ''), V.bad ? 'class="go"' : '', V.bad ? undefined : V.fr[V.seat])); }
  if (myTurn() && V.drawn) {
    const b = c.length ? Rami.best(c, 0, true) : { pts: 0, melds: [] }, ok = b.pts && c.length < V.hand.length && (V.down[V.seat] || b.pts >= need());
    if (V.must !== null) out.push(btn('ask:untake', 'Rajja3ha'));
    if (shut()) out.push(btn('close', 'Sakker', 'class="go"'));
    if (ok || !shut()) out.push(btn('down', 'Ahbet' + (b.pts ? ' ' + b.pts : ''), ok ? 'class="go"' : 'disabled'));
  } else if (V.phase === 'play' && !myTurn() && V.late && !bot(V.turn)) out.push(btn('skip', 'Kammel 3la ' + nm(V.turn)));
  return out.join('');
}
const fan = () => {
  const n = wide() ? Math.max(8, order.length) : Math.max(7, Math.ceil(order.length / 2));
  return `<div class="fan ${sel.size && Rami.best(chosen(), 0, true).pts ? 'ok' : ''}" style="--n:${n}">${order.map((c, i) => `<button type="button" data-c="${c}" class="${sel.has(c) ? 'sel' : ''} ${c === flying ? 'gone' : ''} ${dealt || fresh.has(c) ? 'in' : ''}" ${dealt ? `style="animation-delay:${i * 60}ms"` : ''} aria-pressed="${sel.has(c)}" aria-label="${cardName(c)}">${card(c)}</button>`).join('')}</div>`;
};
function overlay() {
  if (sure !== null) return `<div class="over"><section class="box" style="text-align:center"><div class="deck">${card(sure)}</div><h2>Hedhi placé</h2><p>Ken ttayachha, +30 3likom.</p>${btn('discard:' + sure, 'Tayachha', 'class="go"')}${btn('nodrop', 'Le, 5alliha')}</section></div>`;
  const box = (c, h, p, yes, no) => `<div class="over"><section class="box" style="text-align:center"><div class="deck">${card(c)}</div><h2>${h}</h2><p>${p}</p>${yes}${no}</section></div>`, no = btn('ask:', 'Le');
  if (ask === 'take' && V.top !== null && !V.drawn) return box(V.top, 'Te5ou el matyoucha?', Rami.close(V.hand.concat(V.top), V.melds.map(m => m.c), V.top) ? 'Tnajem tsakker biha!' : `Lazem tahbet biha taw b ${need()} wala akther. Ken trajja3ha: +30.`, btn('take:1', 'Ne5ouha', 'class="go"'), no);
  if (ask === 'untake' && V.must !== null) return box(V.must, 'Trajja3ha?', 'Ghalta: +30 3likom.', btn('untake', 'Rajja3ha', 'class="go"'), no);
  const jm = ask.startsWith('joker') && V.melds[+ask.slice(5)];
  if (jm && moves(jm).length === 2) return box(jm.c.find(Rami.joker), 'Te5ou el joker?', 'Wala tzid el carta w el joker yab9a 3al tawla.', btn('put:swap', 'Ne5ou el joker', 'class="go"'), btn('put:add', 'Nzid el carta bark') + btn('ask:', 'Batel'));
  const c = common(); if (c) return c;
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
  const [st, cls] = state(), on = myTurn() && !V.drawn;
  const heap = flying !== null ? [...(V.heap || []), flying] : V.heap || (V.top === null ? [] : [V.top]), top = heap.at(-1), land = top !== undefined && top !== lastTop && flying === null;
  lastTop = top;
  return `<div class="stage ${rot() ? 'rot' : ''} ${wide() ? 'wide' : ''}"><div class="table">${bar()}
  <div class="felt ${V.melds.length > 5 ? 'busy' : ''} ${V.melds.length ? '' : 'none'}"><div class="pods">${pods(p => V.fr[p] && !V.melds.length ? 'Friche?' : V.counts[p])}</div>
  <div class="mid">${btn('draw', (V.stock ? back.repeat(Math.min(3, V.stock)) : '<span class="hole"></span>') + `<small>${V.stock}</small>`, `class="stock ${on ? 'glow' : ''}" aria-label="Ejbed mel paquet, ${V.stock} kwaret"`)}${btn('take', '<span class="hole"></span>' + heap.map((c, i) => card(c, land && i === heap.length - 1 ? 'land' : '', `rotate:${(c * 37) % 17 - 8}deg`)).join(''), `class="${on && V.top !== null ? 'glow' : ''}" aria-label="El matyoucha: ${V.top === null ? 'fer8a' : cardName(V.top)}"`)}${V.high ? `<p class="top">Man3a <b>${V.high.x}</b></p>` : ''}</div>
  <div class="melds">${V.melds.map((m, i) => { const k = moves(m).length; return btn('meld:' + i, m.c.map(c => card(c)).join(''), `class="meld ${k ? 'ok' : ''}" aria-label="Formet: ${m.c.map(cardName).join(', ')}"`); }).join('')}</div></div>
  <p class="status ${cls}" role="status" style="position:relative">${st}${plus(V.seat)}</p><div class="hand">${fan()}</div><div class="acts">${actions()}</div></div>${overlay()}</div>`;
}


function accept(v, own) {
  if (V && v.v < V.v) return;
  const was = V, round = was && (was.phase !== 'play') && v.phase === 'play';
  V = v;
  if (v.phase === 'deal' && v.hand && was?.phase !== 'deal') snd('shuffle');
  if (was && v.hand && (was.hand || was.phase === 'lobby')) hear(was, v, ['draw', 'take', 'untake', 'discard'].includes(own));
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
// What room.js asks of a game.
const waiting = () => false, after = () => {};
const pace = () => V.log.length || V.pile || V.drawn && V.stock < 108 - 14 * V.n - 1 ? 650 : 2300;
function before(name, arg) { if (name === 'discard') { flying = arg.c; snd('throw'); draw(); } else if (name === 'draw' || name === 'take') snd('draw'); else if (name === 'untake') snd('throw'); }
function press(a, x) { // true: handled, nothing more to draw
  if (a === 'put') return act(x, { m: +ask.slice(5), c: chosen() }), true;
  if (a === 'sort') { by++; sortHand(); snd('fan', 0, .8, 2); }
  if (a === 'friche' || a === 'untake') return act(a), true;
  if (a === 'nodrop') sure = null;
  if (a === 'take' && myTurn() && V.drawn && sel.size === 1) return toss(chosen()[0]), true;
  if (a === 'draw' || a === 'take') {
    if (!myTurn()) note = ERR.turn; else if (V.drawn) note = ERR.drawn; else if (a === 'take' && V.top !== null && !V.down[V.seat] && !x) ask = 'take'; else if (a === 'draw' || V.top !== null) return act(a), true;
  }
  if (a === 'close') return shut() ? (act('close', shut()), true) : false;
  if (a === 'down') return act('down', { m: Rami.best(chosen(), 0, true).melds }), true;
  if (a === 'meld') { if (onMeld(+x)) return true; if (sel.size) note = V.down[V.seat] ? ERR.meld : ERR.notdown; }
  if (a === 'discard') return act('discard', { c: +x }), true;
  return false;
}
// Throw a card: dropped on the table, or chosen and then a tap on the pile.
function toss(c) {
  if (myTurn() && V.drawn && V.must !== c) { // the card that closes: nothing to warn about
    const all = Rami.close(V.hand, V.melds.map(m => m.c), V.must, c);
    if (all) return act('close', all);
  }
  if (!myTurn()) note = ERR.turn; else if (!V.drawn) note = ERR.draw; else if (V.must === c) ask = 'untake'; else if (V.must !== null) note = ERR.must;
  else if (placeable(c)) sure = c; else return act('discard', { c });
  draw();
}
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
begin();
