#!/usr/bin/env python3
"""python3 tests/run.py [game ...] : cross-checks both rule engines and drives the pages in headless Chromium."""
import json, queue, shutil, subprocess, sys, tempfile, threading, time
from pathlib import Path

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
import server

REPORT = queue.Queue()


class Handler(server.Handler):
    def translate_path(self, path):
        if path.startswith("/tests/"):
            return str(ROOT / "tests" / Path(path.split("?")[0]).name)
        return super().translate_path(path)

    def do_POST(self):
        if self.path != "/report":
            return super().do_POST()
        REPORT.put(self.rfile.read(int(self.headers["Content-Length"])).decode())
        self.reply(200, {})


srv = server.Server(("127.0.0.1", 0), Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
chrome = shutil.which("chromium") or shutil.which("google-chrome") or sys.exit("Chromium or Chrome is needed")


def page(name, seconds, *flags):
    profile = tempfile.mkdtemp(dir=Path.home(), prefix="surj-test-")
    try:
        p = subprocess.Popen([chrome, "--headless", "--disable-gpu", *flags, f"--user-data-dir={profile}", "--window-size=1250,900",
                              "--remote-debugging-port=0", f"http://127.0.0.1:{srv.server_port}/tests/{name}"],
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            return REPORT.get(timeout=seconds)
        except queue.Empty:
            sys.exit(f"FAIL {name} did not finish")
        finally:
            p.terminate()
            p.wait()
    finally:
        gone = 0
        while gone < 3:  # the browser's helpers can write a little longer
            gone = 0 if Path(profile).exists() else gone + 1
            shutil.rmtree(profile, ignore_errors=True)
            time.sleep(.2)


def board(g):
    return [g.stacks] if hasattr(g, "stacks") else [g.h, g.n, g.d] if hasattr(g, "h") else [g.r, g.m] if hasattr(g, "r") else [g.b]


subprocess.run([sys.executable, str(ROOT / "tests" / "positions.py")], check=True)
failed = False
for kind in sys.argv[1:] or server.GAMES:
    text = page(f"engine.html?{kind}", 300)
    if text.startswith("FAIL"):
        sys.exit(text)
    data = json.loads(text)
    for g in data["games"]:
        s = server.GAMES[kind].Game(g["opt"])
        for m, (turn, over, moves) in zip(g["log"], g["seen"]):
            s.play(m)
            assert (s.turn, s.over) == (turn, over)
            assert over or len(s.moves()) == moves
        assert board(s) == g["board"] and s.winner == g["winner"]
    ends = sum(g["seen"][-1][1] for g in data["games"])
    print(f"ok   {kind}: {len(data['games'])} random games agree in JavaScript and Python ({ends} played to the end)")
    print(f"     {kind}: computer strength {data['wins']}")
    out = page(f"ui.html?{kind}", 200, "--force-prefers-reduced-motion")
    out += "\n" + page(f"motion.html?{kind}", 100)
    if kind == "tyd":
        for speed in 1, 2, 3:
            out += "\n" + page(f"time.html?{speed}", 160)
    print(out.replace("\nDONE", ""), flush=True)
    failed = failed or "FAIL" in out
sys.exit(failed)
