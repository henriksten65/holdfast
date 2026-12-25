"""The same rules as rules.js, so the server can referee online games."""
from shared.hexgrid import OTHER, BaseGame, Grid

G = Grid(4)
INNER = [d < 4 for d in G.dist]
LINES = {i: [r[:-1] for r in G.rays[i] if r and INNER[r[0]]] for i in range(len(G.cells)) if not INNER[i]}
ROWS = [line[1:-1] for line in G.lines if INNER[line[1]]]
CORNERS = [G.cells.index(p) for p in [(3, 0), (0, 3), (-3, 3), (-3, 0), (0, -3), (3, -3)]]
TAKE, KEEP = 900, 901


def opening(opt):
    return []


class Game(BaseGame):
    def __init__(self, opt=True):
        self.b, self.res, self.won = [""] * len(G.cells), {"w": 12, "b": 12}, {"w": 0, "b": 0}
        for k, i in enumerate(CORNERS):
            self.b[i] = ("WB" if opt else "wb")[k % 2]
        self.mover, self.phase, self.ask, self.opt, self.winner = "w", "push", [], opt, None

    def rows(self, c):
        out = []
        for line in ROWS:
            seg, run, hit = [], 0, False
            for i in line + [None]:
                if i is None or not self.b[i]:
                    if hit:
                        out.append(seg)
                    seg, run, hit = [], 0, False
                    continue
                seg.append(i)
                run = run + 1 if self.b[i].lower() == c else 0
                hit = hit or run == 4
        return out

    def moves(self):
        if self.phase == "keep":
            return [[TAKE], [KEEP]]
        if self.phase == "row":
            return [m for r in self.rows(self.turn) for m in ([r[0], r[-1]], [r[-1], r[0]])]
        return [[d, l[0]] for d in LINES for l in LINES[d] if not all(self.b[i] for i in l)]

    def take(self, i):
        c, value = self.b[i].lower(), 1 if self.b[i].islower() else 2
        if c == self.turn:
            self.res[c] += value
        else:
            self.won[self.turn] += value
        self.b[i] = ""

    def step(self, m):
        b = self.b
        if self.phase == "push":
            line = next(l for l in LINES[m[0]] if l[0] == m[1])
            k = next(k for k, i in enumerate(line) if not b[i])
            for j in range(k, 0, -1):
                b[line[j]] = b[line[j - 1]]
            b[line[0]] = self.turn
            self.res[self.turn] -= 1
        elif self.phase == "row":
            row = next(r for r in self.rows(self.turn) if m[0] in r and m[1] in r)
            self.ask = [i for i in row if b[i].isupper()]
            for i in row:
                if i not in self.ask:
                    self.take(i)
            if self.ask:
                self.phase = "keep"
                return
        else:
            i = self.ask.pop(0)
            if m[0] == TAKE:
                self.take(i)
            if self.ask:
                return
        self.settle()

    def settle(self):
        self.phase, foe = "push", OTHER[self.mover]
        if self.opt:
            if foe.upper() not in self.b:
                self.over, self.winner = True, self.mover
                return
            if self.mover.upper() not in self.b:
                self.over, self.winner = True, foe
                return
        for c in (self.mover, foe):
            if self.rows(c):
                self.turn, self.phase = c, "row"
                return
        self.turn = foe
        if not self.res[foe]:
            self.over, self.winner = True, self.mover
        self.mover = foe
