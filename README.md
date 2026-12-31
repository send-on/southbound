# Southbound

A last-one-standing battle royale, and a free-roam cruise, aboard the (fictional) expedition yacht *Solenne* in Antarctica. It runs in the browser on computers and phones.

## Two ways to play

**Battle royale.** Parachute onto the ship with 19 computer-controlled rivals, find weapons, and outlast everyone while a whiteout closes in five stages. A match takes about four minutes. Supply crates come down by parachute, gold arrows lead to safety, rope nets get you out of the sea, and rivals start gentle and toughen up as you win.

**Free roam.** Walk every deck, from the casino, nightclub and restaurant to the cabins, spa and marina. Start a fight and guests run, hide or hit back, and security comes after you. The cruise is still there too: take the helm, drive a Zodiac to the penguin beach, do the polar plunge, photograph wildlife. The purser has odd jobs that pay.

**The other passengers.** Emperor penguins walk the decks in single file, and a polar bear prowls between them. Penguins can't be hurt; they slide off on their bellies. The bear stands up as a warning, and charges if you stay.

## Controls

| | Keyboard and mouse | Touch |
|---|---|---|
| Move, run | W A S D, shift | touch anywhere low on the left, push all the way to run |
| Look | click to lock the pointer, then move | drag |
| Punch, fire | left click | red button |
| Aim, block | right click | sight button |
| Jump, crouch | space, C | arrow buttons |
| Reload, drink cocoa | R, H | round buttons |
| Weapons | 1, 2, 3 or the wheel | tap the weapon |
| Use | E | tap the prompt |
| Camera, deck plan, log, sky, drift, settings | F, M, J, T, V, O | top right |

## Running it

```sh
npm install
npm run dev      # local server
npm run build    # production build in dist/
npm run bake     # regenerate public/world.pack (about 20 seconds)
```

Picture quality is Performance, Balanced, High or Ultra (`?q=performance` and so on forces one). `src/gfx/settings.js` holds every preset, the live switches and the governor that eases the picture when frames run slow. `?safe=1` to `4` forces the simpler drawing paths used when a device shows a black picture.

## How it is made

Everything is procedural and original to this project: there are no downloaded models, textures or recordings.

- `tools/` bakes the terrain (ridged noise, droplet erosion, frost slump) and sculpts the icebergs, animals and people as signed distance fields
- `src/gfx/` is the renderer: atmospheric scattering, ray-marched clouds and aurora, a wave-spectrum ocean with planar reflections, refraction and interactive wakes, volumetric light shafts, bloom and film grading
- Light: one low sun with two soft shadow maps (sharp near you, wide around the ship), contact shade from the depth buffer, edge light, and up to four practical lamps near the camera
- Materials: `src/gfx/surface.js` paints eight small tileable surfaces in code (wood, brushed metal, cloth, welded plate, rubber, leather, marble, tread) with matching relief and polish; the hull and wet decks add a lacquer layer where the device can afford it
- Feel: `src/world/extras.js` has the floating markers, ice chips, drifting ice crystals and the far mountain ranges
- The heavier parts are switched by picture quality in `src/gfx/quality.js`, and a governor lowers resolution when frames get slow
- `src/world/` holds the ship, ice, wildlife, landing site and daylight
- `src/game/` holds the modes, controls, photography, sound and interface. The sound is synthesised live with Web Audio

Built with [three.js](https://threejs.org) (MIT). Typefaces: Marcellus and Jost (SIL Open Font License 1.1).

## Old copies in browsers

The page and `version.json` are never stored, and scripts are checked with the server each time. `world.pack` is requested under a fingerprint of its contents and verified after download, so new code never runs with an old world. If loading still fails, `heal()` in `index.html` reopens a fresh page (at most twice), and `public/stale.js` answers for scripts that no longer exist.
