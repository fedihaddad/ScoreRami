// Chkobba rules and its computer player. The referee in supabase/online.sql checks everything again.
// Cards: 0-39 (suit = n / 10 in the order spades, hearts, clubs, diamonds; value = n % 10 + 1: 1-7, queen 8, jack 9, king 10).
const Chk = (() => {
  const value = c => c % 10 + 1, suit = c => Math.floor(c / 10);
  // What card c can take from the table: cards of its own value if there are any, otherwise every group adding up to it.
  function options(table, c) {
    const v = value(c), same = table.filter(x => value(x) === v);
    if (same.length) return same.map(x => [x]);
    const out = [];
    const grow = (from, sum, group) => { for (let i = from; i < table.length; i++) { const s = sum + value(table[i]); if (s === v) out.push([...group, table[i]]); else if (s < v) grow(i + 1, s, [...group, table[i]]); } };
    grow(0, 0, []);
    return out;
  }
  return { value, suit, options };
})();
// The computer: sees its own hand, the table and the counts, nothing else.
const Bot = (() => {
  const worth = c => 1 + (Chk.suit(c) === 3 ? 1.3 : 0) + (Chk.value(c) === 7 ? 4 : Chk.value(c) === 6 ? 1 : 0) + (c === 36 ? 9 : 0);
  function move(v) {
    const last = v.stock === 0 && v.counts.reduce((a, b) => a + b) === 1;
    let best = null;
    for (const c of v.hand) for (const t of Chk.options(v.table, c).concat(Chk.options(v.table, c).length ? [] : [[]])) {
      const left = v.table.filter(x => !t.includes(x)).concat(t.length ? [] : [c]), sum = left.reduce((a, x) => a + Chk.value(x), 0);
      let s = t.length ? [c, ...t].reduce((a, x) => a + worth(x), 0) : -worth(c) * .5;
      if (!left.length) s += last ? 0 : 10;
      else if (sum <= 10) s -= sum === 7 ? 5 : 4;              // the next player could clear the table
      s -= left.reduce((a, x) => a + worth(x), 0) * .25;
      s += v.hand.filter(x => x !== c && Chk.value(x) === Chk.value(c)).length * (t.length ? 0 : 1.5); // can take it back
      if (!best || s > best.s) best = { s, c, t };
    }
    return { a: 'play', x: { c: best.c, t: best.t } };
  }
  return { move };
})();
if (typeof module !== 'undefined') module.exports = { Chk, Bot };
