"""The same rules as rules.js, so the server can referee online games."""
from shared.hexgrid import OTHER, BaseGame, Grid, Illegal

G = Grid(3)
N, CAP = len(G.cells), [4 - d for d in G.dist]
CORNERS = [G.cells.index(p) for p in [(3, 0), (0, 3), (-3, 3), (-3, 0), (0, -3), (3, -3)]]
TICK = 900
# Sand in a glass and time for a turn: without time, normal, calm, fast
TIMES = [(0, 0), (180000, 15000), (360000, 30000), (120000, 10000)]


class Game(BaseGame):
    """In a game with time every move ends with the game time in milliseconds."""

    def __init__(self, opt=True):
        self.h, self.n, self.d = [""] * N, [0] * N, [0] * N
        for k, i in enumerate(CORNERS):
            self.h[i] = "wb"[k % 2]
        self.left, self.phase, self.bonus, self.winner = {"w": 32, "b": 32}, "move", None, None
        self.sand, self.limit = TIMES[opt]
        self.timed, self.t, self.ply = self.sand > 0, 0, 0

    @staticmethod
    def option(value):
        return value if type(value) is int and 0 <= value < len(TIMES) else int(value is True)

    def moves(self, t=None, colour=None):
        """Without the time at the end."""
        t = self.t if t is None else t
        if self.over:
            return []
        if self.phase == "extra" and not colour:
            return [[i] for i in range(N) if self.n[i] < CAP[i]]
        found = [[i, j] for i in range(N) if self.h[i] == (colour or self.turn) and not 0 < self.d[i] <= t
                 for j in G.near[i] if j is not None and not self.h[j] and self.n[j] < CAP[j]]
        return self.timed and [m for m in found if not self.d[m[0]]] or found

    def ticks(self, t):
        return self.timed and not self.over and self.ply > 0 and (t - self.t >= self.limit or not self.moves(t))

    def play(self, move):
        if not self.timed:
            return super().play(move)
        if self.over or not isinstance(move, list) or not move or not all(type(c) is int for c in move):
            raise Illegal("not a legal move")
        *what, t = move
        if t < self.t or not (self.ticks(t) if what == [TICK] else what in self.moves(t)):
            raise Illegal("not a legal move")
        self.step(move)

    def step(self, m):
        me, foe = self.turn, OTHER[self.turn]
        self.ply += 1
        if self.timed:
            self.t = m[-1]
        if m[0] == TICK:
            if self.phase == "extra":
                return self.settle()
            self.bonus = None
            if not self.moves():
                if not self.moves(colour=foe):
                    return self.end()
                self.turn = foe
                return
            idle = [i for i in range(N) if self.h[i] == me and not self.d[i]]
            if idle:
                self.d[idle[0]] = self.t + self.sand
            if self.moves(colour=foe):
                self.turn = self.bonus = foe
            return
        if self.phase == "extra":
            return self.drop(m[0]) or self.settle()
        a, b = m[:2]
        rest = self.d[a] - self.t if self.d[a] else 0
        self.h[a], self.h[b], self.d[a] = "", me, 0
        if self.timed:
            self.d[b] = max(1, self.t + self.sand - rest)
        if self.drop(b):
            return
        if self.bonus == me and any(self.n[i] < CAP[i] for i in range(N)):
            self.phase, self.bonus = "extra", None
        else:
            self.settle()

    def drop(self, i):
        self.n[i] += 1
        self.left[self.turn] -= 1
        if not self.left[self.turn]:
            self.over, self.winner = True, self.turn
        return self.over

    def settle(self):
        self.phase, self.bonus, foe = "move", None, OTHER[self.turn]
        if self.moves(colour=foe):
            self.turn = foe
        elif not self.moves():
            self.end()

    def end(self):
        def score(c):
            return [-self.left[c]] + (sorted((self.d[i] for i in range(N) if self.h[i] == c), reverse=True) if self.timed else [])
        w, b = score("w"), score("b")
        self.over, self.winner = True, None if w == b else "w" if w > b else "b"
