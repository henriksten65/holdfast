// WHYRL. s.r holds the rings, s.m the two-sided markers.
// Moves: [space] places or removes a ring, [from, to] moves one, [end, end] takes a row of five.
const Rules = (() => {
  const G = Hex.grid(5, (q, r, dist) => dist < 5 || (q && r && q + r)), N = G.cells.length;
  const start = opt => ({
    r: Array(N).fill(''), m: Array(N).fill(''), pool: 51, out: { w: 0, b: 0 }, goal: opt ? 3 : 1,
    turn: 'w', mover: 'w', phase: 'set', passed: false, over: false, winner: null, ply: 0,
  });
  function reach(s, i) {
    const out = [];
    for (const ray of G.rays[i]) {
      let jumped = false;
      for (const j of ray) {
        if (s.r[j]) break;
        if (s.m[j]) { jumped = true; continue; }
        out.push(j);
        if (jumped) break;
      }
    }
    return out;
  }
  function rows(m, c) {
    const out = [];
    for (const l of G.lines) {
      let run = 0;
      l.forEach((i, k) => { run = m[i] === c ? run + 1 : 0; if (run >= 5) out.push(l.slice(k - 4, k + 1)); });
    }
    return out;
  }
  const rings = (s, c) => s.r.flatMap((x, i) => x === c ? [i] : []);
  function moves(s) {
    if (s.over) return [];
    if (s.phase === 'set') return s.r.flatMap((x, i) => x ? [] : [[i]]);
    if (s.phase === 'ring') return rings(s, s.turn).map(i => [i]);
    if (s.phase === 'row') return rows(s.m, s.turn).flatMap(r => [[r[0], r[4]], [r[4], r[0]]]);
    return rings(s, s.turn).flatMap(i => reach(s, i).map(j => [i, j]));
  }
  function path([a, b]) {
    for (const ray of G.rays[a]) { const k = ray.indexOf(b); if (k >= 0) return ray.slice(0, k); }
    return [];
  }
  function end(n) {
    n.over = true; n.winner = n.out.w === n.out.b ? null : n.out.w > n.out.b ? 'w' : 'b';
    return n;
  }
  function settle(n) {
    for (const c of [n.mover, other(n.mover)]) if (rows(n.m, c).length) { n.turn = c; n.phase = 'row'; return n; }
    n.phase = 'move';
    if (!n.pool) return end(n);
    const can = c => rings(n, c).some(i => reach(n, i).length);
    n.turn = other(n.mover);
    if (!can(n.turn)) { if (!can(n.mover)) return end(n); n.turn = n.mover; n.passed = true; }
    n.mover = n.turn;
    return n;
  }
  function step(s, m) {
    const n = { ...s, r: s.r.slice(), m: s.m.slice(), out: { ...s.out }, passed: false, ply: s.ply + 1 };
    if (s.phase === 'set') {
      n.r[m[0]] = s.turn; n.turn = n.mover = other(s.turn);
      if (n.ply === 10) n.phase = 'move';
      return n;
    }
    if (s.phase === 'move') {
      n.r[m[0]] = ''; n.m[m[0]] = s.turn; n.r[m[1]] = s.turn; n.pool--;
      for (const i of path(m)) if (n.m[i]) n.m[i] = other(n.m[i]);
      return settle(n);
    }
    if (s.phase === 'row') {
      for (const i of [m[0], ...path(m), m[1]]) n.m[i] = '';
      n.pool += 5; n.phase = 'ring';
      return n;
    }
    n.r[m[0]] = '';
    if (++n.out[s.turn] === n.goal) { n.over = true; n.winner = s.turn; return n; }
    return settle(n);
  }
  return checked({ G, start, reach, rows, path, moves, step });
})();
