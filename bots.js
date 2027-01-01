// The computer player. Bot.move(view) looks only at what that seat may see and returns its next move;
// Bot.agree(view) answers a friche vote.
const Bot = (() => {
  const R = typeof Rami === 'undefined' ? require('./rules.js') : Rami;
  const need = v => v.high ? v.high.x + 1 : 71;
  const natural = c => !R.joker(c), worth = c => R.rank(c) === 1 ? 11 : Math.min(R.rank(c), 10);
  const fits = (v, c) => natural(c) && v.melds.some(m => R.norm(m.c.concat(c)) || R.swap(m.c, [c]));
  // How much a card helps the rest of the hand: neighbours of its suit, others of its rank.
  function use(c, hand) {
    let n = 0;
    for (const d of hand) {
      if (d === c || !natural(d) || d % 52 === c % 52) continue;
      if (R.rank(d) === R.rank(c)) n += 2;
      else if (R.suit(d) === R.suit(c)) {
        let gap = Math.abs(R.rank(d) - R.rank(c));
        if (R.rank(c) === 1 || R.rank(d) === 1) gap = Math.min(gap, 13 - gap); // the ace also follows the king
        n += gap === 1 ? 3 : gap === 2 ? 1.5 : 0;
      }
    }
    return n;
  }
  function throwAway(v) {
    const nat = v.hand.filter(natural);
    if (!nat.length) return v.hand[0];
    const kept = new Set(R.best(v.hand, 0).melds.flat()), loose = nat.filter(c => !kept.has(c));
    const cost = c => (fits(v, c) ? 30 : 0) + (kept.has(c) && loose.length ? 15 : 0) + use(c, v.hand) * (v.down[v.seat] ? 1 : 3) - worth(c) * (v.melds.length ? .9 : .3);
    return nat.reduce((a, c) => cost(c) < cost(a) ? c : a);
  }
  function move(v) {
    const me = v.seat, down = v.down[me];
    if (v.bad) return { a: 'friche' };
    if (!v.drawn) {
      if (v.top !== null) {
        if (R.close(v.hand.concat(v.top), v.melds.map(m => m.c), v.top)) return { a: 'take' };
        const b = R.best(v.hand.concat(v.top), 1), used = b.melds.some(m => m.includes(v.top));
        if (down ? natural(v.top) && v.hand.length > 1 && (used || fits(v, v.top)) : used && b.pts >= need(v)) return { a: 'take' };
      }
      return { a: 'draw' };
    }
    const shut = R.close(v.hand, v.melds.map(m => m.c), v.must);
    if (shut) return { a: 'close', x: shut };
    const b = R.best(v.hand, 1);
    if (v.must !== null && !(b.pts >= need(v) && b.melds.some(m => m.includes(v.must)))) return { a: 'untake' };
    if (b.melds.length && (down || b.pts >= need(v))) return { a: 'down', x: { m: b.melds } };
    if (down) {
      for (let m = 0; m < v.melds.length; m++) {
        const cards = v.melds[m].c, nat = v.hand.filter(natural);
        for (const c of nat) {
          if (R.swap(cards, [c])) return { a: 'swap', x: { m, c: [c] } };
          const d = nat.find(d => d > c && R.swap(cards, [c, d]));
          if (d !== undefined) return { a: 'swap', x: { m, c: [c, d] } };
        }
        for (const c of v.hand) {
          if (!natural(c)) continue;
          // The last card is for throwing, and had better not be one that fits.
          if (v.hand.filter(natural).length > 1 && R.norm(cards.concat(c))) return { a: 'add', x: { m, c: [c] } };
        }
      }
    }
    return { a: 'discard', x: { c: throwAway(v) } };
  }
  const agree = v => !v.hand.some(R.joker) && !R.best(v.hand, 0).melds.length && R.best(v.hand, 0).pts === 0;
  return { move, agree };
})();
if (typeof module !== 'undefined') module.exports = Bot;
