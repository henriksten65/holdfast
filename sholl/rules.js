// SHOLL. Cells: null = ring gone, '' = free ring, 'w' 'g' 'b' = pearl. The players are called w and b too.
// Moves: [100..102, ring] puts a white/grey/black pearl down, [ring] takes a ring away, [from, to] jumps.
const Rules = (() => {
  const G = Hex.grid(3), N = G.cells.length, KINDS = 'wgb', POOL = 100;
  const start = opt => ({
    b: Array(N).fill(''), pool: opt ? { w: 6, g: 8, b: 10 } : { w: 5, g: 7, b: 9 }, won: { w: { w: 0, g: 0, b: 0 }, b: { w: 0, g: 0, b: 0 } },
    goal: opt ? { w: 4, g: 5, b: 6, each: 3 } : { w: 3, g: 4, b: 5, each: 2 },
    turn: 'w', phase: 'place', at: null, claimed: [], passed: false, over: false, winner: null, ply: 0,
  });
  function hops(b, only) {
    const out = [];
    for (let i = 0; i < N; i++) {
      if (!b[i] || (only !== undefined && only !== i)) continue;
      for (let d = 0; d < 6; d++) {
        const j = G.near[i][d], k = j === undefined ? undefined : G.near[j][d];
        if (k !== undefined && b[j] && b[k] === '') out.push([i, k]);
      }
    }
    return out;
  }
  // A ring can be taken if it is free and two neighbouring sides are open
  function loose(b) {
    const out = [];
    for (let i = 0; i < N; i++) {
      if (b[i] !== '') continue;
      const gone = G.near[i].map(j => j === undefined || b[j] === null);
      if (gone.some((g, d) => g && gone[(d + 1) % 6])) out.push(i);
    }
    return out;
  }
  // Once the pool is empty, players use pearls they have captured
  const supply = (s, c = s.turn) => s.pool.w + s.pool.g + s.pool.b ? s.pool : s.won[c];
  function moves(s) {
    if (s.over) return [];
    if (s.phase === 'hop') return hops(s.b, s.at);
    if (s.phase === 'cut') return loose(s.b).map(i => [i]);
    const h = hops(s.b);
    if (h.length) return h;
    const from = supply(s), out = [];
    for (let k = 0; k < 3; k++) if (from[KINDS[k]]) for (let i = 0; i < N; i++) if (s.b[i] === '') out.push([POOL + k, i]);
    return out;
  }
  function won(n) {
    const p = n.won[n.turn], g = n.goal;
    if (p.w >= g.w || p.g >= g.g || p.b >= g.b || Math.min(p.w, p.g, p.b) >= g.each) { n.over = true; n.winner = n.turn; }
    return n.over;
  }
  function finish(n) {
    n.phase = 'place'; n.at = null;
    const me = n.turn;
    n.turn = other(me);
    if (!moves(n).length) { n.turn = me; if (moves(n).length) n.passed = true; else n.over = true; }
    return n;
  }
  // Islands without a free ring go to the player who completed them
  function claim(n) {
    const seen = new Set();
    for (let i = 0; i < N; i++) {
      if (n.b[i] === null || seen.has(i)) continue;
      const isle = [i]; seen.add(i);
      for (const a of isle) for (const j of G.near[a]) if (j !== undefined && n.b[j] !== null && !seen.has(j)) { seen.add(j); isle.push(j); }
      if (isle.every(a => n.b[a])) n.claimed.push(...isle);
    }
    for (const i of n.claimed) { n.won[n.turn][n.b[i]]++; n.b[i] = null; }
    if (won(n)) return n;
    if (!n.b.includes('')) { n.over = true; n.winner = n.turn; return n; } // filled the very last ring
    return finish(n);
  }
  function step(s, m) {
    const n = { ...s, b: s.b.slice(), pool: { ...s.pool }, won: { w: { ...s.won.w }, b: { ...s.won.b } }, claimed: [], passed: false, ply: s.ply + 1 };
    if (s.phase === 'cut') { n.b[m[0]] = null; return claim(n); }
    if (m[0] >= POOL) {
      const c = KINDS[m[0] - POOL];
      supply(n)[c]--; n.b[m[1]] = c;
      if (!loose(n.b).length) return claim(n);
      n.phase = 'cut';
      return n;
    }
    const j = between(m);
    n.won[n.turn][n.b[j]]++; n.b[j] = ''; n.b[m[1]] = n.b[m[0]]; n.b[m[0]] = '';
    if (won(n)) return n;
    if (hops(n.b, m[1]).length) { n.phase = 'hop'; n.at = m[1]; return n; }
    return finish(n);
  }
  const between = ([a, b]) => G.near[a].find((j, d) => j !== undefined && G.near[j][d] === b);
  return checked({ G, KINDS, POOL, start, hops, loose, supply, between, moves, step });
})();
