// Computer opponent for every game: iterative-deepening alpha-beta over single steps,
// scored from White's side because one player can have several steps in a row.
const Search = (() => {
  const WIN = 1e6, QUIET = Brain.quiet || (() => true);
  // Strength 1 to 10: how many steps to look ahead and the most time to use. The game says how random the
  // choice is at each level; those numbers come from matches between the levels.
  Brain.levels = [[1, 500], [1, 500], [1, 500], [2, 1000], [2, 1000], [2, 1000], [3, 1500], [3, 1500], [4, 2000], [30, 3500]]
    .map(([depth, ms], k) => ({ depth: Brain.depth ? Brain.depth[k] : depth, ms, noise: Brain.noise[k] }));
  let stop = 0;
  class Timeout extends Error { }
  // Taking a row can be written from either end; one of them is enough
  const list = s => { const m = (Brain.moves || Rules.moves)(s); return s.phase === 'row' ? m.filter((_, i) => i % 2 === 0) : m; };
  const value = s => s.over ? (s.winner === 'w' ? WIN - s.ply : s.winner === 'b' ? s.ply - WIN : 0) : Brain.evaluate(s);

  function go(s, depth, alpha, beta, extra) {
    if (Date.now() > stop) throw new Timeout();
    if (s.over || (depth <= 0 && (extra <= 0 || QUIET(s)))) return value(s);
    const up = s.turn === 'w';
    let kids = list(s).map(m => Rules.step(s, m));
    if (depth > 1) kids = kids.map(k => [value(k), k]).sort((a, b) => up ? b[0] - a[0] : a[0] - b[0]).map(k => k[1]);
    let best = up ? -Infinity : Infinity;
    for (const k of kids) {
      const v = go(k, depth - 1, alpha, beta, depth <= 0 ? extra - 1 : extra);
      if (up) { if (v > best) best = v; if (v > alpha) alpha = v; } else { if (v < best) best = v; if (v < beta) beta = v; }
      if (alpha >= beta) break;
    }
    return best;
  }
  function choose(s, level, ms, now = s.t) {
    const cfg = Brain.levels[level - 1];
    Brain.root = { s, now, wait: level > 3 }; // for games with time: the position on the board, and how late it is
    if (s.phase === 'set') { // placing pieces: the game's rule of thumb, followed less closely by a weaker player
      const worth = list(s).map(m => [Brain.place(s, m[0]) + Math.random() * (11 - level) * 3, m]);
      return worth.reduce((a, b) => b[0] > a[0] ? b : a)[1];
    }
    if (Brain.choose) return Brain.choose(s, cfg, ms);
    const sign = s.turn === 'w' ? 1 : -1;
    let moves = shuffled(list(s));
    if (moves.length < 2) return moves[0];
    let best = moves[0];
    stop = Date.now() + (ms || Math.min(cfg.ms, s.timed ? Math.max(50, Math.min(Brain.ms, s.t + s.limit - now - 500)) : Infinity));
    try {
      for (let d = 1; d <= cfg.depth; d++) {
        const done = [];
        let top = -Infinity;
        for (const m of moves) {
          // a move that is worse by more than the noise can't become the choice, so its exact score doesn't matter
          const need = top - cfg.noise, lo = sign > 0 ? need : -Infinity, hi = sign < 0 ? -need : Infinity;
          const v = sign * go(Rules.step(s, m), d - 1, lo, hi, 8) + Math.random() * cfg.noise;
          done.push([v, m]);
          if (v > top) { top = v; if (d > 1) best = m; }
        }
        done.sort((a, b) => b[0] - a[0]);
        moves = done.map(x => x[1]); best = moves[0];
        if (Math.abs(top) > WIN / 2) break;
      }
    } catch (e) { if (!(e instanceof Timeout)) throw e; }
    return best;
  }
  return { choose };
})();
