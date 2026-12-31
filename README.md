<p align="center"><a href="https://n3bb3z4r.github.io/stellar-zero/"><img src="docs/hero.jpg" alt="The ship races down the back of a leviathan, between its giant ribs, high above the clouds" width="100%"></a></p>

<h1 align="center">Stellar Zero</h1>

<p align="center"><b>Outrun a machine that eats the road. 800 km/h over impossible tracks, in your browser.</b></p>

<p align="center">
  <a href="https://n3bb3z4r.github.io/stellar-zero/"><b>▶ Play it now</b></a> &nbsp;·&nbsp;
  <a href="#how-to-fly">How to fly</a> &nbsp;·&nbsp;
  <a href="#the-warlords">Warlords</a> &nbsp;·&nbsp;
  <a href="#the-escape">The Escape</a> &nbsp;·&nbsp;
  <a href="#the-worlds">Worlds</a> &nbsp;·&nbsp;
  <a href="#under-the-hood">Under the hood</a> &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
</p>

<p align="center">
  <a href="https://github.com/N3BB3Z4R/stellar-zero/actions/workflows/pages.yml"><img src="https://github.com/N3BB3Z4R/stellar-zero/actions/workflows/pages.yml/badge.svg" alt="Deploy status"></a>
</p>

<p align="center"><a href="https://n3bb3z4r.github.io/stellar-zero/"><img src="docs/gameplay.webp" alt="Eleven seconds of play: a dogfight while the flood breaks on both sides of the road, a vault of lava, a tunnel inside an avalanche and a wave that folds over the city" width="80%"></a></p>

You fly a ship welded together from scrap, on roads hung over nothing. Behind you comes the **Harvester**, a rolling fortress that chews up the track as it goes. Drop below 250 km/h and it starts closing in; stay there and it swallows you. Around you, gangs of raiders dive, shoot, crash and burn. Ahead, there is always a gap that looks too wide.

<p align="center"><img src="docs/harvester.jpg" alt="Too slow: the Harvester's teeth close over the ship" width="80%"></p>

Stellar Zero is a speed-and-jump arcade game built with **WebGPU** and [three.js](https://threejs.org). It has its own ship, tracks, worlds, physics, music and sound, and there is nothing to install.

It is, above all, a humble fan tribute to **SkyRoads** and **Trials Fusion**. It also owes a lot to *Star Wars Episode I: Racer* and the new *Star Wars: Galactic Racer*, *TrackMania Nations Forever*, *F-Zero*, *Wipeout* and *Extreme-G*.

## Play

**[n3bb3z4r.github.io/stellar-zero](https://n3bb3z4r.github.io/stellar-zero/)** always runs the latest version in this repository.

Play it with a keyboard, a **gamepad** or your **thumbs**. You need a recent browser with WebGPU (Chrome, Edge or Firefox) and, ideally, a dedicated graphics card. A recent phone works too, held sideways and in Chrome: it starts on *Mobile*, a preset of its own with a much lighter picture, and you can raise it if yours has power to spare. The first visit downloads the models, skies and textures and compiles the shaders, so give it a moment: after that, the next level is prepared while you are still in the menu. If your machine struggles, pick a lower preset in *Settings → Graphics*; they all play exactly the same.

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Steer | ← → or A D | Left stick or D-pad | Left thumb: slide sideways |
| Throttle up and down | ↑ ↓ or W S | Left stick or D-pad | Left thumb: slide up or down |
| Jump and bounce | Space | A or B | Right half of the screen |
| Turbo (burns fuel six times faster) | Shift | Right trigger or bumper | TURBO: one tap on, one tap off |
| Warp (in The Escape, once you fit one) | E or F | X, or left trigger or bumper | WARP |
| Restart | R | Y | From the pause menu |
| Pause | Esc or P | Start | Button at the top right |

Every run starts from a standstill: the clock waits until you throttle up. Your guns fire themselves: you do the flying. Plug in or pair a gamepad and press any button: the game picks it up and names its buttons the way your controller does (Xbox, PlayStation or Nintendo). Keys and gamepad buttons can be remapped in *Settings → Controls*. The game starts in English; switch to Spanish in *Settings*. Your settings, best times, medals and ghosts are kept in your browser (`localStorage`): nothing leaves your device, and they are still there next time.

Finishing a map opens the next one. In a hurry? *Settings → Assists → Unlock every map* opens them all.

## How to fly

**The bounce is everything.** When you land, the ship does a little hop. Press jump *during the hop*: the closer to the top, the higher you fly. Get it right again and again and you barely touch the road.

**Your line is locked at takeoff.** You can hardly steer in the air, so a diagonal jump keeps going diagonally until you land and correct it. Every contact is two decisions: when to jump and where to go.

**Tap or hold.** A tap is a short hop, a long press is a full jump. Where the track rolls, a crest throws you into the air at speed, and landing downhill gives that speed back.

**Slow is not safe.** Fuel drains with time, not distance. Crawl and the tank runs dry; go flat out and you save fuel, but every gap and tunnel gets tighter.

**Read the road.** Light arrows launch you. Red rubber and turquoise water kill your speed and your bounce. Ice drifts, magnets hold you down, cracked slabs drop, blue strips recharge your shield. A white edge at the top of a rise means *you are about to take off*. Yellow and black arrows mean *jump, there is a higher deck*; red and white means *go around*.

**Watch the floor.** Raiders warn before they hit: the road ahead turns orange, then red. Stripes along it, change lane; bars across it, jump. A hit rips one of the four shield plates off your hull, and you can see which.

**Fall, retry, repeat.** There is no limit on falls: you are back at the last gate in under a second, with the clock still running. Lost time is the whole penalty.

**Then make it harder.** Finish a track and *Rush* opens on it: full speed and tougher enemies. Finish that and you get *Three Lives*, where the third fall sends you back to the start line; clear Rush without falling once and you have earned both. Each one leaves its mark on that track's badge: the metal of your medal, flames, a skull, and wings for any run without a single fall.

**Take the shortcuts.** A drone with a green panel marks a ramp to a faster, higher route. Miss it and you drop back onto the road. Three stripes on the panel mean you must bring your own speed.

**Beat yourself, then your friends.** Your best run races next to you as a ghost. Each track has bronze, silver and gold times, worked out from what that track demands. When a run makes you proud, *Challenge* puts it in a link: whoever opens it races your ghost, with no account and no server involved.

<p align="center"><img src="docs/forge.jpg" alt="Star Forge: a running firefight between two fields of lava" width="49%"> <img src="docs/city.jpg" alt="Storm City: a wall of water folds over the road" width="49%"></p>

## The warlords

Every world ends in a duel at full speed against the warlord who runs it: the Coral Queen, Icejaw, Don Blackout, Captain Undertow, King Toll, Granny Blizzard and eight more. Dodge what they throw, grab the glowing cores to charge your guns, and use the place against them: drop the arch, the ladle or the whole skyscraper on their heads.

Beat one and you keep their weapon. It is bolted to your ship and fires by itself on every track, and the next warlord who carries the same kind makes it bigger. They clear raiders out of your way; they never touch your time, and warlords shrug them off.

Win and you tear off a piece of their machine. It hangs from a chain behind your ship for as long as you like.

<p align="center"><img src="docs/warlord.jpg" alt="A duel at full speed against Machete Joe, the warlord of the jungle" width="80%"></p>

## The Escape

Three lives, one more for every safe exit (up to five), and a Harvester in a hurry: a bite costs you a quarter of your shield and, with no shield left, a life. Take the **quick route**, seven maps from seven worlds, different every time, or the **whole journey**, every map back to back, which you can leave at any workshop and pick up another day. Each keeps its own best run.

The ship grows as you go. Wrecks spill **scrap** that flies to you, and when the bar fills, one of your parts is welded a size bigger in the middle of the race. **Gates** hang two parts over the road, and you keep the one you fly through. In the **workshop** between maps you pick one of three, each from a different family: **weapon**, **hull**, **engine**, or **wings and skids**. There are twenty parts, among them a heat lance, a rotary cannon, arc lightning, escort drones, a battering ram and a warp that takes you through walls. Twelve of them grow in three sizes, you can see every one of them bolted onto the ship, and the heavy ones shorten your jumps. Two maxed parts can fuse into something worse. You start with half of them: medals open the rest, and three have to be taken from their warlords.

Each finish has two exits. Left is safe and gives you a life. Right is hard: a double card, and a meaner map.

**Today's run** is the same for everyone, all day, everywhere.

<p align="center"><img src="docs/workshop.jpg" alt="The workshop: choose one of three upgrades" width="80%"></p>

Your best times and ghosts belong to the single tracks. Upgrades never touch them, so a record is always a fair one.

## The worlds

Three tracks each. Gravity, weather and light change from world to world, and every track has one very big moment halfway through.

<p align="center"><img src="docs/levels.jpg" alt="The level select screen: the three tracks of Storm City with their best times and medals, and a strip along the bottom with every world, its insignia and how far the ship has got" width="100%"></p>

The strip along the bottom is the whole journey, in order, with the insignia you have earned on each track: chevrons for the Run medal, flames for Rush, the skull for Three Lives, wings for a run without a fall and laurels for having it all. The ship marks how far you have got. The Harvester is never far behind.

| | World | What happens there |
|---|---|---|
| 1 | **Cloud Reef** | Coral islands over a pink sea of clouds, and a leviathan passing between them |
| 2 | **Frozen Shipyard** | Beached hulls, swinging cranes and a battleship that breaks loose with an avalanche behind it |
| 3 | **The Fallen Mountain** | Ruins, waterfalls and a colossus waking up |
| 4 | **Colossal Jungle** | Branches as wide as motorways, a hollow trunk full of honey and a snake longer than the track |
| 5 | **Asteroid Belt** | Low gravity, a broken moon and rocks that fly into place under you |
| 6 | **Star Forge** | Presses, molten metal and a captive star |
| 7 | **White Forest** | Fresh snow that keeps every trail, black ice with something moving under it, and an avalanche |
| 8 | **Storm City** | Rain, neon and a skyscraper that topples until its face becomes your road |
| 9 | **Lunar Surface** | One-sixth gravity, craters that throw you over the rim and the Earth watching |
| 10 | **Horizon** | A track coiled around a planet, under a black hole |
| 11 | **The Descent** | Downhill along a dam that is bursting at your back |
| 12 | **Groundswell** | The road is a rolling sea: jump on the crest and fly twice as far |
| 13 | **The Convoy** | From truck to truck at full speed, across salt flats, a mountain pass and a dust storm |
| 14 | **The Gullet** | Inside the machine, where floor, walls and ceiling are all track |

<p align="center"><img src="docs/shipyard.jpg" alt="Frozen Shipyard: a hull turned into a tunnel" width="49%"> <img src="docs/jungle.jpg" alt="Colossal Jungle: the road runs along the back of a giant feathered serpent" width="49%">
<img src="docs/forest.jpg" alt="White Forest: an ambush on the ice, with the frozen castle ahead" width="49%"> <img src="docs/moon.jpg" alt="Lunar Surface: raiders blow up in silence with the Earth ahead" width="49%">
<img src="docs/swell.jpg" alt="Groundswell: racing through the barrel of a giant wave" width="49%"> <img src="docs/convoy.jpg" alt="The Convoy: raiders blow up beside the road trains at sunset" width="49%"></p>

## Under the hood

- **WebGPU from end to end.** The renderer is three.js with materials, particles and post-processing written in TSL: temporal upscaling, cascaded shadows, light shafts, motion blur, rain on the lens and optional frame generation.
- **No hitches by design.** Every shader a level can need is compiled before the green light. A tool counts the ones that arrive late, and the count has to be zero.
- **Snow that remembers.** Every ship, yours or theirs, ploughs its own trail, and it stays there. The ice next to it is scratched, blue and see-through.
- **Real fire.** The explosions are fluid simulations made in Blender, baked with their lighting and temperature, and relit in the game.
- **The same race every time.** The simulation runs at a fixed 120 steps per second and never depends on the frame rate. Enemies only read it: they can hurt you, but they never change your speed or your clock.
- **A cockpit of glass and wire.** Nixie digits for speed, one vacuum tube for every eighth of fuel, a magic-eye tube that closes on the perfect moment to bounce, an oscilloscope on the engine and a cathode-ray rear view. Sunlight and explosions reach the metal from the side they come from, and hard hits crack the glass.
- **A robot plays every level.** The test pilot finds a route through every track, both cruising and flat out, then flies them with human-sized errors, thousands of times, to find the metre where people would fall. That is how the gaps are tuned.
- **Modelled in code.** The ship, the raiders, the warlords and the scenery come out of Blender scripts kept in this repository.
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
| `node tools/bot/medidor.ts w9l1 --tanteo 1` | Sends the test pilot through one track and lists what is too easy, too hard or too dull |
| `node tools/shots/puntos.ts "9:990,1160" --port 5180` | Screenshots of level 9 at those metres, with the autopilot flying |
| `node tools/shots/tarde.ts 7` | Checks that no shader is compiled mid-race |

Useful URL parameters: `?nivel=7` jumps to a level, `&auto=80` hands it to the autopilot, `&lang=en` or `&lang=es` sets the language. The code and its comments are in Spanish.

When the game runs on `localhost` or your own network, the level screen has a switch at the bottom left: *Normal progress* or *All open*. It opens every track without touching your times or medals, and you can switch back at any moment.

```
src/levels    the tracks, written as code
src/decorado  what stands around each of them
src/sim       physics, 120 steps per second, no rendering
src/render    materials, lighting, worlds, post-processing
src/fx        raiders, warlords, the Harvester, explosions, particles
src/run       The Escape
src/audio     engine, music and effects
src/ui        menus, cockpit, both languages
tools         test pilot, screenshot tools, Blender scripts
```

Every push to `main` is tested, built and published by [GitHub Actions](.github/workflows/pages.yml).

## Credits

Textures come from [ambientCG](https://ambientcg.com) and [Poly Haven](https://polyhaven.com), skies from Poly Haven, and the star map from NASA's Scientific Visualization Studio with ESA/Gaia data. The engine sound builds on [firing-order](https://github.com/Meenic/firing-order) by Meenic. Authors, links and licences are in [CREDITS.md](CREDITS.md).

*SkyRoads* was made by Bluemoon Interactive. This project is not affiliated with them, nor with the makers of any other game named here, and uses none of their code or assets.
