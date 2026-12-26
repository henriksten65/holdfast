const Brain = (() => {
  const { G, CAP, TICK } = Rules, pace = s => s.limit / 3; // the search assumes that every turn takes this long
  return {
    noise: [400, 100, 30, 12, 10, 8, 5, 0, 0, 0],
    depth: [1, 1, 1, 2, 3, 4, 5, 6, 7, 30], // few moves to choose from, so it can look further ahead than the other games
    ms: 1500, // the most time in a game with time, where thinking costs sand
    // Log entries for the search. From level 4 the computer may also wait before it moves, since the sand decides what a turned glass gets
    moves(s) {
      if (!s.timed) return Rules.moves(s);
      const { s: root, now, wait } = Brain.root;
      const at = !s.ply ? [0] : s !== root ? [s.t + pace(s)] : [Math.max(now, Math.min(now + 1500, s.t + s.limit - 1500)), now + s.limit * .4, now + Math.round(s.limit * .73)].filter((t, k) => !k || wait && t < s.t + s.limit - 1500);
      const list = at.flatMap(t => Rules.moves(s, t).map(m => [...m, t]));
      return list.length ? list : [[TICK, at[0]]];
    },
    // White's advantage: rings gone, ways to go, and sand for the glasses that can still move
    evaluate(s) {
      let v = (s.left.b - s.left.w) * 10;
      for (let i = 0; i < s.h.length; i++) {
        if (!s.h[i] || Rules.dead(s, i)) continue;
        let ways = 0, room = 0;
        for (const j of G.near[i]) if (j !== undefined && s.n[j] < CAP[j]) { room += CAP[j] - s.n[j]; ways += s.h[j] ? .5 : 1; }
        let worth = ways ? 12 + Math.min(ways, 4) * 5 + room * 1.5 : 0;
        if (ways && s.d[i]) { const rest = s.d[i] - s.t; worth *= Math.min(1, .3 + Math.min(rest, s.sand * .85) / s.sand * 3); if (rest > s.sand * .8) worth *= .85; }
        v += s.h[i] === 'w' ? worth : -worth;
      }
      return v;
    },
  };
})();
