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

You need Python 3.6 or later, and nothing else.

    python3 server.py              # only this computer: http://localhost:8000/
    python3 server.py --lan        # also other computers on your network
    python3 server.py --port 9000  # another port

You can also open `static/index.html` directly as a file, but then without online games.

## Let others reach the server

An invitation link contains the address that you have in your own browser. So open the game through an
address that your opponent can also use, not `localhost`, before you create an online game.

### On your own network

1. Start the server with `python3 server.py --lan`. It prints the address to use, such as
   `http://192.168.1.50:8000/`.
2. If the computer has a firewall, allow incoming TCP connections on port 8000. With `ufw` on Ubuntu:
   `sudo ufw allow 8000/tcp`.

### From the internet, with port forwarding at home

1. Get the server working on your own network first, as above. `--lan` is needed here too.
2. In your router, give the computer that runs Holdfast a fixed local address (often called DHCP
   reservation or static lease), so that the rule keeps pointing at the right computer.
3. Add a port forwarding rule (sometimes called virtual server or NAT rule):

   | Setting | Value |
   | --- | --- |
   | Protocol | TCP |
   | External port | 8000 |
   | Internal address | the computer running Holdfast, such as `192.168.1.50` |
   | Internal port | 8000 |

4. Find your public IP address, which is usually shown on the router's status page.
   Others then reach the game at `http://<your public IP>:8000/`.
5. Test it from outside, for example with a phone on mobile data instead of Wi-Fi.

If it doesn't work:

- **It works from outside but not at home:** some routers can't open their own public address from the
  inside. Create the game at the local address, then replace the local address in the invitation link
  with your public one before you send it.
- **It doesn't work from outside at all:** compare the router's WAN address with the one that a "what is
  my IP" site shows. If they differ, your provider probably shares one address between several customers
  (CGNAT), and port forwarding can't work. Ask the provider for a public IP address, or use a hosted server.
- **It stopped working after a while:** your public IP address may have changed. A dynamic DNS service
  gives you a name that follows it.

Port forwarding makes the server reachable by anyone on the internet, over unencrypted HTTP. Forward only
this one port, stop the server when you aren't playing, and remove the rule when you no longer need it.

### Permanently, with HTTPS

For something that is always on, run the server without `--lan` behind a reverse proxy with HTTPS, for
example Caddy with `reverse_proxy localhost:8000`. Then only the proxy's ports (80 and 443) need to be
reachable, not 8000. Requests stay open for up to 25 seconds while waiting for a move, so the proxy must
allow that.

### Saved games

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

## License

[MIT](LICENSE). It covers the code and artwork in this repository, not the DVONN name or the original game.
