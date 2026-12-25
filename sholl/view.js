const Game = (() => {
  const { G, KINDS, POOL } = Rules, NAME = { w: 'Player 1', b: 'Player 2' }, COLOUR = { w: 'white', g: 'grey', b: 'black' };
  const pos = i => i >= POOL ? [270 + (i - POOL - 1) * 92, 520] : [G.cells[i].x * 66 + 270, G.cells[i].y * 66 + 222];
  const kind = i => KINDS[i - POOL];
  return {
    id: 'sholl', name: 'SHOLL', original: 'ZÈRTZ', players: NAME, r: 29,
    opt: { label: 'Length', yes: 'Full game', no: 'Short game' },
    ids: [...G.cells.map((_, i) => i), POOL, POOL + 1, POOL + 2], pos: i => pos(i), size: () => [540, 566],
    back: () => '<rect x="126" y="484" width="288" height="72" rx="36" fill="#052f3c" opacity=".45"/>',
    base(s, i) {
      if (i >= POOL) return '';
      return s.b[i] === null ? '' : '<circle cy="3" r="35" fill="#5fc3c0"/><circle cy="4" r="30" fill="#a87b3d"/><circle class="isle" r="30"/><circle class="pit" r="18"/>';
    },
    piece(s, i) {
      if (i < POOL) return s.b[i] ? ART.pearl(s.b[i], 20) : '';
      const n = Rules.supply(s)[kind(i)];
      return `<g opacity="${n ? 1 : .3}">${ART.pearl(kind(i), 21)}</g><text class="num" fill="${kind(i) === 'b' ? '#fff' : '#102a33'}">${n}</text>`;
    },
    ghost: () => '',
    eager: s => s.phase !== 'place' || Rules.hops(s.b).length > 0,
    label: (s, i) => i >= POOL ? `${Rules.supply(s)[kind(i)]} ${COLOUR[kind(i)]} pearls to place` : s.b[i] === null ? 'water' : s.b[i] === '' ? 'free ring' : `${COLOUR[s.b[i]]} pearl`,
    stuck(s, i) {
      if (s.phase !== 'place') return null;
      const must = Rules.hops(s.b).length;
      if (i >= POOL) return must ? 'You can’t place a pearl now: you have to jump with one of the marked pearls.' : `There are no ${COLOUR[kind(i)]} pearls left to place.`;
      return s.b[i] ? 'This pearl can’t jump: it needs a neighbour with a free ring right behind it.' : null;
    },
    about: (s, i, n) => i >= POOL ? `Put the ${COLOUR[kind(i)]} pearl on any free ring.` : `This pearl can jump ${n === 1 ? 'one way' : `${n} ways`}.`,
    hint: s => s.phase === 'cut' ? 'Now take away one of the marked rings.' : s.phase === 'hop' ? 'Keep jumping with the same pearl.' : Rules.hops(s.b).length ? 'You have to capture: jump with one of the marked pearls.' : 'Choose a pearl below the board, then a free ring.',
    preview(s, m) {
      if (s.phase === 'cut') return { lost: [...m, ...Rules.apply(s, m).claimed] };
      return m[0] >= POOL ? {} : { lost: [Rules.between(m)] };
    },
    effect(s, m) {
      if (s.phase === 'cut') { const n = Rules.apply(s, m).claimed.length; return n ? `Taking this ring wins you the ${n === 1 ? 'pearl' : `${n} pearls`} it cuts off.` : ''; }
      const n = Rules.apply(s, m);
      if (m[0] < POOL) return `This captures a ${COLOUR[s.b[Rules.between(m)]]} pearl${n.phase === 'hop' ? ', and you jump on from there' : ''}.`;
      return Rules.hops(n.b).length ? 'With a pearl here, your opponent will have to jump (unless the ring you take away prevents it).' : '';
    },
    anim(s, m, now) {
      if (s.phase === 'cut') return { gone: now.claimed.map(id => ({ id, svg: ART.pearl(s.b[id], 20) })) };
      if (m[0] >= POOL) return { fly: [{ from: m[0], to: m[1], svg: ART.pearl(kind(m[0]), 20) }] };
      const id = Rules.between(m);
      return { fly: [{ from: m[0], to: m[1], svg: ART.pearl(s.b[m[0]], 20) }], gone: [{ id, svg: ART.pearl(s.b[id], 20) }] };
    },
    card: (s, c) => `<span class="won">${[...KINDS].map(k => `<svg viewBox="-20 -20 42 42" role="img" aria-label="${COLOUR[k]} ${s.won[c][k]} of ${s.goal[k]}">${ART.pearl(k, 18)}<text class="num" fill="${k === 'b' ? '#fff' : '#102a33'}">${s.won[c][k]}</text></svg>`).join('')}</span>`,
    result(s) {
      if (!s.winner) return 'no more moves';
      const p = s.won[s.winner], g = s.goal, k = [...KINDS].find(x => p[x] >= g[x]);
      return k ? `${p[k]} ${COLOUR[k]} pearls` : Math.min(p.w, p.g, p.b) >= g.each ? `${g.each} pearls of each colour` : 'filled the last ring';
    },
  };
})();
