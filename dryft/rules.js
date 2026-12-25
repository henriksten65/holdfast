// Rules engine. Stacks are strings, bottom to top: 'r' anchor, 'w' white, 'b' black.
// A move is [cell] while placing and [from, to] while stacking.
const Rules = (() => {
  const LEN = [9, 10, 11, 10, 9], OFF = [2, 1, 0, 1, 2];
  const DIRS = [[2, 0], [1, 1], [-1, 1], [-2, 0], [-1, -1], [1, -1]];
  const CELLS = [], at = new Map();
  LEN.forEach((n, y) => {
    for (let c = 0; c < n; c++) {
      const x = 2 * c + OFF[y];
      at.set(x + ',' + y, CELLS.length);
      CELLS.push({ x, y, name: 'ABCDEFGHIJK'[(x + 2 - y) / 2] + (5 - y) });
    }
  });
  // RAYS[i][d] = the cells met walking from i in direction d
  const RAYS = CELLS.map(({ x, y }) => DIRS.map(([dx, dy]) => {
    const out = [];
    for (let k = 1; at.has((x + dx * k) + ',' + (y + dy * k)); k++) out.push(at.get((x + dx * k) + ',' + (y + dy * k)));
    return out;
  }));
  const NEAR = RAYS.map(r => r.filter(a => a.length).map(a => a[0]));
  const other = c => c === 'w' ? 'b' : 'w';
  const top = s => s[s.length - 1];

  const start = () => ({ stacks: Array(49).fill(''), turn: 'w', ply: 0, phase: 'set', over: false, winner: null, lost: [], passed: false });
  const opening = opt => opt ? randomSetup() : [];
  const placing = s => s.ply < 49;
  const toPlace = s => s.ply < 3 ? 'r' : s.turn;
  const hemmed = (st, i) => NEAR[i].length === 6 && NEAR[i].every(j => st[j]);

  function targets(st, i) {
    if (!st[i] || st[i] === 'r' || hemmed(st, i)) return [];
    const n = st[i].length;
    return RAYS[i].map(r => r[n - 1]).filter(j => j !== undefined && st[j]);
  }
  const canMove = (st, c) => st.some((s, i) => s && top(s) === c && targets(st, i).length);

  function legal(s, m) {
    if (s.over || !Array.isArray(m)) return false;
    if (placing(s)) return m.length === 1 && s.stacks[m[0]] === '';
    return m.length === 2 && !!s.stacks[m[0]] && top(s.stacks[m[0]]) === s.turn && targets(s.stacks, m[0]).includes(m[1]);
  }
  function apply(s, m) {
    if (!legal(s, m)) throw new Error('Illegal move ' + JSON.stringify(m));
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
  function randomSetup() {
    const a = CELLS.map((_, i) => i);
    for (let i = 48; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.map(i => [i]);
  }
  return { CELLS, RAYS, NEAR, other, top, start, placing, toPlace, hemmed, targets, legal, moves, apply, step: apply, score, opening };
})();
