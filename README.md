# Grand Theft Auto VI — 3DS Build

A fan-made GTA VI tribute in two forms: a **real installable `.cia`** for the Nintendo 3DS, and a playable 3DS-style web build.

The `.cia` is compiled on GitHub with devkitPro + makerom by [build-cia.yml](.github/workflows/build-cia.yml). Every push to `3ds/` rebuilds it.

## Install on a 3DS with FBI

**Direct download:** https://wgsgmilo-bit.github.io/gta-vi-3ds-build/gta3ds.cia

Scan this code with FBI:

![QR code for gta3ds.cia](qr.png)

1. Open **FBI** on the 3DS.
2. Choose **Remote Install → Scan QR Code**.
3. Scan the code above (or choose **Remote Install → Receive URLs** and type the link).
4. Install, then start **GTA VI 3DS** from the home menu.

This is unsigned homebrew (test-signed with makerom). It installs through FBI on a 3DS with custom firmware; it is not a Nintendo-signed title.

## The 3DS build (`3ds/`)

A small top-down open-world game in C with libctru and citro2d:

- **Top screen:** the city, the player, cars, pedestrians, police, wanted stars, cash, health, and one mission marker at the pier.
- **Bottom screen:** GTA VI logo, FPS, wanted level, mission count and the C-Stick hint.
- **Controls:** Circle Pad move or steer, **A** enter/exit a car, **B** sprint or shoot, **START** quit.
- **Story:** one mission, then `MISSION PASSED`.

Build output (committed by the workflow):

- `gta3ds.cia` — install with FBI
- `gta3ds.3dsx` — run from the Homebrew Launcher
- `build.log` — full compiler output of the last build

## Play in a browser

**https://wgsgmilo-bit.github.io/gta-vi-3ds-build/**

The browser build is the bigger version: six-mission story, driving, shooting, police, the full Leonida map, sound effects, and the performance panel on the bottom screen.

## Web source

- `index.html` — the 3DS shell and screens
- `styles.css` — shell, screens and panel
- `js/main.js` — boot and input
- `js/game.js` — world, driving, shooting, police, missions, story
- `js/world.js` — the baked Leonida map
- `js/audio.js` — WebAudio sound effects
- `js/perf.js` — bottom logo and performance panel

## What is in the browser build

- **Top screen:** playable top-down Leonida — Vice City, Port Gellhorn, Mt. Kalaga, Grassrivers and the Leonida Keys.
- **Bottom screen:** GTA VI logo with CPU, GPU, FPS, frame time, ping, draw calls, object count and RAM.
- **C-Stick:** aim. D-pad, A/B/X/Y, L/R, Start, Select and touch all work.
- **Sound:** synthesised with WebAudio — gunshots, engine, siren, footsteps, pickups, mission sting.
- **Story:** six missions with Jason and Lucia. Chapters 3–5 are deliberately cut, and the game jumps to the finale.
- Wanted system, traffic, peds, police, health, armour, cash, radar and full map.

## Controls (browser)

| Action | Keyboard | 3DS shell |
| --- | --- | --- |
| Move / steer | WASD or arrows | D-pad / Circle Pad |
| Accelerate | W or Enter | A |
| Brake / sprint | S or Shift | B |
| Enter or exit car | E | Y |
| Switch weapon | Q | X |
| Aim | Mouse or C-Stick | C-Stick |
| Shoot | R or left click | R |
| Map | M | Select |
| Pause | Esc or Enter | Start |

## Run the web build locally

```
python3 -m http.server 3000
```

Then open `http://localhost:3000`.
