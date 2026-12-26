# Changes

## v0.7 (2026-12-26)

- **New game: TYD**, by the rules of TAMSK. Move hourglasses and drop rings, at three speeds or without time,
  against the computer, on the same screen or online.
- The Rules window opened at the bottom of the text on small screens.

## v0.6 (2026-12-26)

- The computer's strength now goes from 1 to 10 instead of easy, medium and hard. The steps were tuned with
  matches between the levels. Easy became 3, medium 5 and hard 10, and 10 may think longer than hard did.
- DRYFT: the computer places its pieces much better when you don't use the random board. The new way won
  about 80% of the games against the old one.
- WHYRL: the computer places its rings at once instead of thinking about every ring, without playing worse.

## v0.5 (2026-12-26)

- **Python 3.12 or later is now required.** The server uses Python's own threaded web server instead of
  workarounds for Python 3.6. Use v0.4 if you have an older Python.
- New `surj.service` lets systemd start the server at boot, for example on a Raspberry Pi.
  The README explains how to install it.

## v0.4 (2026-12-26)

Fixed in all games:

- Pressing Escape, or a timed message, during an animation drew pieces twice for a moment.
- Turning a phone during an animation did the same.
- The clue for the piece under the pointer could disappear after a click.
- An invitation link was removed from the address bar when the server couldn't be reached, and a bad link
  removed the address of the online game being played.

Fixed in SURJ:

- Tab couldn't reach the board after "Take it off" or "Leave it" had been used from the keyboard.
- The hint for taking a row counted crested pieces as taken, although the player decides about them.
- The reserve text touched its frame on phones.

Fixed in the server:

- Redirects on older Python versions had no length and could lead to another host.
- A request with an absurdly large size got no answer.

## v0.3 (2026-12-26)

- **Three new games:** SURJ (rules of GIPF), SHOLL (ZÈRTZ) and WHYRL (YINSH).
- Holdfast is now called DRYFT, and the repository was renamed from `holdfast` to `surj`.
- All four games share one server, interface, hexagonal grid and move checking. DRYFT keeps its own
  computer search.

Fixed before the release:

- SHOLL's short game had 6, 8 and 10 pearls instead of 5, 7 and 9.
- Enter in the New game window cancelled instead of starting the game.
- An invitation link opened on another game's page could cost the player their seat.
- A row that is taken automatically could wait up to 25 seconds after a reload.
- A new game started during an animation could have missing pieces.
- A late answer from the server could briefly bring back an old position.
- The message that a game is gone from the server disappeared, and link errors weren't always shown.
- The marks for the last move could cover several turns, and SURJ could give the wrong reason for a loss.
- The server dropped the connection on some malformed requests instead of answering.

## v0.2 (2026-12-25)

- The server works on Python 3.6.
- MIT license.
- The README explains how others can reach the server, including port forwarding.

## v0.1 (2026-12-25)

- First version: Holdfast, a game by the rules of DVONN, against the computer, on the same screen or online,
  with clues that show where a piece can move.
