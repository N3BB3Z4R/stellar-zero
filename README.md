<p align="center"><a href="https://n3bb3z4r.github.io/stellar-zero/"><img src="docs/hero.jpg" alt="The ship races along a track hung over a sea of clouds while raiders open fire" width="100%"></a></p>

<h1 align="center">Stellar Zero</h1>

<p align="center"><b>Outrun a machine that eats the road. 800 km/h, 21 impossible tracks, in your browser.</b></p>

<p align="center">
  <a href="https://n3bb3z4r.github.io/stellar-zero/"><b>▶ Play it now</b></a> &nbsp;·&nbsp;
  <a href="#how-to-fly">How to fly</a> &nbsp;·&nbsp;
  <a href="#the-seven-worlds">Worlds</a> &nbsp;·&nbsp;
  <a href="#under-the-hood">Under the hood</a> &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
</p>

<p align="center">
  <a href="https://github.com/N3BB3Z4R/stellar-zero/actions/workflows/pages.yml"><img src="https://github.com/N3BB3Z4R/stellar-zero/actions/workflows/pages.yml/badge.svg" alt="Deploy status"></a>
</p>

You fly a ship welded together from scrap, on roads hung over nothing. Behind you comes the **Harvester**, a rolling fortress that chews up the track as it goes. Drop below 250 km/h and it starts closing in; stay there and it swallows you. Around you, gangs of raiders dive, shoot, crash and burn. Ahead, there is always a gap that looks too wide.

<p align="center"><img src="docs/harvester.jpg" alt="Too slow: the Harvester's teeth close over the ship" width="80%"></p>

Stellar Zero is a speed-and-jump arcade game built with **WebGPU** and [three.js](https://threejs.org). It is inspired by *SkyRoads* and the other void racers of the nineties, with its own ship, tracks, worlds, physics, music and sound. There is nothing to install.

## Play

**[n3bb3z4r.github.io/stellar-zero](https://n3bb3z4r.github.io/stellar-zero/)** always runs the latest version in this repository.

You need a recent desktop browser with WebGPU (Chrome, Edge or Firefox) and, ideally, a dedicated graphics card. The first visit downloads the models, skies and textures and compiles the shaders, so give it a moment: after that, the next level is prepared while you are still in the menu. If your machine struggles, pick a lower preset in *Settings → Graphics*; all four play exactly the same.

| Action | Keyboard | Gamepad |
|---|---|---|
| Steer | ← → or A D | Left stick or D-pad |
| Throttle up and down | ↑ ↓ or W S | Left stick or D-pad |
| Jump and bounce | Space | A or B |
| Turbo | Shift | Right trigger or bumper |
| Restart | R | Y |
| Pause | Esc or P | Start |

Keys can be remapped. The game starts in English; switch to Spanish in *Settings*. Your settings, best times, medals and ghosts are kept in your browser (`localStorage`): nothing leaves your computer, and they are still there next time.

## How to fly

**The bounce is everything.** When you land, the ship does a little hop. Press jump *during the hop*: the closer to the top, the higher you fly. Get it right again and again and you barely touch the road.

**Your line is locked at takeoff.** You can hardly steer in the air, so a diagonal jump keeps going diagonally until you land and correct it. Every contact is two decisions: when to jump and where to go.

**Slow is not safe.** Fuel drains with time, not distance. Crawl and the tank runs dry; go flat out and you save fuel, but every gap and tunnel gets tighter.

**Read the road.** Light arrows launch you. Red rubber kills your speed and your bounce. Ice drifts, magnets hold you down, cracked slabs drop. Yellow and black arrows mean *jump, there is a higher deck*; red and white means *go around*.

**Take the shortcuts.** A drone with a green panel marks a ramp to a faster, higher route. Miss it and you drop back onto the road. Three stripes on the panel mean you must bring your own speed.

**Beat yourself.** Your best run races next to you as a ghost. Each track has bronze, silver and gold times, worked out from what that track demands.

<p align="center"><img src="docs/forge.jpg" alt="Star Forge: molten metal pours on both sides of the track" width="49%"> <img src="docs/city.jpg" alt="Storm City: explosions between neon towers" width="49%"></p>

## The Escape

Three lives, one more for every map you finish (up to five), and a Harvester in a hurry: a bite costs you a shield, and with no shield left, a life. Take the **quick route**, one random map from each world, in about 10 minutes, or the **full route**, all 21 back to back, in about 35. Each keeps its own best run.

After each map you stop at the workshop and choose one of three upgrades. There are twenty, among them a heat lance, a rotary cannon, arc lightning, escort drones, a battering ram, a second jump and a warp that takes you through walls. You can see each one bolted onto the ship, and all of them are gone when the run ends. Twelve are there from the start, and the medals you win on the single tracks unlock the other eight.

<p align="center"><img src="docs/workshop.jpg" alt="The workshop: choose one of three upgrades" width="80%"></p>

Your best times and ghosts belong to the 21 single tracks. Upgrades never touch them, so a record is always a fair one.

## The seven worlds

Three tracks each. Gravity and weather change from world to world, and every track has one very big moment halfway through.

| | World | What happens there |
|---|---|---|
| 1 | **Cloud Reef** | Coral islands over a pink sea of clouds, and a leviathan passing between them |
| 2 | **Frozen Shipyard** | Beached hulls, swinging cranes and a battleship that breaks loose with an avalanche behind it |
| 3 | **The Fallen Mountain** | Ruins, waterfalls and a colossus waking up |
| 4 | **Asteroid Belt** | Low gravity, a broken moon and rocks that fly into place under you |
| 5 | **Star Forge** | Presses, molten metal and a captive star |
| 6 | **Storm City** | Rain, neon and a skyscraper that topples until its face becomes your road |
| 7 | **Horizon** | A tunnel of water under a black hole |

<p align="center"><img src="docs/shipyard.jpg" alt="Frozen Shipyard: a hull turned into a tunnel" width="49%"> <img src="docs/mountain.jpg" alt="The Fallen Mountain: stone guardians over a flooded gorge" width="49%">
<img src="docs/belt.jpg" alt="Asteroid Belt: a cracked moon and a ringed planet" width="49%"> <img src="docs/horizon.jpg" alt="Horizon: the last world" width="49%"></p>

## Under the hood

- **WebGPU from end to end.** The renderer is three.js with materials, particles and post-processing written in TSL: temporal upscaling, cascaded shadows, light shafts, motion blur, rain on the lens and optional frame generation.
- **No hitches by design.** Every shader a level can need is compiled before the green light. A tool counts the ones that arrive late, and the count has to be zero.
- **Real fire.** The explosions are fluid simulations made in Blender, baked with their lighting and temperature, and relit in the game.
- **The same race every time.** The simulation runs at a fixed 120 steps per second and never depends on the frame rate. Enemies only read it: they cannot cost you time.
- **A cockpit of glass and wire.** Nixie digits for speed, one vacuum tube for every eighth of fuel, a magic-eye tube that closes on the perfect moment to bounce, an oscilloscope on the engine and a cathode-ray rear view. Sunlight and explosions reach the metal from the side they come from, and hard hits crack the glass.
- **A robot plays every level.** The test pilot finds a route through all 21 tracks and flies them with human-sized errors of up to 60 ms, so every jump is one a person can make.
- **Modelled in code.** The ship, the raiders and the scenery come out of Blender scripts kept in this repository.
- **An engine you can hear working.** The exhaust note is synthesised live from combustion pulses, in WebAssembly, as you open the throttle. Music and explosions are generated too: there is not one recorded sound.

## Run it locally

You need [Node](https://nodejs.org) 22.18 or newer.

```bash
git clone https://github.com/N3BB3Z4R/stellar-zero.git
cd stellar-zero
npm install
npm run dev        # http://localhost:5180
```

| Command | What it does |
|---|---|
| `npm run build` | Builds the static site into `dist/` |
| `npm test` | Tests physics, tracks, shortcuts, medals and The Escape |
| `npm run bot` | Sends the test pilot through all 21 tracks |
| `node tools/shots/real.ts 7 990,1160` | Screenshots of level 7 at those metres, with the autopilot flying |
| `node tools/shots/tarde.ts 7` | Checks that no shader is compiled mid-race |

Useful URL parameters: `?nivel=7` jumps to a level (0 to 20), `&auto=80` hands it to the autopilot, `&lang=en` or `&lang=es` sets the language. The code and its comments are in Spanish.

```
src/levels   the 21 tracks, written as code
src/sim      physics, 120 steps per second, no rendering
src/render   materials, lighting, worlds, post-processing
src/fx       raiders, the Harvester, explosions, particles
src/run      The Escape
src/audio    engine, music and effects
src/ui       menus, cockpit, both languages
tools        test pilot, screenshot tools, Blender scripts
```

Every push to `main` is tested, built and published by [GitHub Actions](.github/workflows/pages.yml).

## Credits

Textures come from [ambientCG](https://ambientcg.com) and [Poly Haven](https://polyhaven.com), skies from Poly Haven, and the star map from NASA's Scientific Visualization Studio with ESA/Gaia data. The engine sound builds on [firing-order](https://github.com/Meenic/firing-order) by Meenic. Authors, links and licences are in [CREDITS.md](CREDITS.md).

*SkyRoads* was made by Bluemoon Interactive. This project is not affiliated with them and uses none of their code or assets.
