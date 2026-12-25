#!/usr/bin/env python3
"""python3 tests/run.py : cross-checks both rule engines and drives the page in headless Chromium."""
import json, queue, shutil, subprocess, sys, tempfile, threading, time
from functools import partial
from pathlib import Path

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
import rules, server

REPORT = queue.Queue()


class Handler(server.Handler):
    def translate_path(self, path):
        if path.startswith("/tests/"):
            return str(ROOT / "tests" / Path(path).name)
        return super().translate_path(path)

    def do_POST(self):
        if self.path != "/report":
            return super().do_POST()
        REPORT.put(self.rfile.read(int(self.headers["Content-Length"])).decode())
        self.reply(200, {})


srv = server.Server(("127.0.0.1", 0), partial(Handler, directory=str(ROOT / "static")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
chrome = shutil.which("chromium") or shutil.which("google-chrome") or sys.exit("Chromium or Chrome is needed")


def page(name, seconds):
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True, dir=Path.home(), prefix="holdfast-test-") as profile:
        p = subprocess.Popen([chrome, "--headless", "--disable-gpu", f"--user-data-dir={profile}", "--window-size=1250,900",
                              "--remote-debugging-port=0", f"http://127.0.0.1:{srv.server_port}/tests/{name}"],
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            return REPORT.get(timeout=seconds)
        except queue.Empty:
            sys.exit(f"FAIL {name} did not finish")
        finally:
            p.terminate()
            p.wait()
            time.sleep(.5)


data = json.loads(page("engine.html", 200))
for g in data["games"]:
    s = rules.Game()
    for m, t in zip(g["log"], g["turns"]):
        s.play(m)
        assert s.turn == t
    assert s.over and s.stacks == g["stacks"]
print(f"ok   {len(data['games'])} random games agree in JavaScript and Python\nAI wins: {data['wins']}")
out = page("ui.html", 90)
print(out)
sys.exit("FAIL" in out or "DONE" not in out)
