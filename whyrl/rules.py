"""The same rules as rules.js, so the server can referee online games."""
from shared.hexgrid import OTHER, BaseGame, Grid

G = Grid(5, lambda q, r, dist: dist < 5 or (q and r and q + r))
N = len(G.cells)


def opening(opt):
    return []


def path(a, b):
    for ray in G.rays[a]:
        if b in ray:
            return ray[:ray.index(b)]
    return []


class Game(BaseGame):
    def __init__(self, opt=True):
        self.r, self.m, self.pool, self.out = [""] * N, [""] * N, 51, {"w": 0, "b": 0}
        self.goal, self.mover, self.phase, self.placed, self.winner = 3 if opt else 1, "w", "set", 0, None

    def reach(self, i):
        out = []
        for ray in G.rays[i]:
            jumped = False
            for j in ray:
                if self.r[j]:
                    break
                if self.m[j]:
                    jumped = True
                    continue
                out.append(j)
                if jumped:
                    break
        return out

    def rows(self, c):
        return [line[k:k + 5] for line in G.lines for k in range(len(line) - 4)
                if all(self.m[i] == c for i in line[k:k + 5])]

    def rings(self, c):
        return [i for i in range(N) if self.r[i] == c]

    def moves(self):
        if self.phase == "set":
            return [[i] for i in range(N) if not self.r[i]]
        if self.phase == "ring":
            return [[i] for i in self.rings(self.turn)]
        if self.phase == "row":
            return [m for r in self.rows(self.turn) for m in ([r[0], r[4]], [r[4], r[0]])]
        return [[i, j] for i in self.rings(self.turn) for j in self.reach(i)]

    def step(self, m):
        me = self.turn
        if self.phase == "set":
            self.r[m[0]] = me
            self.placed += 1
            self.turn = self.mover = OTHER[me]
            if self.placed == 10:
                self.phase = "move"
        elif self.phase == "move":
            self.r[m[0]], self.m[m[0]], self.r[m[1]] = "", me, me
            self.pool -= 1
            for i in path(*m):
                if self.m[i]:
                    self.m[i] = OTHER[self.m[i]]
            self.settle()
        elif self.phase == "row":
            for i in [m[0]] + path(*m) + [m[1]]:
                self.m[i] = ""
            self.pool += 5
            self.phase = "ring"
        else:
            self.r[m[0]] = ""
            self.out[me] += 1
            if self.out[me] == self.goal:
                self.over, self.winner = True, me
            else:
                self.settle()

    def end(self):
        w, b = self.out["w"], self.out["b"]
        self.over, self.winner = True, None if w == b else "w" if w > b else "b"

    def settle(self):
        for c in (self.mover, OTHER[self.mover]):
            if self.rows(c):
                self.turn, self.phase = c, "row"
                return
        self.phase = "move"
        if not self.pool:
            return self.end()
        self.turn = OTHER[self.mover]
        if not self.moves():
            self.turn = self.mover
            if not self.moves():
                return self.end()
        self.mover = self.turn
