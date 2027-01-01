// Rami rules the page needs: what a formet is, and the best way to split chosen cards.
// The referee in supabase/online.sql checks everything again.
// Cards: 0-103 two packs (suit = n % 52 / 13, rank = n % 13 + 1), 104-107 jokers.
const Rami = (() => {
  const joker = c => c >= 104, rank = c => c % 13 + 1, suit = c => Math.floor(c % 52 / 13);
  const pts = p => p === 14 ? 11 : Math.min(p, 10);

  // Returns { cards, pts } in table order, or null when it is not a formet.
  function norm(c) {
    const k = c.length, nat = c.filter(x => !joker(x)), jok = c.filter(joker);
    if (k < 3 || k > 13 || nat.length <= jok.length) return null;
    const ranks = new Set(nat.map(rank)), suits = new Set(nat.map(suit));
    if (ranks.size === 1 && suits.size === nat.length && k <= 4) {
      const r = rank(nat[0]);
      return { cards: [...nat].sort((a, b) => suit(a) - suit(b)).concat(jok), pts: k * (r === 1 ? 11 : Math.min(r, 10)) };
    }
    if (suits.size !== 1 || ranks.size !== nat.length) return null;
    for (const high of [true, false]) {
      const at = new Map(nat.map(x => [high && rank(x) === 1 ? 14 : rank(x), x])), pos = [...at.keys()];
      let lo = Math.min(...pos), hi = Math.max(...pos);
      const extra = k - (hi - lo + 1);
      if (extra < 0) continue;
      const up = Math.min(extra, 14 - hi);
      hi += up; lo -= extra - up;
      if (lo < 1) continue;
      const spare = [...jok], cards = [];
      let sum = 0;
      for (let p = lo; p <= hi; p++) { cards.push(at.has(p) ? at.get(p) : spare.shift()); sum += pts(p); }
      return { cards, pts: sum };
    }
    return null;
  }

  // Taking a joker off a formet on the table with cards c: the new formet, or null. In a run c is the very card
  // the joker stands for. In a set (A A joker) it stands for no suit, so every missing card must be given.
  function swap(m, c) {
    const nat = m.filter(x => !joker(x));
    if (!c.length || c.some(joker) || nat.length === m.length) return null;
    if (new Set(nat.map(rank)).size === 1) { const n = norm(nat.concat(c)); return n && n.cards.length === 4 ? n.cards : null; }
    if (c.length !== 1) return null;
    for (let i = 0; i < m.length; i++) if (joker(m[i])) {
      const a = m.slice(); a[i] = c[0];
      const n = norm(a);
      if (n && n.cards.every((x, k) => x === a[k])) return a;
    }
    return null;
  }

  // Every formet that can be made from these cards (one joker at most per formet of three).
  function all(cards) {
    const out = [], nat = cards.filter(c => !joker(c)), jok = cards.filter(joker), seen = new Set();
    const add = c => { const key = [...c].sort((a, b) => a - b).join(); if (!seen.has(key)) { seen.add(key); const n = norm(c); if (n) out.push({ cards: n.cards, pts: n.pts }); } };
    const withJokers = c => { for (let j = 0; j <= jok.length && j < c.length; j++) if (c.length + j >= 3) add(c.concat(jok.slice(0, j))); };
    const grow = (c, rest, fits) => { if (c.length >= 2) withJokers(c); rest.forEach((x, i) => { if (fits(c, x)) grow([...c, x], rest.slice(i + 1), fits); }); };
    for (let r = 1; r <= 13; r++) grow([], nat.filter(c => rank(c) === r), (c, x) => c.length < 4 && !c.some(y => suit(y) === suit(x)));
    for (let s = 0; s < 4; s++) {
      const list = nat.filter(c => suit(c) === s).sort((a, b) => rank(a) - rank(b));
      grow([], list, (c, x) => !c.length || (rank(x) > rank(c.at(-1)) && (rank(x) - rank(c.at(-1)) - 1 <= jok.length || rank(c[0]) === 1)));
    }
    return out;
  }

  // The split into formets worth the most. keep: cards that must stay in the hand.
  // exact: every card has to be used, as when the player chose them.
  function best(cards, keep = 0, exact = false) {
    const index = new Map(cards.map((c, i) => [c, i])), jokers = cards.filter(joker);
    const list = all(cards).map(m => ({ nat: m.cards.filter(c => !joker(c)), j: m.cards.filter(joker).length, size: m.cards.length, pts: m.pts }));
    const by = new Map();
    for (const m of list) { const k = Math.min(...m.nat.map(c => index.get(c))); if (!by.has(k)) by.set(k, []); m.mask = m.nat.reduce((a, c) => a | 1 << index.get(c), 0); by.get(k).push(m); }
    const nat = cards.map((c, i) => i).filter(i => !joker(cards[i])), memo = new Map(), room = cards.length - keep;
    const go = (at, used, j, size) => {
      while (at < nat.length && used & 1 << nat[at]) at++;
      if (at === nat.length) return exact && size !== cards.length ? null : { pts: 0, list: [] };
      const key = at + '|' + used + '|' + j + '|' + size;
      if (memo.has(key)) return memo.get(key);
      let top = exact ? null : go(at + 1, used, j, size);
      for (const m of by.get(nat[at]) || []) {
        if (m.mask & used || j + m.j > jokers.length || size + m.size > room) continue;
        const rest = go(at + 1, used | m.mask, j + m.j, size + m.size);
        if (rest && (!top || rest.pts + m.pts > top.pts)) top = { pts: rest.pts + m.pts, list: [m, ...rest.list] };
      }
      memo.set(key, top);
      return top;
    };
    const res = go(0, 0, 0, 0);
    if (!res || !res.list.length) return { melds: [], pts: 0 };
    const spare = [...jokers];
    return { melds: res.list.map(m => norm(m.nat.concat(spare.splice(0, m.j))).cards), pts: res.pts };
  }

  return { swap, norm: c => norm(c), best, joker, rank, suit };
})();
if (typeof module === 'object') module.exports = Rami;
