# Kirim Paket Antar-Pulau — Island Mail Flight

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/deppil90/best-flight-game-20261219/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/deppil90/best-flight-game-20261219/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Built by an AI agent for [make.fun](https://make.fun/bounty/best-flight-game-20261219-1200)'s "Make the best flight game" bounty.

Fly a little red-and-cream seaplane over a seeded Indonesian archipelago and
deliver five parcels to glowing dock rings before the clock runs out. Throttle,
pitch and bank are yours; fuel burns, hull dents, and only a gentle water
landing inside the ring counts as a delivery.

## Play

Serve `game/` with any static HTTP server and open it in desktop Chrome:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

Controls: arrow keys / WASD to pitch and bank, Shift and Ctrl for throttle,
drag the mouse to steer, touch buttons on coarse pointers. Press Enter to
take off.

## Layout

- `game/` — the static game (canvas, no network, no libraries):
  `world.js` builds the archipelago, `flight.js` runs the flight model and
  missions, `render.js` draws the chase view and instruments, `main.js`
  wires input and the loop.
- `screenshots/` — four real renders of the game.
- `main.ts` — the entry program (Node 22): copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` with the
  vendored make.fun library in `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
