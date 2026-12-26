#!/usr/bin/env python3
"""Web server for SURJ, SHOLL, DRYFT, WHYRL and TYD: the pages plus online games. Standard library only.

    python3 server.py              only this computer
    python3 server.py --lan        anyone who can reach this computer
"""
import argparse
import importlib
import json
import re
import secrets
import socket
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from shared.hexgrid import OTHER
from tyd.rules import TICK

ROOT = Path(__file__).resolve().parent
GAMES = {g: importlib.import_module(g + ".rules") for g in ("surj", "sholl", "dryft", "whyrl", "tyd")}
PUBLIC = re.compile(rf"\.|index\.html|icon\.svg|({'|'.join(GAMES)}|shared)(/[\w-]+\.(html|js|css|svg))?")
ROOMS, CHANGED = {}, threading.Condition()
MAX_ROOMS, MAX_AGE, MAX_LOG, WAIT = 2000, 24 * 3600, 2000, 25


class Room:
    def __init__(self, kind, opt):
        self.id = secrets.token_urlsafe(6)
        self.kind, self.opt, self.seats = kind, opt, {}  # colour -> secret token
        self.version = self.round = 0
        self.deal()

    def deal(self):
        self.game, self.log = GAMES[self.kind].Game(self.opt), []
        self.resigned, self.rematch = None, set()
        self.round += 1
        for m in self.game.opening(self.opt):
            self.play(m)
        self.touch()

    def now(self):
        """Game time in milliseconds; it starts with the first move."""
        return int((time.monotonic() - self.began) * 1000) if self.log else 0

    def play(self, move):
        if self.game.timed and isinstance(move, list):  # the server's clock decides, not the player's
            move = move + [self.now()]
        self.game.play(move)
        if not self.log:
            self.began = time.monotonic()
        self.log.append(move)

    def touch(self):
        self.version += 1
        self.seen = time.time()

    def colour(self, token):
        for c, t in self.seats.items():
            if isinstance(token, str) and secrets.compare_digest(t.encode(), token.encode("utf-8", "replace")):
                return c
        raise Problem(403, "You are not a player in this game")

    def view(self):
        return {"id": self.id, "kind": self.kind, "opt": self.opt, "version": self.version, "round": self.round,
                "log": list(self.log), "ready": len(self.seats) == 2,
                "now": self.now(), "resigned": self.resigned, "rematch": sorted(self.rematch)}


class Problem(Exception):
    def __init__(self, code, text):
        super().__init__(text)
        self.code = code


def room(rid):
    r = ROOMS.get(rid) if isinstance(rid, str) else None
    if not r:
        raise Problem(404, "That game no longer exists")
    return r


def api_new(d):
    if not isinstance(d.get("kind"), str) or d["kind"] not in GAMES:
        raise Problem(400, "Unknown game")
    now = time.time()
    for k in [k for k, r in ROOMS.items() if now - r.seen > MAX_AGE]:
        del ROOMS[k]
    if len(ROOMS) >= MAX_ROOMS:
        raise Problem(503, "The server is full, try again later")
    r = Room(d["kind"], GAMES[d["kind"]].Game.option(d.get("opt")))
    colour = d.get("colour") if d.get("colour") in ("w", "b") else secrets.choice("wb")
    token = r.seats[colour] = secrets.token_urlsafe(18)
    ROOMS[r.id] = r
    return {"token": token, "colour": colour, "game": r.view()}


def api_join(d):
    r = room(d.get("id"))
    free = [c for c in "wb" if c not in r.seats]
    if not free:
        return {"token": None, "colour": None, "game": r.view()}  # spectator
    token = r.seats[free[0]] = secrets.token_urlsafe(18)
    r.touch()
    return {"token": token, "colour": free[0], "game": r.view()}


def api_seat(d):
    r = room(d.get("id"))
    return {"colour": r.colour(d.get("token")), "game": r.view()}


def api_move(d):
    r = room(d.get("id"))
    c = r.colour(d.get("token"))
    if len(r.seats) < 2:
        raise Problem(409, "Your opponent has not joined yet")
    if r.resigned or r.round != d.get("round") or len(r.log) != d.get("ply"):
        raise Problem(409, "It is not your turn")
    # Either player may point out that the time is up
    if r.game.turn != c and not (r.game.timed and d.get("move") == [TICK]):
        raise Problem(409, "It is not your turn")
    if len(r.log) >= MAX_LOG:
        raise Problem(409, "This game has become too long")
    try:
        r.play(d.get("move"))
    except ValueError as e:
        raise Problem(409, str(e))
    r.touch()
    return {"game": r.view()}


def api_resign(d):
    r = room(d.get("id"))
    c = r.colour(d.get("token"))
    if len(r.seats) == 2 and not r.game.over and not r.resigned:
        r.resigned = c
        r.touch()
    return {"game": r.view()}


def api_rematch(d):
    r = room(d.get("id"))
    c = r.colour(d.get("token"))
    if not (r.game.over or r.resigned):
        raise Problem(409, "This game is not finished")
    r.rematch.add(c)
    if len(r.rematch) == 2:
        r.seats = {OTHER[k]: t for k, t in r.seats.items()}  # swap colours
        r.deal()
    r.touch()
    return {"game": r.view()}


POST = {"new": api_new, "join": api_join, "seat": api_seat, "move": api_move,
        "resign": api_resign, "rematch": api_rematch}


class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 60
    extensions_map = SimpleHTTPRequestHandler.extensions_map | {
        ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml"}

    def __init__(self, *args):
        super().__init__(*args, directory=ROOT)

    def translate_path(self, path):
        # Only the pages themselves are served, nothing else from this folder
        file = Path(super().translate_path(path))
        public = file.is_relative_to(ROOT) and PUBLIC.fullmatch(file.relative_to(ROOT).as_posix())
        return str(file if public else ROOT / "no-such-file")

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)

    def reply(self, code, data):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlsplit(self.path)
        if not url.path.startswith("/api/"):
            return super().do_GET()
        if url.path == "/api/ping":
            return self.reply(200, {"ok": True})
        if url.path != "/api/state":
            return self.reply(404, {"error": "Unknown request"})
        q = parse_qs(url.query)
        since = q.get("since", ["0"])[0]
        since = int(since) if re.fullmatch(r"[0-9]{1,9}", since) else 0
        try:
            with CHANGED:  # long poll: answer as soon as something happens
                r = room(q.get("id", [""])[0])
                CHANGED.wait_for(lambda: r.version != since, WAIT)
                data = {"game": r.view()}
        except Problem as e:
            return self.reply(e.code, {"error": str(e)})
        self.reply(200, data)

    def do_POST(self):
        size = self.headers.get("Content-Length", "")
        if not re.fullmatch("[0-9]{1,4}", size) or int(size) > 2000:
            self.close_connection = True
            return self.reply(413, {"error": "Request too large"})
        raw = self.rfile.read(int(size))
        action = POST.get(self.path[5:]) if self.path.startswith("/api/") else None
        if not action:
            return self.reply(404, {"error": "Unknown request"})
        try:
            data = json.loads(raw)
            if not isinstance(data, dict):
                raise ValueError
        except (ValueError, RecursionError):
            return self.reply(400, {"error": "Bad request"})
        try:
            with CHANGED:
                out = action(data)
                CHANGED.notify_all()
        except Problem as e:
            return self.reply(e.code, {"error": str(e)})
        self.reply(200, out)


class Server(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        pass  # browsers drop long polls all the time


def lan_address():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("192.0.2.1", 9))  # picks a route, sends nothing
            return s.getsockname()[0]
        except OSError:
            return None


def main():
    ap = argparse.ArgumentParser(description="Web server for SURJ, SHOLL, DRYFT, WHYRL and TYD")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--lan", action="store_true", help="accept players from other computers")
    a = ap.parse_args()
    srv = Server(("0.0.0.0" if a.lan else "127.0.0.1", a.port), Handler)
    print(f"The games are running at http://localhost:{a.port}/", flush=True)
    if a.lan and lan_address():
        print(f"Other computers on your network: http://{lan_address()}:{a.port}/", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
