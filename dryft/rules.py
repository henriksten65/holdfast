"""The same rules as rules.js, so the server can referee online games."""
import random

LEN, OFF = [9, 10, 11, 10, 9], [2, 1, 0, 1, 2]
DIRS = [(2, 0), (1, 1), (-1, 1), (-2, 0), (-1, -1), (1, -1)]
CELLS = [(2 * c + OFF[y], y) for y in range(5) for c in range(LEN[y])]
AT = {p: i for i, p in enumerate(CELLS)}


def _ray(x, y, dx, dy):
    out, k = [], 1
    while (x + dx * k, y + dy * k) in AT:
        out.append(AT[x + dx * k, y + dy * k])
        k += 1
    return out


RAYS = [[_ray(x, y, dx, dy) for dx, dy in DIRS] for x, y in CELLS]
NEAR = [[r[0] for r in rays if r] for rays in RAYS]
OTHER = {"w": "b", "b": "w"}


class Illegal(ValueError):
    pass


class Game:
    def __init__(self, opt=True):
        self.stacks, self.turn, self.ply, self.over = [""] * 49, "w", 0, False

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

    def winner(self):
        w, b = (sum(len(s) for s in self.stacks if s[-1:] == c) for c in "wb")
        return None if w == b else "w" if w > b else "b"

    def play(self, move):
        size = 1 if self.ply < 49 else 2
        if (self.over or not isinstance(move, list) or len(move) != size
                or not all(type(c) is int and 0 <= c < 49 for c in move)):
            raise Illegal("not a legal move")
        st, me = self.stacks, self.turn
        if self.ply < 49:
            if st[move[0]]:
                raise Illegal("that space is taken")
            st[move[0]] = "r" if self.ply < 3 else me
            self.ply += 1
            self.turn = "w" if self.ply == 49 else OTHER[me]
            return
        a, b = move
        if not st[a] or st[a][-1] != me or b not in self.targets(a):
            raise Illegal("not a legal move")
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
                self.over = True


def opening(opt):
    """The random board is dealt as 49 ordinary placements."""
    return [[i] for i in random.sample(range(49), 49)] if opt else []
