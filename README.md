# SURJ, SHOLL, DRYFT and WHYRL

Four two-player strategy games for the web browser: play against the computer, a friend on the same
screen, or someone online. They play by the rules of four board games from Kris Burm's GIPF project.

| Game | Sounds like | Rules of | In one line |
| --- | --- | --- | --- |
| **SURJ** | surge | GIPF | Push pieces in from the edge and take rows of four |
| **SHOLL** | shoal | ZÈRTZ | Place pearls and force jumps while the board shrinks |
| **DRYFT** | drift | DVONN | Stack up, and stay connected to an anchor |
| **WHYRL** | whirl | YINSH | Move rings, turn over markers, line up five |

These are unofficial fan versions with their own names, artwork and rules texts. They are not affiliated
with or endorsed by the makers of the GIPF project. The names follow the same idea as the series: one
made-up syllable with a single vowel, always in capitals. DRYFT was called Holdfast up to v0.2.

![The four games](docs/screenshot.png)

## Features

- Computer opponent with ten levels of strength
- Online games through an invitation link, with spectators, resigning and rematches
- Movement clues: point at (or tap) what you want to move to see every place it can go.
  Something that can't move gets a padlock and an explanation.
- With a mouse or keyboard you see what a move would do before you make it: pieces lost, pushed along or turned over
- Two versions of each game, such as a short game or a random opening
- Undo (except online), and local games are remembered between visits
- Works with mouse, touch and keyboard (arrow keys, Enter, Escape)
- The full rules are behind the Rules button in each game

## Run it

You need Python 3.12 or later, and nothing else. Raspberry Pi OS has a new enough version from Trixie (Debian 13).

    python3 server.py              # only this computer: http://localhost:8000/
    python3 server.py --lan        # also other computers on your network
    python3 server.py --port 9000  # another port

You can also open `index.html` directly as a file, but then without online games.

## The computer's strength

| Level | Looks ahead | Random mistakes |
| --- | --- | --- |
| 1-3 | 1 step | from very many to some |
| 4-6 | 2 steps | from many to none |
| 7-8 | 3 steps | some at 7, none at 8 |
| 9 | 4 steps | few |
| 10 | as far as it gets in 3.5 seconds | none |

A step is one action, so placing a pearl and then taking away a ring counts as two. In matches between
neighbouring levels, the higher one won more often in every game. The highest levels are limited by time
and play somewhat weaker on a slow phone, because the computer opponent runs in your own browser.

When you place the pieces yourselves in DRYFT, and for the rings in WHYRL, the computer uses a rule of
thumb instead of a search, and follows it more loosely at lower levels: in DRYFT close to a red anchor and
next to your pieces, in WHYRL towards the middle.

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
2. In your router, give the computer that runs the server a fixed local address (often called DHCP
   reservation or static lease), so that the rule keeps pointing at the right computer.
3. Add a port forwarding rule (sometimes called virtual server or NAT rule):

   | Setting | Value |
   | --- | --- |
   | Protocol | TCP |
   | External port | 8000 |
   | Internal address | the computer running the server, such as `192.168.1.50` |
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

### Start it with the computer, for example on a Raspberry Pi

`surj.service` lets systemd start the server at every boot and restart it if it crashes. It expects the
code in `/opt/surj`:

    python3 --version              # has to be 3.12 or later
    sudo apt install git
    sudo git clone https://github.com/henriksten65/surj.git /opt/surj
    sudo cp /opt/surj/surj.service /etc/systemd/system/
    sudo systemctl daemon-reload
    sudo systemctl enable --now surj

Look at it, or update it to the latest version (which ends online games in progress):

    systemctl status surj          # is it running?
    hostname -I                    # the address of this computer; add :8000 in the browser
    journalctl -u surj             # messages and errors
    sudo git -C /opt/surj pull && sudo systemctl restart surj

To change the port, run `sudo systemctl edit surj`, add these lines, and restart the service:

    [Service]
    ExecStart=
    ExecStart=/usr/bin/python3 /opt/surj/server.py --lan --port 9000

### Permanently, with HTTPS

For something that is always on, run the server without `--lan` behind a reverse proxy with HTTPS, for
example Caddy with `reverse_proxy localhost:8000`. Then only the proxy's ports (80 and 443) need to be
reachable, not 8000. Requests stay open for up to 25 seconds while waiting for a move, so the proxy must
allow that.

If you use `surj.service`, it starts the server with `--lan`. To leave that out, run
`sudo systemctl edit surj`, add these lines, and run `sudo systemctl restart surj`:

    [Service]
    ExecStart=
    ExecStart=/usr/bin/python3 /opt/surj/server.py

Also remove any port forwarding rule for port 8000, and forward 80 and 443 to the proxy instead.

### Saved games

Online games live in the server's memory. They are lost when it restarts, and games idle for
24 hours are removed when somebody creates a new one.

## Files

| File | Purpose |
| --- | --- |
| `surj/`, `sholl/`, `dryft/`, `whyrl/` | One folder per game |
| `*/rules.js`, `*/rules.py` | The rules, for the page and for the server, which checks every online move |
| `*/ai.js` | How the computer judges a position (DRYFT has its own search) |
| `*/view.js`, `*/index.html` | The board, the hints and the rules text |
| `shared/` | What the games have in common: interface, artwork, search and hexagonal grids |
| `server.py` | Web server and online games |
| `surj.service` | Starts the server at boot with systemd |
| `tests/` | Tests |
| `CHANGELOG.md` | What changed in each version |

## Tests

    python3 tests/run.py          # all games
    python3 tests/run.py whyrl    # one game
    python3 tests/positions.py    # only the rules, no browser needed

`run.py` needs Chromium or Chrome, and runs these for each game:

| File | What it checks |
| --- | --- |
| `positions.py` | Hand-made positions with known answers, and that no pieces appear or disappear in random games |
| `engine.html` | Random games give the same result in both rule engines, and how the computer levels do against each other |
| `ui.html` | The real page: movement clues, the computer, undo, a same-screen game and an online game with a rematch |
| `motion.html` | Animations, also when interrupted, keyboard focus, reloads, and links that are wrong or fail |

## License

[MIT](LICENSE). It covers the code and artwork in this repository, not the names or the original games.
