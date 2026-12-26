const Game = (() => {
  const { G, DOTS, LINES, ROWS, TAKE, KEEP } = Rules, NAME = SIDES, DOT = new Set(DOTS);
  const pos = i => i >= 900 ? [i === TAKE ? 215 : 415, 556] : [G.cells[i].x * 64 + 315, G.cells[i].y * 64 + 262];
  const art = p => ART.stack(p === p.toLowerCase() ? p : p.toLowerCase().repeat(2), p !== p.toLowerCase());
  const line = m => LINES[m[0]].find(l => l[0] === m[1]);
  const shoved = (s, m) => { const l = line(m); return l.slice(0, l.findIndex(i => !s.b[i])); };
  const row = (s, m) => Rules.rows(s.b, s.turn).find(r => r.includes(m[0]) && r.includes(m[1])) || [];
  const button = (text, w) => `<rect x="${-w / 2}" y="-23" width="${w}" height="46" rx="23" fill="#f2dcae"/><text class="num" fill="#102a33" style="font-size:18px">${text}</text>`;
  const corner = [[4, 0], [0, 4], [-4, 4], [-4, 0], [0, -4], [4, -4]].map(([q, r]) => [(q + r / 2) * 64 * .86 + 315, r * Math.sqrt(3) / 2 * 64 * .86 + 262]);
  return {
    id: 'surj', name: 'SURJ', original: 'GIPF', players: NAME, r: 28,
    opt: { label: 'Version', yes: 'Standard, with crested pieces', no: 'Simple' },
    ids: [...G.cells.map((_, i) => i), TAKE, KEEP], pos: i => pos(i), size: () => [630, 584],
    back: () => ART.slab(corner, 44) + G.lines.filter(l => !DOT.has(l[1])).map(l => ART.line(pos(l[0]), pos(l[l.length - 1]), '#7fcfc9', 6)).join(''),
    shown: (s, i) => i < 900 || (s.phase === 'keep' && !s.over),
    base: (s, i) => i >= 900 ? button(i === TAKE ? 'Take it off' : 'Leave it', 160) : DOT.has(i) ? '<circle class="dot" r="11"/><circle r="4" fill="#fff6e0"/>' : '<circle class="pit" r="15"/>',
    piece: (s, i) => i < 900 && s.b[i] ? art(s.b[i]) : '',
    eager: s => s.phase === 'row' || s.phase === 'keep',
    label: (s, i) => i >= 900 ? (i === TAKE ? 'Take it off' : 'Leave it') : DOT.has(i) ? 'Entry point' : !s.b[i] ? 'empty' : NAME[s.b[i].toLowerCase()] + (s.b[i] === s.b[i].toLowerCase() ? '' : ', crested'),
    stuck: (s, i) => s.phase === 'push' && DOT.has(i) ? 'You can’t push in from here: every line is full.' : null,
    about: (s, i, n) => s.phase === 'row' ? 'Choose the other end of the row to take it.' : `From here you can push in ${n === 1 ? 'one direction' : `${n} directions`}.`,
    note: (s, i) => s.phase === 'push' && i < 900 && s.b[i] ? 'Pieces on the board only move when they are pushed. Start from a point on the edge.' : '',
    hint: s => s.phase === 'row' ? 'Choose the row to take: click one end, then the other.' : s.phase === 'keep' ? 'The row has a crested piece (circled). Take it off, or leave it on the board?' : 'Start from a point on the edge, then choose a direction to push.',
    preview: (s, m) => ({ turned: s.phase === 'push' ? shoved(s, m) : s.phase === 'row' ? row(s, m) : [s.ask[0]] }),
    effect(s, m) {
      if (s.phase === 'row') {
        const r = row(s, m), crest = r.filter(i => s.b[i] !== s.b[i].toLowerCase()).length;
        return `This takes ${count(r.length - crest, 'piece')} off the board.` + (crest ? ` You then decide about ${crest === 1 ? 'the crested one' : `the ${crest} crested ones`}.` : '');
      }
      if (s.phase !== 'push') return '';
      const n = Rules.apply(s, m), k = shoved(s, m).length, what = k ? `This pushes ${count(k, 'piece')} along` : 'This puts a piece on an empty space';
      return what + (n.phase === 'row' ? ` and makes a row for ${n.turn === s.turn ? 'you' : 'your opponent'}.` : '.');
    },
    anim(s, m, now) {
      if (s.phase === 'push') {
        const l = line(m), k = shoved(s, m).length;
        return { fly: [{ from: m[0], to: l[0], svg: art(s.turn), slide: true }, ...l.slice(0, k).map((i, j) => ({ from: i, to: l[j + 1], svg: art(s.b[i]), slide: true }))] };
      }
      return { gone: s.b.flatMap((p, id) => p && !now.b[id] ? [{ id, svg: art(p) }] : []) };
    },
    card: (s, c) => `${s.res[c]}<small>in reserve</small>`,
    result: s => { const l = other(s.winner); return s.opt && !s.b.includes(l.toUpperCase()) ? `${NAME[l]} has no crested pieces left` : `${NAME[l]} has no pieces left to play`; },
  };
})();
