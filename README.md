# Bramble & Bloom — a year in the garden

A complete gardening game that runs in a desktop browser from static files,
no network, keyboard and mouse. Plant seeds, water them, pull the weeds,
harvest the crops, and reach the Harvest Festival at the end of Day 28
with 200 coins earned.

## How it plays

- **Four beds, twenty-four plots.** Click a seed packet, then a plot, to
  plant. The watering can waters one plot per splash; refill it at the pond.
- **Four seasons, seven days each.** Every crop loves one season (grows
  half again as fast there, half as fast elsewhere) — so the choice is
  always *plant now, or wait for the season that rewards it*.
- **Growth you can see:** seed → sprout → growing → almost → ready, with a
  golden ring and a READY tag when a crop can be picked. Harvesting in
  season pays double.
- **Companion planting (the twist):** crops planted next to a friend grow
  half again as fast — peas love carrots, tomatoes love sunflowers,
  pumpkins love lettuce, and the rare moonpetal loves sunflowers too.
  A ♥ marks a good neighbour.
- **Weather, weeds and a bee:** rain waters every bed for free, clouds
  hold the damp, weeds creep in overnight and choke growth until pulled,
  and a bee that finds a sunflower blesses its neighbours.
- **The moonpetal:** a rare silver flower that only truly wakes in winter
  and sells for 20 coins — worth saving a plot for.
- **The festival:** Day 28 ends the year with a score, a star rating, and
  the offer of a new year (press R).

## Controls

- Mouse: click seed packets, tools, plots, the pond, End Day.
- Keys `1–7`: pick a seed. `C`: watering can. `T`: trowel. `Space`: end
  the day. `M`: mute. `R`: new year.

## Files

- `game/index.html` + `game/src/*.js` — the game (canvas, no libraries,
  sounds synthesized with WebAudio, no audio files).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored library.
- `serve.ts` — `node serve.ts`, then open http://localhost:8080.
- `shots.json` — the four screenshots and the `?shot=` states that stage them.
- `game/src/selftest.js` — a headless rules check (`?selftest=1`).

## License

MIT — see LICENSE.
