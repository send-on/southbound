# Southbound

A last-one-standing battle royale, and a free-roam cruise, aboard the (fictional) expedition yacht *Solenne* in Antarctica. It runs in the browser on computers and phones.

## Ways to play

**Battle royale.** Parachute onto the ship with 19 computer-controlled rivals, find weapons, and outlast everyone while a whiteout closes in five stages. A match takes about four minutes. Supply crates come down by parachute, gold arrows lead to safety, rope nets get you out of the sea, and rivals start gentle and toughen up as you win.

**With friends.** Press Play with friends, send the link, and up to six people drop onto the same ship, against each other or on the same side. Computer rivals take the other places, and one fills in for anybody who drops out.

**Every match has one surprise**, such as an iceberg that tilts the ship, a blackout, or the casino safe standing open. The first time you are knocked out early you wake in the medical bay with a flare gun and twenty seconds to get back in.

**Free roam.** Walk every deck, from the casino, nightclub and restaurant to the cabins, spa and marina. Start a fight and guests run, hide or hit back, and security comes after you. The cruise is still there too: take the helm, drive a Zodiac to the penguin beach, do the polar plunge, photograph wildlife. The purser has odd jobs that pay.

**The casino job.** In free roam, wait for the gold button, or press Drop the casino job in settings to walk away from it. Five missions run one into the next: meet a crew, lift a keycard from the chief of security, cut the lights, open the safe in the dark, and get away by Zodiac with two security boats behind you. Gold light on the floor shows what a guard can see. The mission you reached is kept on the device. Each missed try makes the getaway a little easier.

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

## Playing online

The match runs on a small server, one room per match, on Cloudflare (`server/`, `wrangler.jsonc`). It plays the same `src/action/sim.js` as solo play, so the rules only live in one place. Playing alone never needs it.

- Each phone moves its own player at once and says what it hit; the server runs the rivals, damage, loot, storm and surprises, and sends small updates fifteen times a second (`src/net/`).
- Every push to `main` puts both halves live: Vercel builds the game, Cloudflare builds the server. They play together only when `server/version.mjs` gives the same code for both. If one half is a minute behind, the game reloads itself once and otherwise says so.
- Keep `sim.js`, `body.js`, `arms.js`, `wild.js`, `areas.js`, `chance.js`, `twists.js` and `world.js` in `src/action/` free of drawing and page code, because the server runs them. `node server/bake.mjs` writes down the shape of the ship for it.
- `npm run test:online` plays a whole match with pretend phones on a slow line. Its options are people, lag, jitter, `solo` or `team`, drop-outs and a seed.
- `?netcheck` on the live address opens a real room with two pretend phones and reports how the server keeps up. It needs no 3D picture.
- Free plan, per day for the whole account: about 28 room-hours, and 100,000 requests at twenty messages each. A phone sends about eleven messages a second, so four friends get about 11 hours of play a day and six about 7. Rooms close by themselves when empty.

## The casino job

`src/action/heist.js` holds the rules (missions, guards, the dial) and draws nothing; `Stage.plot()` in `src/action/stage.js` turns its events into words and sound, and `src/game/chase.js` runs the two boats. `begin(0)` to `begin(4)` start a mission. Each knockout or capture raises `tries`, which softens the last chase and slows the boats.

## Old copies in browsers

The page and `version.json` are never stored, and scripts are checked with the server each time. `world.pack` is requested under a fingerprint of its contents and verified after download, so new code never runs with an old world. If loading still fails, `heal()` in `index.html` reopens a fresh page (at most twice), and `public/stale.js` answers for scripts that no longer exist.
