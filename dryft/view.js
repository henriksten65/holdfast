const Game = (() => {
  const { CELLS } = Rules, top = Rules.top, NAME = { w: 'White', b: 'Black' };
  const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
  const pos = (i, tall) => tall ? [CELLS[i].y * 58 + 60, CELLS[i].x * 33.5 + 52] : [CELLS[i].x * 33.5 + 60, CELLS[i].y * 58 + 60];
  return {
    id: 'dryft', name: 'DRYFT', original: 'DVONN', players: NAME, r: 28,
    opt: { label: 'Opening', yes: 'Random board', no: 'Place pieces yourselves' },
    ids: CELLS.map((_, i) => i), pos, size: tall => tall ? [352, 774] : [790, 352],
    back: tall => ART.slab([0, 8, 29, 48, 40, 19].map(i => pos(i, tall)), 78),
    base: () => '<circle class="pit" r="21"/>',
    piece: (s, i) => s.stacks[i] ? ART.stack(s.stacks[i]) : '',
    ghost: s => s.phase === 'set' ? ART.stack(Rules.toPlace(s)) : '',
    eager: () => false,
    label(s, i) {
      const x = s.stacks[i];
      return CELLS[i].name + ': ' + (!x ? 'empty' : x === 'r' ? 'red anchor' : `${NAME[top(x)]}, height ${x.length}${x.includes('r') ? ', carries an anchor' : ''}`);
    },
    stuck(s, i, me) {
      const x = s.stacks[i];
      if (s.phase !== 'move' || !x || top(x) !== me) return null;
      return Rules.hemmed(s.stacks, i) ? 'This one can’t move: it has neighbours on all six sides.' : `This one can’t move: there is nothing to land on exactly ${count(x.length, 'space')} away.`;
    },
    about: (s, i, n) => `This ${s.stacks[i].length > 1 ? 'stack' : 'piece'} moves ${count(s.stacks[i].length, 'space')} and has ${count(n, 'possible landing')}.`,
    note: (s, i) => s.phase === 'move' && s.stacks[i] === 'r' ? 'A lone red anchor never moves by itself.' : '',
    hint: s => s.phase === 'move' ? 'Point at or tap one of your pieces to see where it can go.' : s.ply < 3 ? 'Put a red anchor on any empty space.' : `Put a ${NAME[s.turn].toLowerCase()} piece on any empty space.`,
    preview: (s, m) => ({ lost: Rules.apply(s, m).lost }),
    effect(s, m) {
      const n = Rules.apply(s, m), size = x => x.reduce((t, y) => t + y.length, 0), gone = size(s.stacks) - size(n.stacks);
      return m.length > 1 && gone ? `Landing on ${CELLS[m[1]].name} makes ${count(gone, 'piece')} drift away.` : '';
    },
    anim(s, m, now) {
      if (m.length < 2) return {};
      const st = s.stacks.slice(); st[m[1]] += st[m[0]];
      return { fly: [{ from: m[0], to: m[1], svg: ART.stack(s.stacks[m[0]]) }], gone: now.lost.map(id => ({ id, svg: ART.stack(st[id]) })) };
    },
    card: (s, c) => String(Rules.score(s)[c]),
    result(s) { const p = Rules.score(s); return p.w === p.b ? `${p.w} each` : `${Math.max(p.w, p.b)} to ${Math.min(p.w, p.b)}`; },
  };
})();
