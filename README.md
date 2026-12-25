# Holdfast

A two-player stacking game for the web browser: play against the computer, a friend on the same
screen, or someone online. It plays by the rules of DVONN, Kris Burm's board game from the GIPF project.

This is an unofficial fan version with its own name, artwork and rules text. It is not affiliated with
or endorsed by the makers of DVONN.

![The board at the start of a game](docs/screenshot.png)

## Features

- Computer opponent with three levels: easy, medium and hard
- Online games through an invitation link, with spectators, resigning and rematches
- Movement clues: point at (or tap) one of your pieces to see every space where it can land.
  A piece that can't move gets a padlock and an explanation.
- With a piece selected, point at a landing space to see which pieces would be lost
- Start from a random board, or place all the pieces yourselves
- Undo (except online), and local games are remembered between visits
- Works with mouse, touch and keyboard (arrow keys, Enter, Escape)

## Run it

You need Python 3.9 or later, and nothing else.

    python3 server.py              # only this computer: http://localhost:8000/
    python3 server.py --lan        # also other computers on your network
    python3 server.py --port 9000  # another port

You can also open `static/index.html` directly as a file, but then without online games.

### On the internet

Run the server on a public host behind a reverse proxy with HTTPS, for example Caddy with
`reverse_proxy localhost:8000`. Requests stay open for up to 25 seconds while waiting for a move,
so the proxy must allow that.

Online games live in the server's memory. They are lost when it restarts, and games idle for
24 hours are removed when somebody creates a new one.

## Rules in short

1. White and Black take turns filling the 49 spaces: first the three red anchors, then 23 pieces each.
2. Then you take turns moving a stack with your piece on top, in a straight line, exactly as many
   spaces as the stack has pieces. It must land on another piece or stack. A stack with neighbours
   on all six sides can't move, and neither can a lone red anchor.
3. Pieces no longer connected to a red anchor are removed after each move.
4. When nobody can move, whoever has the most pieces in the stacks they control wins.

The full version is behind the Rules button in the game.

## Files

| File | Purpose |
| --- | --- |
| `static/engine.js` | Rules |
| `static/ai.js` | Computer opponent (alpha-beta search) |
| `static/app.js`, `index.html`, `style.css` | Interface |
| `server.py` | Web server and online games |
| `rules.py` | The same rules in Python, used to check every online move |
| `tests/` | Tests |

## Tests

    python3 tests/run.py

This needs Chromium or Chrome. It replays random games in both rule engines and compares them, lets the
computer levels play each other, and plays through the real page, including an online game.
