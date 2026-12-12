# Grand Theft Auto VI — 3DS Build

A small, fan-made open-world GTA VI tribute built as a dual-screen **3DS-style** web game. Top screen is the game. Bottom screen is the GTA VI logo with a live performance panel.

## Play

**https://grand-theft-auto-vi-3ds-build-tc2otf.freebuff.site**

## Scan the QR code

![QR code for the game](https://grand-theft-auto-vi-3ds-build-tc2otf.freebuff.site/qr.png)

Scan it with a phone, or open it with the **Nintendo 3DS camera**. It opens the game in a browser.

> **Important:** this is an HTML5 build, not a `.cia` or `.3dsx` file. FBI can only install those formats, so this build **cannot** be installed with FBI. It runs in a browser.

The QR image is also served at `https://grand-theft-auto-vi-3ds-build-tc2otf.freebuff.site/qr.png`.

## What is in this build

- **Top screen:** playable top-down Leonida — Vice City, Port Gellhorn, Mt. Kalaga, Grassrivers and the Leonida Keys.
- **Bottom screen:** GTA VI logo art with a live panel: CPU, GPU (canvas pass), FPS, frame time, ping, draw calls, object count, RAM, battery.
- **C-Stick:** aim. Every other shell button works: D-pad, A/B/X/Y, L/R, Start, Select, and touch.
- **Sound effects:** synthesised with WebAudio — gunshots, engine, siren, footsteps, pickups, mission sting. No audio files.
- **Story:** a condensed six-mission story with Jason and Lucia, from the Keys to the airport. Chapters 3–5 are deliberately cut, and the game jumps straight to the finale.
- **Wanted system, traffic, peds, police, health, armour, cash, radar, full map.**

## Controls

| Action | Keyboard | 3DS |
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

## Run locally

Serve the folder with any static server, for example:

```
python3 -m http.server 3000
```

Then open `http://localhost:3000`.

## Notes

- Made for the **New 3DS** control layout. The C-Stick is used to aim.
- A fan tribute. Not affiliated with Rockstar Games or Nintendo. No Rockstar assets are included. All art, the map and the sound are generated in code.
- GTA VI is a trademark of Take-Two Interactive.
