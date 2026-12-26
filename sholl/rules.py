"""The same rules as rules.js, so the server can referee online games."""
from shared.hexgrid import OTHER, BaseGame, Grid

G = Grid(3)
N, KINDS, POOL = len(G.cells), "wgb", 100


def opening(opt):
    return []


class Game(BaseGame):
    def __init__(self, opt=True):
        self.b, self.pool = [""] * N, {"w": 6, "g": 8, "b": 10} if opt else {"w": 5, "g": 7, "b": 9}
        self.won = {c: {"w": 0, "g": 0, "b": 0} for c in "wb"}
        self.goal = (4, 5, 6, 3) if opt else (3, 4, 5, 2)
        self.phase, self.at, self.winner = "place", None, None

    def hops(self, only=None):
        out, b = [], self.b
        for i in range(N):
            if b[i] and only in (None, i):
                for d in range(6):
                    j = G.near[i][d]
                    k = None if j is None else G.near[j][d]
                    if k is not None and b[j] and b[k] == "":
                        out.append([i, k])
        return out

    def loose(self):
        out = []
        for i in range(N):
            if self.b[i] == "":
                gone = [j is None or self.b[j] is None for j in G.near[i]]
                if any(gone[d] and gone[(d + 1) % 6] for d in range(6)):
                    out.append(i)
        return out

    def supply(self):
        return self.pool if any(self.pool.values()) else self.won[self.turn]

    def moves(self):
        if self.phase == "hop":
            return self.hops(self.at)
        if self.phase == "cut":
            return [[i] for i in self.loose()]
        have = self.supply()
        return self.hops() or [[POOL + k, i] for k in range(3) if have[KINDS[k]] for i in range(N) if self.b[i] == ""]

    def step(self, m):
        b = self.b
        if self.phase == "cut":
            b[m[0]] = None
            return self.claim()
        if m[0] >= POOL:
            c = KINDS[m[0] - POOL]
            self.supply()[c] -= 1
            b[m[1]] = c
            if not self.loose():
                return self.claim()
            self.phase = "cut"
            return
        j = next(j for d, j in enumerate(G.near[m[0]]) if j is not None and G.near[j][d] == m[1])
        self.won[self.turn][b[j]] += 1
        b[j], b[m[1]], b[m[0]] = "", b[m[0]], ""
        if self.has_won():
            return
        if self.hops(m[1]):
            self.phase, self.at = "hop", m[1]
        else:
            self.finish()

    def has_won(self):
        p, g = [self.won[self.turn][k] for k in KINDS], self.goal
        if any(p[k] >= g[k] for k in range(3)) or min(p) >= g[3]:
            self.over, self.winner = True, self.turn
        return self.over

    def finish(self):
        self.phase, self.at, me = "place", None, self.turn
        self.turn = OTHER[me]
        if not self.moves():
            self.turn = me
            self.over = not self.moves()

    def claim(self):
        seen, claimed = set(), []
        for i in range(N):
            if self.b[i] is None or i in seen:
                continue
            isle = [i]
            seen.add(i)
            for a in isle:
                for j in G.near[a]:
                    if j is not None and self.b[j] is not None and j not in seen:
                        seen.add(j)
                        isle.append(j)
            if all(self.b[a] for a in isle):
                claimed += isle
        for i in claimed:
            self.won[self.turn][self.b[i]] += 1
            self.b[i] = None
        if self.has_won():
            return
        if "" not in self.b:
            self.over, self.winner = True, self.turn
            return
        self.finish()
