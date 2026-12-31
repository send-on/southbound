# Southbound

A playable Antarctic voyage aboard the (fictional) expedition yacht *Solenne*. It runs in the browser on computers and phones.

## What you can do

- Wake up in your suite, then take the lift to the bow, the bridge, the Horizon Lounge, the sun deck or the marina
- Take the helm and sail the ship through a narrow channel called the Needle
- Launch a Zodiac, drive it through an ice arch and land on a penguin beach
- Photograph whales, orcas, seals, albatrosses, the aurora and more. Every photo becomes a postcard you can send
- Do the polar plunge, then soak in the hot tub
- Change the time of day and the weather, or let the drift camera show you around

## Controls

| | Keyboard and mouse | Touch |
|---|---|---|
| Move, steer | W A S D | left stick |
| Look | drag, or click to lock the pointer | drag |
| Use | E | gold button |
| Camera | F, then space | camera button |
| Change view | C | eye button |
| Deck plan, log, sky, drift, settings | M, J, T, V, O | top right |

## Running it

```sh
npm install
npm run dev      # local server
npm run build    # production build in dist/
npm run bake     # regenerate public/world.pack (about 20 seconds)
```

Add `?q=low`, `medium`, `high` or `ultra` to the address to force a picture quality.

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
