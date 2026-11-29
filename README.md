[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/phothan26/makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/phothan26/makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# TOPPLE TOWN — build it, break it

A complete, original 2D physics sandbox for [make.fun's best-physics-sandbox-game-20261129-0300 bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) ($100 in USDC). Build anything from balls, boxes, planks, wheels, springs, bombs and fans, then knock it down — with a physics engine written from scratch, no library, no network, no build step.

## Run it

Open `game/index.html` in a desktop browser (or `node serve.ts`, then http://localhost:8080). Plain HTML, canvas 2D and vanilla JavaScript. Sounds are synthesized with WebAudio — no audio files.

## Play

- **1–8** — pick a part: Ball, Wood Box, Steel Box, Plank, Wheel, Spring, Bomb, Fan
- **Click** — spawn the part (drag to throw it); **G** — grab and drag/throw a body; **X** — delete; **S** — spring tool (click two bodies to link them); **right-click** — delete a body
- **Q / E or mouse wheel** — rotate the ghost; **Space** — pause; **Tab** — next challenge; **M** — mute; **C** — clear; **H** — help

## The physics

A custom engine: circles and oriented boxes, SAT box–box contacts with face
clipping, circle–box and circle–circle contacts, sequential impulses with
friction, restitution, springs, fans, bombs and sleep. Resting stacks fall
asleep so towers stand quietly until you mean to knock them down — a hit
wakes exactly the bodies it touches and the collapse cascades through the
structure. Bodies that fall in the river are gone for good.

## Challenges

- **Free Play** — a tower, a cart and loose balls to start from; build anything.
- **Bridge the Gap** — span the river with planks so the steel ball rolls into the flag.
- **Topple the Tower** — knock the tower down. 3 bombs, 3 balls; 5 blocks must fall. Aim high, or bomb the base.
- **Roll Home** — get the ball from its shelf into the basket.

Win a challenge for +1000 points, confetti and a chime. Score and parts count show in the top bar.

## Screenshots

`cover.jpg` — the bridge mid-crossing. `collapse.jpg` — the tower mid-explosion.
`vehicle.jpg` — the sprung cart mid-flight. `challenge.jpg` — the bridge complete.
Each is a real render of the game's own code (`?shot=<name>&seed=7`), staged by
`game/src/shots.js` and listed in `shots.json`.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `game/` — the playable game as static files (`index.html`, `src/*.js`).
- `screenshots/` — the four entry screenshots.
- `vendor/makefun-game.ts` — copied from the kit unchanged.
- `serve.ts` — a tiny static server for local play.
