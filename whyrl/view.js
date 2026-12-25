const Game = (() => {
  const { G } = Rules, NAME = { w: 'White', b: 'Black' }, STEP = 56;
  const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
  const pos = i => [G.cells[i].x * STEP + 305, G.cells[i].y * STEP + 294];
  const five = m => [m[0], ...Rules.path(m), m[1]];
  const strokes = (colour, w) => G.lines.map(l => { const [a, b] = pos(l[0]), [c, d] = pos(l[l.length - 1]); return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${colour}" stroke-width="${w}" stroke-linecap="round"/>`; }).join('');
  return {
    id: 'whyrl', name: 'WHYRL', original: 'YINSH', players: NAME, r: 24,
    opt: { label: 'Length', yes: 'Full game (three rows)', no: 'Short game (one row)' },
    ids: G.cells.map((_, i) => i), pos: i => pos(i), size: () => [610, 596],
    back: () => `<g transform="translate(0 6)">${strokes('#a87b3d', 80)}</g>${strokes('#f2dcae', 80)}${strokes('#a9e4d8', 58)}${strokes('#3fb0b3', 48)}${strokes('#a9e4d8', 2.5)}`,
    base: () => '<circle class="drop" r="4"/>',
    piece: (s, i) => s.r[i] ? ART.ring(s.r[i]) : s.m[i] ? ART.marker(s.m[i], 14) : '',
    ghost: s => s.phase === 'set' ? ART.ring(s.turn) : '',
    eager: s => s.phase === 'row' || s.phase === 'ring',
    label: (s, i) => s.r[i] ? `${NAME[s.r[i]]} ring` : s.m[i] ? `${NAME[s.m[i]]} marker` : 'empty',
    stuck: (s, i, me) => s.phase === 'move' && s.r[i] === me ? 'This ring can’t move: it is boxed in on every side.' : null,
    about: (s, i, n) => s.phase === 'row' ? 'Choose the other end of the row to take it.' : `This ring can go to ${count(n, 'space')}.`,
    note: (s, i) => s.phase === 'move' && s.m[i] ? 'Markers never move, but they are turned over when a ring passes over them.' : '',
    hint: s => ({ set: 'Put one of your rings on any space.', row: 'Choose the row of five to take: click one end, then the other.', ring: 'Now take one of your own rings off the board.' })[s.phase] || 'Point at or tap one of your rings to see where it can go.',
    preview: (s, m) => s.phase === 'move' ? { turned: Rules.path(m).filter(i => s.m[i]) } : s.phase === 'row' ? { turned: five(m) } : s.phase === 'ring' ? { lost: m } : {},
    effect(s, m) {
      if (s.phase !== 'move') return '';
      const n = Rules.apply(s, m), k = Rules.path(m).filter(i => s.m[i]).length;
      return (k ? `This turns over ${count(k, 'marker')}` : 'This turns nothing over') + (n.phase === 'row' ? ` and makes a row for ${n.turn === s.turn ? 'you' : 'your opponent'}.` : '.');
    },
    anim(s, m, now) {
      if (s.phase === 'move') return { fly: [{ from: m[0], to: m[1], svg: ART.ring(s.turn), leave: ART.marker(s.turn, 14) }] };
      if (s.phase === 'row') return { gone: five(m).map(id => ({ id, svg: ART.marker(s.m[id], 14) })) };
      return s.phase === 'ring' ? { gone: [{ id: m[0], svg: ART.ring(s.turn) }] } : {};
    },
    card: (s, c) => `<span class="won">${Array.from({ length: s.goal }, (_, k) => `<svg viewBox="-22 -22 44 44" aria-hidden="true"${k < s.out[c] ? '' : ' opacity=".28"'}>${ART.ring(c)}</svg>`).join('')}<span class="sr">${s.out[c]} of ${s.goal}</span></span>`,
    result: s => s.out.w === s.out.b ? `${s.out.w} each` : `${Math.max(s.out.w, s.out.b)} to ${Math.min(s.out.w, s.out.b)} in rings`,
  };
})();
