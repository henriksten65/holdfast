"""The same rules as rules.js, so the server can referee online games."""
import random

from shared.hexgrid import OTHER, BaseGame, Grid

G = Grid(5, lambda q, r, dist: abs(r) <= 2)
RAYS = G.rays
NEAR = [[j for j in near if j is not None] for near in G.near]


class Game(BaseGame):
    def __init__(self, opt=True):
        self.stacks, self.ply, self.winner = [""] * 49, 0, None

    def targets(self, i):
        st = self.stacks
        if st[i] in ("", "r") or (len(NEAR[i]) == 6 and all(st[j] for j in NEAR[i])):
            return []
        n = len(st[i])
        return [r[n - 1] for r in RAYS[i] if len(r) >= n and st[r[n - 1]]]

    def can_move(self, colour):
        return any(s and s[-1] == colour and self.targets(i) for i, s in enumerate(self.stacks))

    def moves(self):
        if self.over:
            return []
        if self.ply < 49:
            return [[i] for i in range(49) if not self.stacks[i]]
        return [[i, j] for i in range(49) if self.stacks[i][-1:] == self.turn for j in self.targets(i)]

    @staticmethod
    def opening(opt):
        """The random board is dealt as 49 ordinary placements."""
        return [[i] for i in random.sample(range(49), 49)] if opt else []

    def step(self, move):
        st, me = self.stacks, self.turn
        if self.ply < 49:
            st[move[0]] = "r" if self.ply < 3 else me
            self.ply += 1
            self.turn = "w" if self.ply == 49 else OTHER[me]
            return
        a, b = move
        st[b] += st[a]
        st[a] = ""
        todo = [i for i, s in enumerate(st) if "r" in s]
        seen = set(todo)
        while todo:
            for j in NEAR[todo.pop()]:
                if st[j] and j not in seen:
                    seen.add(j)
                    todo.append(j)
        for i in range(49):
            if i not in seen:
                st[i] = ""
        self.ply += 1
        self.turn = OTHER[me]
        if not self.can_move(self.turn):
            if self.can_move(me):
                self.turn = me
            else:
                w, b = (sum(len(s) for s in st if s[-1:] == c) for c in "wb")
                self.over, self.winner = True, None if w == b else "w" if w > b else "b"
