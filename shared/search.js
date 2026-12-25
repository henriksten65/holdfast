// Computer opponent for every game: iterative-deepening alpha-beta over single steps,
// scored from White's side because one player can have several steps in a row.
const Search = (() => {
  const WIN = 1e6, QUIET = Brain.quiet || (() => true);
  let stop = 0;
  class Timeout extends Error { }
  // Taking a row can be written from either end; one of them is enough
  const list = s => { const m = Rules.moves(s); return s.phase === 'row' ? m.filter((_, i) => i % 2 === 0) : m; };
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
  function choose(s, level, ms) {
    if (Brain.choose) return Brain.choose(s, level, ms);
    const cfg = Brain.levels[level], sign = s.turn === 'w' ? 1 : -1;
    let moves = list(s);
    for (let i = moves.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [moves[i], moves[j]] = [moves[j], moves[i]]; }
    if (moves.length < 2) return moves[0];
    let best = moves[0];
    stop = Date.now() + (ms || cfg.ms);
    try {
      for (let d = 1; d <= cfg.depth; d++) {
        const done = [];
        let top = -Infinity;
        for (const m of moves) {
          // noise needs exact scores, so easy and medium search every move with an open window
          const lo = sign > 0 && !cfg.noise ? top : -Infinity, hi = sign < 0 && !cfg.noise ? -top : Infinity;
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
