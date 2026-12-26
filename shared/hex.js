// Hexagonal grids in axial coordinates [q, r]
const Hex = {
  DIRS: [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]],
  grid(radius, keep = () => true) {
    const cells = [], at = new Map();
    for (let r = -radius; r <= radius; r++) for (let q = -radius; q <= radius; q++) {
      const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (dist > radius || !keep(q, r, dist)) continue;
      at.set(q + ',' + r, cells.length);
      cells.push({ q, r, dist, x: q + r / 2, y: r * Math.sqrt(3) / 2 });
    }
    // near[i][d] is the neighbour of i in direction d, or undefined
    const near = cells.map(c => Hex.DIRS.map(([a, b]) => at.get((c.q + a) + ',' + (c.r + b))));
    const ray = (i, d) => { const out = []; while ((i = near[i][d]) !== undefined) out.push(i); return out; };
    const rays = cells.map((_, i) => Hex.DIRS.map((_, d) => ray(i, d)));
    const lines = [];
    for (let d = 0; d < 3; d++) cells.forEach((_, i) => { if (near[i][d + 3] === undefined) lines.push([i, ...rays[i][d]]); });
    return { cells, near, rays, lines };
  },
};
const other = c => c === 'w' ? 'b' : 'w';
const SIDES = { w: 'White', b: 'Black' };
const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// In a game with time, a log entry ends with the time of the move
const bare = (s, m) => s.timed ? m.slice(0, -1) : m;
const sameMove = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
// Adds the referee to a game's own moves() and step()
function checked(rules) {
  rules.legal = rules.legal || ((s, m) => !s.over && Array.isArray(m) && rules.moves(s).some(x => sameMove(x, m)));
  rules.apply = (s, m) => { if (!rules.legal(s, m)) throw new Error('Illegal move ' + JSON.stringify(m)); return rules.step(s, m); };
  rules.opening = rules.opening || (() => []);
  return rules;
}
