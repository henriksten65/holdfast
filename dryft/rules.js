// Rules engine. Stacks are strings, bottom to top: 'r' anchor, 'w' white, 'b' black.
// A move is [cell] while placing and [from, to] while stacking.
const Rules = (() => {
  const G = Hex.grid(5, (q, r) => Math.abs(r) <= 2), RAYS = G.rays;
  // x counts half spaces from the left end of the middle row, y counts rows from the top
  const CELLS = G.cells.map(({ q, r }) => ({ x: 2 * q + r + 10, y: r + 2, name: 'ABCDEFGHIJK'[q + 5] + (3 - r) }));
  const NEAR = G.near.map(n => n.filter(j => j !== undefined));
  const top = s => s[s.length - 1];

  const start = () => ({ stacks: Array(49).fill(''), turn: 'w', ply: 0, phase: 'set', over: false, winner: null, lost: [], passed: false });
  const opening = opt => opt ? shuffled(CELLS.map((_, i) => [i])) : [];
  const placing = s => s.ply < 49;
  const toPlace = s => s.ply < 3 ? 'r' : s.turn;
  const hemmed = (st, i) => NEAR[i].length === 6 && NEAR[i].every(j => st[j]);

  function targets(st, i) {
    if (!st[i] || st[i] === 'r' || hemmed(st, i)) return [];
    const n = st[i].length;
    return RAYS[i].map(r => r[n - 1]).filter(j => j !== undefined && st[j]);
  }
  const canMove = (st, c) => st.some((s, i) => s && top(s) === c && targets(st, i).length);

  function step(s, m) {
    const st = s.stacks.slice(), n = { stacks: st, turn: other(s.turn), ply: s.ply + 1, phase: s.ply < 48 ? 'set' : 'move', over: false, winner: null, lost: [], passed: false };
    if (placing(s)) {
      st[m[0]] = toPlace(s);
      if (n.ply === 49) n.turn = 'w'; // white opens the stacking phase as well
      return n;
    }
    st[m[1]] += st[m[0]]; st[m[0]] = '';
    const seen = new Set(), todo = [];
    st.forEach((x, i) => { if (x.includes('r')) { seen.add(i); todo.push(i); } });
    while (todo.length) for (const j of NEAR[todo.pop()]) if (st[j] && !seen.has(j)) { seen.add(j); todo.push(j); }
    st.forEach((x, i) => { if (x && !seen.has(i)) { n.lost.push(i); st[i] = ''; } });
    if (!canMove(st, n.turn)) {
      if (canMove(st, s.turn)) { n.turn = s.turn; n.passed = true; } else {
        const p = score(n);
        n.over = true; n.winner = p.w === p.b ? null : p.w > p.b ? 'w' : 'b';
      }
    }
    return n;
  }
  function moves(s) {
    if (s.over) return [];
    if (placing(s)) return s.stacks.flatMap((x, i) => x ? [] : [[i]]);
    return s.stacks.flatMap((x, i) => x && top(x) === s.turn ? targets(s.stacks, i).map(j => [i, j]) : []);
  }
  function score(s) {
    const r = { w: 0, b: 0 };
    for (const x of s.stacks) if (x && top(x) !== 'r') r[top(x)] += x.length;
    return r;
  }
  return checked({ CELLS, RAYS, NEAR, top, start, opening, placing, toPlace, hemmed, targets, moves, step, score });
})();
