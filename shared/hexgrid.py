"""Hexagonal grids; numbers the cells exactly as hex.js does."""
DIRS = [(1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1), (1, -1)]
OTHER = {"w": "b", "b": "w"}


class Illegal(ValueError):
    pass


class Grid:
    def __init__(self, radius, keep=lambda q, r, dist: True):
        self.cells, self.dist, at = [], [], {}
        for r in range(-radius, radius + 1):
            for q in range(-radius, radius + 1):
                dist = max(abs(q), abs(r), abs(q + r))
                if dist <= radius and keep(q, r, dist):
                    at[q, r] = len(self.cells)
                    self.cells.append((q, r))
                    self.dist.append(dist)
        self.near = [[at.get((q + a, r + b)) for a, b in DIRS] for q, r in self.cells]
        self.rays = [[self._ray(i, d) for d in range(6)] for i in range(len(self.cells))]
        self.lines = [[i] + self.rays[i][d] for d in range(3) for i in range(len(self.cells))
                      if self.near[i][d + 3] is None]

    def _ray(self, i, d):
        out = []
        while self.near[i][d] is not None:
            i = self.near[i][d]
            out.append(i)
        return out


class BaseGame:
    """Subclasses provide moves() and step(move)."""
    turn, over, timed = "w", False, False

    @staticmethod
    def option(value):
        """The version of the game asked for, made safe."""
        return value is True

    @staticmethod
    def opening(opt):
        """Moves that are played before the players start."""
        return []

    def play(self, move):
        if self.over or not isinstance(move, list) or not all(type(c) is int for c in move) or move not in self.moves():
            raise Illegal("not a legal move")
        self.step(move)
