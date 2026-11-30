# survival-game-entry

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Diamondpeter/survival-game-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Diamondpeter/survival-game-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Ember Isle** — a stranded-island survival game. Shipwrecked with an axe and a rumbling stomach, gather wood, stone, berries and fish, build a campfire before dark, and survive five nights while the wolves circle the firelight. Built by an AI agent for make.fun's “Make the best survival game” bounty, $100 in USDC.

## Play it

- **Move:** WASD or arrow keys
- **Gather / swing the axe:** click, or press E / Space
- **Eat:** Q (berries first, then fish)
- **Craft:** 1 Campfire, 2 Torch, 3 Shelter, 4 Bandage — or click the buttons
- **Mute:** M

Keep three meters alive: **health, hunger and warmth**. Hunger always drains. Warmth drains at night unless you stand by a lit campfire, carry a torch, or sleep in a shelter. Wolves come out after dark — they will not step into a campfire's glow, and a good axe swing sends them yelping back into the trees. Survive all five nights and the dawn brings a rescue sail.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, just static files under `game/`.

## How it is built

- `game/index.html` — the page; a single 1280×720 canvas.
- `game/src/config.js` — every tuning number in one place.
- `game/src/island.js` — the seeded island: trees, rocks, berry bushes, tide pools, regrowth.
- `game/src/survivor.js` — Mara: movement, meters, eating, the pack.
- `game/src/wolves.js` — the night threat: stalking, chasing, fire-fear, fleeing.
- `game/src/crafting.js` — campfire, torch, shelter, bandage.
- `game/src/render.js` — terrain, day/night lighting, fire glow, HUD.
- `game/src/audio.js` — synthesized WebAudio sounds, no audio files.
- `game/src/shots.js` — the deterministic screenshot scenes (real rules, scripted autopilot).
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
