#!/usr/bin/env python3
"""python3 tests/positions.py : hand-made positions with known answers, and piece counts in random games."""
import random
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from dryft import rules as dryft
from sholl import rules as sholl
from surj import rules as surj
from tyd import rules as tyd
from whyrl import rules as whyrl

checks = 0


def same(what, got, want):
    global checks
    checks += 1
    assert got == want, f"{what}: got {got!r}, expected {want!r}"


def at(m, q, r):
    return m.G.cells.index((q, r))


# ---- SURJ
def surj_board(opt=False, **pieces):
    g = surj.Game(opt)
    g.b = [""] * len(g.b)
    for p, where in pieces.items():
        for q, r in where:
            g.b[at(surj, q, r)] = p
    return g


g = surj.Game(True)
same("surj entries", (len(surj.LINES), sum(map(len, surj.LINES.values())), len(surj.ROWS)), (24, 42, 21))
same("surj start", (sorted(filter(None, g.b)), g.res, len(g.moves())), (["B"] * 3 + ["W"] * 3, {"w": 12, "b": 12}, 42))
row = [(q, 0) for q in range(-3, 4)]
dot, first = at(surj, -4, 0), at(surj, -3, 0)
g = surj_board(w=row[1:4], b=[(1, 0), (3, 0)])            # . w w w b . b  ->  w w w w b . b
g.play([dot, first])
same("surj row found, stops at gap", (g.phase, g.turn, g.moves()[0]), ("row", "w", [first, at(surj, 1, 0)]))
g.play(g.moves()[1])                                      # the other end works too
same("surj row taken", (g.res["w"], g.won["w"], [i for i, p in enumerate(g.b) if p], g.turn), (15, 1, [at(surj, 3, 0)], "b"))
g = surj_board(w=row[:3], b=[(1, 0)])                     # pushing moves pieces only up to the gap
g.play([dot, first])
same("surj push", ([g.b[at(surj, *c)] for c in row], g.phase), (["w"] * 4 + ["b", "", ""], "row"))
g = surj_board(w=row[::2], b=row[1::2])
same("surj full line is blocked", [m for m in g.moves() if m[0] == dot], [])
g = surj_board(True, w=[(-2, 0), (-1, 0)], W=[(0, 0), (0, 3)], B=[(1, 0), (0, -3)])
g.play([dot, first])
g.play(g.moves()[0])
same("surj asks for each crested piece", (g.phase, len(g.ask)), ("keep", 2))
g.play([surj.KEEP])
g.play([surj.TAKE])
same("surj keeps own, takes other", (g.b[at(surj, 0, 0)], g.b[at(surj, 1, 0)], g.won["w"], g.over), ("W", "", 2, False))
g = surj_board(True, w=[(-2, 0), (-1, 0), (0, 0)], W=[(0, 3)], B=[(1, 0)])
g.play([dot, first])
g.play(g.moves()[0])
g.play([surj.TAKE])
same("surj last crested piece", (g.over, g.winner), (True, "w"))
g = surj_board()
g.res["b"] = 0
g.play([dot, first])
same("surj empty reserve loses", (g.over, g.winner), (True, "w"))
g = surj_board(b=[(-3, 1), (-3, 2), (-3, 3)], w=[(-2, 0), (-1, 0)])
g.b[first] = "b"
g.res["w"] = 1                                             # black already has a row; white's push shifts it
g.play([dot, first])
same("surj push breaks a row", (g.phase, g.turn), ("push", "b"))


# ---- SHOLL
def sholl_board(opt=True, gone=(), **pearls):
    g = sholl.Game(opt)
    for q, r in gone:
        g.b[at(sholl, q, r)] = None
    for p, where in pearls.items():
        for q, r in where:
            g.b[at(sholl, q, r)] = p
            g.pool[p] -= 1
    return g


g = sholl.Game(True)
same("sholl full game", (g.pool, g.goal, len(g.b)), ({"w": 6, "g": 8, "b": 10}, (4, 5, 6, 3), 37))
g = sholl.Game(False)
same("sholl short game", (g.pool, g.goal), ({"w": 5, "g": 7, "b": 9}, (3, 4, 5, 2)))
g = sholl.Game(True)
same("sholl first turn", (len(g.moves()), len(g.loose())), (3 * 37, 18))
g = sholl_board(w=[(0, 0)], g=[(1, 0)])
same("sholl must jump, either way", sorted(g.moves()), sorted([[at(sholl, 0, 0), at(sholl, 2, 0)], [at(sholl, 1, 0), at(sholl, -1, 0)]]))
g = sholl_board(w=[(0, 0)], g=[(1, 0)], b=[(1, 1)])
g.play([at(sholl, 0, 0), at(sholl, 2, 0)])
same("sholl must go on", (g.phase, g.turn, g.moves()), ("hop", "w", [[at(sholl, 2, 0), at(sholl, 0, 2)]]))
same("sholl no jump off the board or onto a pearl", [m for m in sholl_board(w=[(3, 0)], g=[(2, 0), (1, 0)]).moves() if m[0] == at(sholl, 3, 0)], [])
# (3,-3) hangs on by (2,-3)/(2,-2)/(3,-2): cut those and its pearl is won
g = sholl_board(w=[(3, -3)], gone=[(2, -3), (2, -2)])
g.play([sholl.POOL + 1, at(sholl, -3, 3)])
g.play([at(sholl, 3, -2)])
same("sholl cut-off pearl is won", (g.won["w"], g.b[at(sholl, 3, -3)], g.turn), ({"w": 1, "g": 0, "b": 0}, None, "b"))
g = sholl_board(gone=[(2, -3), (2, -2)])
g.play([sholl.POOL + 1, at(sholl, -3, 3)])
g.play([at(sholl, 3, -2)])
same("sholl free island stays", (sum(g.won["w"].values()), g.b[at(sholl, 3, -3)]), (0, ""))
g = sholl.Game(True)
g.pool, g.won["w"] = {"w": 0, "g": 0, "b": 0}, {"w": 1, "g": 0, "b": 2}
same("sholl uses captured pearls", {m[0] for m in g.moves()}, {sholl.POOL, sholl.POOL + 2})
g = sholl_board(w=[(0, 0)], g=[(1, 0)])
g.won["w"] = {"w": 2, "g": 2, "b": 3}
g.won["w"]["w"] = 3
g.play([at(sholl, 0, 0), at(sholl, 2, 0)])
same("sholl three of each wins", (g.over, g.winner), (True, "w"))

# ---- DRYFT
g = dryft.Game()
order = [g.play([i]) or (g.stacks[i], g.turn) for i in range(49)]
same("dryft placing", (order[0], order[1], order[2], order[3], order[48]), (("r", "b"), ("r", "w"), ("r", "b"), ("b", "w"), ("w", "w")))
same("dryft counts", sorted("".join(g.stacks)), ["b"] * 23 + ["r"] * 3 + ["w"] * 23)
same("dryft inner pieces are hemmed in", {len(dryft.NEAR[m[0]]) == 6 for m in g.moves()}, {False})


def line(text):
    g = dryft.Game()
    g.ply = 49
    g.stacks = [""] * 49
    for i, s in enumerate(text.split()):                  # the middle row
        g.stacks[19 + i] = "" if s == "." else s
    return g


g = line("wb . w r b")                                    # height two jumps the gap
same("dryft exact distance", sorted(g.targets(21)), [22])
g.turn = "b"
g.play([19, 21])
same("dryft stack order", g.stacks[21], "wwb")
g = line("r w b w")
g.play([20, 19])
same("dryft drift", (g.stacks[19:23], g.over), (["rw", "", "", ""], True))
g = line("r b w")
same("dryft red alone stays", g.targets(19), [])
g = line("rw b b")
same("dryft carries an anchor", (g.targets(19), sorted(g.targets(20))), ([21], [19, 21]))


# ---- WHYRL
def whyrl_board(opt=True, rw=(), rb=(), w=(), b=()):
    g = whyrl.Game(opt)
    g.phase = "move"
    for c, where in (("w", rw), ("b", rb)):
        for p in where:
            g.r[at(whyrl, *p)] = c
    for c, where in (("w", w), ("b", b)):
        for p in where:
            g.m[at(whyrl, *p)] = c
            g.pool -= 1
    return g


same("whyrl board", (len(whyrl.G.cells), sorted(map(len, whyrl.G.lines))), (85, sorted([4, 7, 8, 9, 10, 9, 10, 9, 8, 7, 4] * 3)))
g = whyrl_board(rw=[(-4, 0)], rb=[(0, 1)], w=[(-2, 0)], b=[(-1, 0)])
east = [q for q in range(-4, 5) if at(whyrl, q, 0) in g.reach(at(whyrl, -4, 0))]
same("whyrl gap, then markers, then first gap", east, [-3, 0])
g.play([at(whyrl, -4, 0), at(whyrl, 0, 0)])
same("whyrl flips and leaves a marker", [g.m[at(whyrl, q, 0)] for q in range(-4, 1)], ["w", "", "b", "w", ""])
g = whyrl_board(rw=[(-2, 0)], rb=[(0, 0)], w=[(-1, 0)])
same("whyrl never over a ring", [m for m in g.moves() if whyrl.G.cells[m[1]][1] == 0 and whyrl.G.cells[m[1]][0] > -2], [])
g = whyrl_board(rw=[(-3, 0), (4, -4)], rb=[(0, 4)], b=[(-2, 0), (-1, 0), (0, 0), (1, 0)])
g.play([at(whyrl, -3, 0), at(whyrl, 2, 0)])
same("whyrl row of five", (g.phase, g.turn, len(g.moves())), ("row", "w", 2))
g.play(g.moves()[1])
same("whyrl markers go back", (g.pool, g.phase, any(g.m)), (51, "ring", False))
g.play([at(whyrl, 2, 0)])
same("whyrl ring counts", (g.out, g.turn, g.phase), ({"w": 1, "b": 0}, "b", "move"))
g = whyrl_board(False, rw=[(-3, 1), (4, -4)], rb=[(0, 4)], b=[(q, 0) for q in range(-2, 1)] + [(2, 0)], w=[(1, 0)])
g.play([at(whyrl, -3, 1), at(whyrl, -3, 2)])
same("whyrl no row yet", (g.phase, g.turn), ("move", "b"))
g = whyrl_board(False, rw=[(1, -1)], rb=[(0, 4)], b=[(q, 0) for q in range(-3, 1)], w=[(1, 0)])
g.play([at(whyrl, 1, -1), at(whyrl, 1, 1)])               # flips (1,0): a row for the opponent
same("whyrl row for the opponent", (g.phase, g.turn), ("row", "b"))
g.play(g.moves()[0])
g.play(g.moves()[0])
same("whyrl opponent wins on your move", (g.over, g.winner), (True, "b"))
g = whyrl_board(rw=[(0, 0)], rb=[(0, 4)])
g.pool, g.out = 1, {"w": 1, "b": 2}
g.play(g.moves()[0])
same("whyrl out of markers", (g.over, g.winner), (True, "b"))



# ---- TYD
def tyd_board(opt=False, w=(), b=(), full=(), t=0):
    g = tyd.Game(opt)
    g.h, g.t, g.ply = [""] * tyd.N, t, 1
    for c, where in (("w", w), ("b", b)):
        for q, r, *end in where:
            g.h[at(tyd, q, r)] = c
            g.d[at(tyd, q, r)] = end[0] if end else 0
    for i, (q, r) in enumerate(tyd.G.cells):
        if not g.h[i] if full == "rest" else (q, r) in full:
            g.n[i] = tyd.CAP[i]
    return g


def go(g, a, b, *t):
    g.play([at(tyd, *a), at(tyd, *b), *t])


g = tyd.Game(False)
same("tyd board", (tyd.N, sorted(tyd.CAP), g.left, sum(map(bool, g.h)), len(g.moves())), (37, [1] * 18 + [2] * 12 + [3] * 6 + [4], {"w": 32, "b": 32}, 6, 9))
same("tyd colours alternate", [g.h[at(tyd, *p)] for p in [(3, 0), (0, 3), (-3, 3), (-3, 0), (0, -3), (3, -3)]], list("wbwbwb"))
go(g, (3, 0), (2, 0))
same("tyd drops a ring where it lands", (g.left["w"], g.n[at(tyd, 2, 0)], g.n[at(tyd, 3, 0)], g.turn), (31, 1, 0, "b"))
g = tyd_board(w=[(0, 0)], b=[(1, 0)], full=[(0, 1), (-1, 1)])
same("tyd not onto a glass or a full space", len([m for m in g.moves() if m[0] == at(tyd, 0, 0)]), 3)
g = tyd_board(w=[(0, 0)], b=[(3, 0)], full=[(3, -1), (2, 1), (2, 0)])
go(g, (0, 0), (0, 1))
same("tyd blocked player passes", (g.turn, g.over), ("w", False))
g = tyd_board(w=[(3, 0)], b=[(-3, 0)], full="rest")
g.n[at(tyd, 3, -1)], g.left = 0, {"w": 11, "b": 9}
go(g, (3, 0), (3, -1))
same("tyd goes on alone", (g.over, g.turn, g.moves()), (False, "w", [[at(tyd, 3, -1), at(tyd, 3, 0)]]))
go(g, (3, -1), (3, 0))
same("tyd ends when nobody can move, without time in a draw", (g.over, g.left, g.winner), (True, {"w": 9, "b": 9}, None))
g = tyd.Game(True)
go(g, (3, 0), (2, 0), 0)
for asked, given in [(0, 0), (1, 1), (2, 2), (3, 3), (True, 1), (False, 0), (None, 0), (4, 0), (-1, 0), (1.0, 0), ("2", 0), ([], 0)]:
    same(f"tyd speed {asked!r}", (tyd.Game.option(asked), type(tyd.Game.option(asked))), (given, int))
same("other games", [surj.Game.option(x) for x in (True, False, 1, 2)], [True, False, False, False])
same("tyd start of a glass", g.d[at(tyd, 2, 0)], 180000)
go(g, (0, 3), (0, 2), 4000)
same("tyd has to start all glasses", {m[0] for m in g.moves()}, {at(tyd, -3, 3), at(tyd, 0, -3)})
g = tyd_board(True, w=[(0, 0, 200000)], b=[(3, 0, 300000)], t=50000)
go(g, (0, 0), (1, 0), 60000)                              # 140 s left, so 40 s after turning
same("tyd turning gives what had run down", g.d[at(tyd, 1, 0)], 100000)
g = tyd_board(True, w=[(0, 0, 55000), (-3, 0, 90000)], b=[(3, 0, 300000)], t=50000)
same("tyd dead glass", ({m[0] for m in g.moves(54999)}, {m[0] for m in g.moves(55000)}), ({at(tyd, 0, 0), at(tyd, -3, 0)}, {at(tyd, -3, 0)}))
same("tyd time is up", (g.ticks(64999), g.ticks(65000)), (False, True))
g.play([tyd.TICK, 65000])
same("tyd missed turn", (g.turn, g.bonus), ("b", "b"))
go(g, (3, 0), (2, 0), 66000)
same("tyd extra ring", (g.turn, g.phase, len(g.moves())), ("b", "extra", 37))
g.play([at(tyd, 0, 0), 67000])
same("tyd extra ring dropped", (g.left["b"], g.n[at(tyd, 0, 0)], g.turn, g.phase), (30, 1, "w", "move"))
g = tyd_board(True, w=[(0, 0, 55000)], b=[(3, 0, 300000)], t=50000)
same("tyd no glass left", (g.ticks(54999), g.ticks(55000)), (False, True))
g.play([tyd.TICK, 55000])
same("tyd passing is no missed turn", (g.turn, g.bonus, g.over), ("b", None, False))
g = tyd_board(True, w=[(3, 0, 90000)], b=[(-3, 0, 70000)], full="rest", t=50000)
g.play([tyd.TICK, 50001])
same("tyd equal rings: the last glass wins", (g.over, g.winner), (True, "w"))
g = tyd.Game(True)
go(g, (3, 0), (2, 0), 0)
while not g.over:
    g.play([tyd.TICK, g.t + 15000])                       # everybody has left: the sand ends the game
same("tyd ends by itself", g.t < 300000 and min(g.d[i] for i in range(tyd.N) if g.h[i]) > 0, True)

# ---- nothing appears or disappears
random.seed(5)
for n in range(40):
    opt = n % 2 == 0
    g = surj.Game(opt)
    while not g.over:
        g.play(random.choice(g.moves()))
        for c, foe in ("wb", "bw"):
            same("surj count", g.b.count(c) + 2 * g.b.count(c.upper()) + g.res[c] + g.won[foe], 18 if opt else 15)
    g = sholl.Game(opt)
    total = dict(g.pool)
    while not g.over:
        g.play(random.choice(g.moves()))
        same("sholl count", {k: g.pool[k] + g.won["w"][k] + g.won["b"][k] + g.b.count(k) for k in "wgb"}, total)
    g = whyrl.Game(opt)
    while not g.over:
        g.play(random.choice(g.moves()))
        if g.phase != "set":
            same("whyrl count", (g.pool + sum(map(bool, g.m)), *(g.r.count(c) + g.out[c] for c in "wb")), (51, 5, 5))
            same("whyrl one thing per space", any(a and b for a, b in zip(g.r, g.m)), False)
    for g in (tyd.Game(False), tyd.Game(True)):
        while not g.over:
            t = g.t + random.randrange(20000 if n % 2 else 6000) if g.timed and g.ply else 0
            if g.timed:
                g.play([tyd.TICK, t] if g.ticks(t) else random.choice(g.moves(t)) + [t])
            else:
                g.play(random.choice(g.moves()))
            same("tyd count", (sum(g.n) + sum(g.left.values()), sum(map(bool, g.h)), all(a <= b for a, b in zip(g.n, tyd.CAP))), (64, 6, True))
print(f"ok   {checks} checks on positions and piece counts")
