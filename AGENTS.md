# Guide for coding agents

Aphrodite Speed (first called Paphos Speed; the repository and the keys of the saved games keep that name, or players would lose their progress) is a 3D driving game on the real map of Paphos, Cyprus. Plain JavaScript modules and three.js 0.170, no framework and no build step for the game itself. This file tells you how to run it, where things are, how to check your work, and what has gone wrong before.

## Rules for contributing

- Never push to `main`. Work on a branch or a fork and open a pull request. Only the owner, @alexenc, approves and merges.
- One subject per pull request. Say what you changed, how you checked it, and what you could not check. For anything visible add a picture from before and after.
- Don't add photos, blueprints, downloaded 3D models, recordings or fonts. Models, textures and sounds here are made by code. If you use a new data source, add its licence to `CREDITS.md`.
- No keys, server addresses or personal data, in files or in commit messages.
- The project has not been tested on real phones or in Safari. If you can test there, say so in the pull request: that is valuable.

## Install and run

You need git and Node.js 22.13 or newer.

```
git clone https://github.com/alexenc/paphos-speed.git
cd paphos-speed
npm start                      # alone: http://localhost:8123/ , nothing to install
```

There is no build step here: change a file and reload the page. three.js and the fonts come from the web.

With multiplayer and public games:

```
cd server
npm ci
npm run build                  # copies the game into server/src, then compiles it to server/dist
npm start                      # http://localhost:8080/
```

After a change in the game run `npm run build` again and restart. Never edit `server/src` or `server/dist`: both are made anew each time. Open two browser windows, press Friends (N) in one, open a game, and join with its code in the other.

## Test

```
npm install                    # in the main folder: Playwright and three.js
npx playwright install chromium
npm start                      # leave it running in one terminal
node tests/challenges.js       # in a second one: the Challenges panel and its buttons, under a minute
```

- Run the scripts from the main folder. They use the server on port 8123 and write pictures to `out/`. `CHROME=/path/to/chrome` uses your own browser.
- `cd server && npm test` checks the relay and the game rooms without a browser.
- On `localhost` the page has `window.game`. `game.stop()` halts the loop, `game.tick(1/60)` moves the world one step, `game.render(.016)` draws one picture. The tests are built on this, so they don't depend on the speed of the computer.
- `tests/gfx.js` keeps one browser open and takes pictures from any place and time of day; its first lines explain it.
- The tests were written for one job each, not as a suite. The first line usually says what a script does and which arguments it takes. Pick the ones for what you changed:

| You changed | Run |
| --- | --- |
| driving, physics | `turn3.js`, `gears.js`, `donut.js`, `routes.js down uni` |
| a car model, `render()` or `camera()` | `rideall.js`, `titles.js` |
| garages and tuning | `garage.js`, `garagefriends.js` |
| multiplayer | `multi.js`, `multirace.js`, `rejoin.js`, and `npm test` in `server/` |
| what is drawn, joined or skipped | `lean.js` |
| buildings, roads, fences | `onroad.js`, `onpavement.js` (through `gfx.js`), `routes.js` for the races that pass there |
| traffic and people | `flow.js` |
| sounds | `sfx.js`, `sndothers.js`, `limit.js` |
| the guests who greet you | `cameos.js` |
| the circuit, cars' numbers, tuning parts | `node test/race.mjs` in `server/`: no honest lap may get a flag |
| usernames and saved games | `node test/accounts.mjs` and `node test/account-game.mjs` in `server/` |
| recorded laps and their replay | `node test/race.mjs` and `node test/replay.mjs` in `server/` |
| panels and start screen | `challenges.js`, `titles.js`, `phone.js` |
| graphics settings on phones | `phoneslow.js` |
| the light level for weak phones | `phonelight.js` |
| panels and gears on phones | `phonefriends.js` |
| the start screen and the buttons on phones | `handset.js` |
| loading screen, pause menu | `menu.js`, `hero.js` |
| how menus open, close and highlight | `motion.js` |
| the touge event at `/touge` | `touge.js`, once more with `phone`, and `node test/touge.mjs` in `server/` |

- Run the scripts that open several players one at a time. Together they run out of memory and report shader errors that aren't real.
- Without a graphics card everything is slow, and frame rates mean nothing. Measure frame rates on a real card, at least 25 seconds after pressing Drive: until then shaders are still being compiled.

## Where things are

Units are metres. x points east, z points south, y up. The front of a car points to -z.

| Files | What |
| --- | --- |
| `main.js` | game loop, controls, cameras, panels, challenges (`CH`) |
| `world.js`, `cells.js` | the map from the JSON files; the city as a few very large meshes |
| `buildings.json`, `roads.json`, `street.json`, `areas.json`, `props.json`, `places.json`, `terrain.json` | the map |
| `kit.js`, `facade.js`, `real.js`, `yards.js` | parts for buildings, the wall shader, what each real building looks like, gardens and doors |
| `custom.js`, `harbour.js`, `bay.js`, `oldtown.js`, `squares.js`, `konia.js`, `neapolis.js`, … | places modelled by hand |
| `early.js`, `town.js`, `land.js`, `three.js` | the houses, put up on another core while the page does the rest: the script that starts it, the worker, what the map needs beforehand, and three.js for modules that run in both |
| `lean.js` | less work for the processor in each picture: which objects are skipped, joined or left where they are |
| `gfx.js`, `post.js`, `sea.js`, `trees.js`, `scrub.js` | light, picture effects, water, plants |
| `physics.js`, `drift.js`, `antilag.js` | driving. `SPECS` holds each car's real figures |
| `garage.js`, `coachwork.js`, `fine.js` and one file per car | the list of cars, shared bodywork, shared details |
| `tune.js`, `dress.js`, `tuneshop.js`, `pits.js` | tuning parts, their looks, the workshop, the garages on the map |
| `net.js`, `multi.js` | playing together |
| `folk.js`, `avatar.js`, `heroshop.js`, `emote.js`, `life.js` | people, the player's looks, emotes, traffic and street life |
| `cameos.js` | the guests who greet you: Marc Lou at the calisthenics park, Rico at the harbour café; their looks and words are at its top |
| `quests.js`, `race.js`, `duel.js`, `radar.js`, `circuit.js`, `paintball.js`, `challenges.js` | things to do, and their panel |
| `engine.js`, `sfx.js`, `sound.js` | sounds: the engines and everything else, made by code, and the mixer that plays them. Where `audio/takes.bin` has a recording, the mixer takes that instead |
| `loading.js`, `pause.js` | the street map that lights up while the game loads, and the pause menu |
| `handset.js` | phones only: the simpler start screen, buttons that show only while they do something; its looks are in the part "phones" at the end of `style.css`, under `body.phone` |
| `motion.js` | the motion of the menus, with the part "motion" of `style.css` |
| `event.js`, `track.js` | the event for the fastest lap: its board and sending laps; the line of the circuit, shared with the server |
| `touge.html`, `touge.js`, `touge.css` | the touge event, a page of its own at `/touge` without the map of Paphos: loading, driving, practice, the three official runs a day |
| `tougeroad.js`, `touge-platres.json` | its road and the hill as plain numbers, shared with the server. `art/touge_tracks.py` makes the JSON |
| `tougemat.js`, `tougeland.js`, `tougetown.js`, `tougerain.js` | its surfaces, the road with forest and rails, the village, rain and headlights in the mist |
| `tougelook.js` | the looks of the picture (key L): colour, grain, glow, all in one shader that `post.js` draws last (`post.last`). The main game has none |
| `tougecar.js` | the one car of that event: grip, and `wild`: the handbrake turns the car in, gas pulls it round the bend, hard braking throws the weight forward and the nose runs wide. `rail`: touching a wall costs speed. `lock`: the wheels turn further at low speed. No other car has it. `BEFORE` is the driving before that, for comparing (key H) |
| `tougetop.js` | the hardtop of the MX-5, which is there for practice only (`CARS` in `tougecar.js`, `save.car`) |
| `tougecrowd.js`, `slim.js` | the people beside the road, their movements, flares and noise; a lighter body for people further away, also for `cells.js` |
| `tougewreck.js`, `tougefog.js`, `tougeglass.js` | the crashed car in the second hairpin, the fog between the pines, rain and wipers on the windscreen |
| `account.js` | usernames: the panel, sending the saved game to the server and putting two versions together |
| `telemetry.js`, `replay.js` | the full trace of a lap, shared with the server, and playing one in the game: `/?replay=<number>`, for the owner only |
| `news.js` | what is new on the start screen |
| `art/` | scripts that painted textures and skies, run by hand |
| `server/` | relay, compiled version, server scripts; see `server/README.md` |

## Traps

**Shaders**
- Windows compiles big shaders very slowly: one wall shader once froze the start for half a minute. Call large functions once, not in several branches, use no screen derivatives inside branches, and time every large new shader on Windows.
- three.js makes each shader for a certain number of lights and shadows. Switching a light on or off, or the shadows, means other shaders for everything in view, and the game stands still for up to half a minute. The lamp of a room is therefore made of the two headlight beams (`bulb` in `main.js`), and `quality()` gets the other shaders ready in the background before it changes over.
- On phones shadows and picture effects are settled when the game loads (`fixed` in `main.js`) and never change while it runs: building every shader again right after Drive is more than a phone can take, and the browser may load the page again.
- The light level (`W.lite` in `main.js`) is settled before anything is built, by `weak()` or because the phone closed the game last time. `CITY.least` in `cells.js` then leaves out the smallest parts of the walls. Objects that are joined once and never change go through `compact()` on phones.
- A phone that closed the game reports the step (`phase` in `main.js`) once at the next start, and `/admin` adds them up. A new step needs its name in `STEPS` in `server/stats/server.js`.
- Phones close the page when memory runs short. Behind the panels in `COVER` (`main.js`) nothing is drawn there; add a new panel that hides the whole game. While loading, lists that grow go through `grow` and `spare` in `cells.js`, which use old ones again.
- A scene with light of its own, like the workshop, needs shaders of its own: ask for them with `fitOut` in `main.js`.
- An order for a shader stays in the browser until the next picture. While the page loads there is none, so call `flush()` on the WebGL context after ordering (`ahead` in `main.js`).
- Such pauses show only on a first visit, because the browser keeps finished shaders. Test with a new browser profile.
- Never write a second output from a shader. The alpha of the picture already carries what the effects need: solid hand-written materials write 1, car parts 3.
- A normal of length zero gives NaN, which shows as glowing white.

**Drawing**
- One processor core limits the frame rate, not the graphics card. What costs is the number of objects and draws, so join what never moves on its own (`together` in `lean.js`) and mark what stands still (`still`).
- On computers the page's own canvas has no depth buffer. Everything 3D goes through `post.js`; drawing straight to the canvas puts the ground over everything.
- New large surfaces are drawn after the ground (`renderOrder`), as the sea is.
- Cars, people and objects must not appear or vanish close to the player. `Near` in `world.js` is renewed only every 25 m, so don't choose a model by it: `Crowd.pick` in `cells.js` does that for every picture.
- A canvas that becomes a texture gets `getContext('2d', { willReadFrequently: true })`. Without it the graphics card paints it, and while the game loads each one has to wait for that.
- Never call `closePath` thousands of times on one `Path2D`: the time grows with the square.

**The map**
- `real.js` and other files refer to buildings and roads by their position in the JSON files. Add new ones at the end and never reorder.
- `build.py` made the first version of the map; the files have been extended and corrected since. Running it again would lose that.
- After any change to buildings, roads or walls run `python3 art/clear_roads.py` (needs shapely and numpy). Nothing solid may stand on a road or across a pavement. A second run must change nothing.

**Cars**
- A new car needs more than its model. Search the code for `golfr` and add the new car at each place: `garage.js`, `SPECS` in `physics.js`, `LAMP` and, if it is tall or short-nosed, `HOOD` in `main.js`, `FIT` in `dress.js`, the engine sound.
- Keep a car below about 215,000 triangles and 8 MB of pictures: friends see the real model, on phones too. Don't replace it with a simpler stand-in.
- A tuned car drives by `s.spec`, not `SPECS[kind]`. Use `s.spec || SPECS[kind]`.
- `S.opening` in `coachwork.js` can't cut outlines with inward corners.
- Look at a changed car with spoilers, body kits and vinyls on: they are fitted by measuring the body.

**Playing together**
- Each player sends one small object, about 15 times a second. Its keys must be a single letter, otherwise the relay disconnects the player. See `send()` in `multi.js` for the letters in use.
- Whatever arrives was written by another player's page. Check it before you use it, and show text as text, never as HTML.
- A friend's car is a copy with only some fields of the model. Code in `render()` and `camera()` that expects more has frozen the game before; `rideall.js` finds this.
- All players of a game need the same version.

**Sound**
- Something that happens often is played with `sfx()` in `sound.js`: it takes another take each time and moves its pitch a little. Notes that mean something (`beep`, `gate`, `win`) stay in tune.
- Most people listen on a laptop or a phone, which play almost nothing below 200 Hz. A new sound needs its weight above that; `node tests/sfx.js` checks crashes and engines this way.
- `engine.js` also runs as a worker, which makes the engine sounds while the game loads. It can't use anything of the page.
- `audio/takes.bin` holds recordings and is not in the repository, because most of them may not be passed on as files. `art/takes.py` makes it. Without it the browser reports one missing file and the game plays the sounds of `sfx.js`, so every sound needs a version there or in `sound.js`.

**The event for the fastest lap**
- `server/stats/lapcheck.js` uses `track.js`, `achna.js`, `physics.js` and `tune.js` on the server, with empty stand-ins for `world.js` and `garage.js`. Don't let these four import anything else that needs a browser.
- `lapcheck.js` also reads the traces with `telemetry.js`. New columns go at the end of `COLS`, or old laps can't be replayed any more.
- Whatever the player's own game does at the line, the message about the new lap can arrive before the finished one. `crossed()` in `server/stats/race.js` sorts that out.
- While a recorded lap is shown (`WATCH` in `main.js`) `tick()` runs `tickLap()` instead, and nothing is saved.
- Nothing the game sends is trusted, and the repository is public: a check must not depend on something hidden in the page.

**The touge event**
- On its page `./world.js` means `tougeroad.js`: by the import map in `touge.html`, and by the plugin `hill` in `server/build.mjs`. What `physics.js`, `drift.js` or another file used there takes from `world.js` must be in `tougeroad.js` too, or the page doesn't start.
- The server checks each run with `tougeroad.js` (`check()` in `server/stats/touge.js`). A change to the road, to `room()` or to the car's grip can make honest runs fail there: run `node test/touge.mjs`.
- Everybody drives the same standard car in official runs (`only` in `touge.js` keeps the others to practice). Nothing from the saved game of Paphos may reach it.
- Nobody of the crowd may stand where the car can be when it arrives: `safe` in `tougecrowd.js` has to stay outside of `room()`. `tests/touge.js` checks it.
- The road goes on past the start and the finish (`lead` and `tail` in the JSON), so `road.start` isn't near 0. Use `road.start` and `road.finish`, not `0` and `road.len`.
- Fog and the drops on the glass are drawn with the smoke (`air.also` in `smoke.js`), after everything else. There a shader gets the finished picture (`pic`) and its depth (`dep`); with the light settings and on phones both are missing, so it needs a way without them (`deep`).
- Pines, stones, signs and people keep away from the crashed car through `spot().round`. Build it before the forest asks.
- Its pines (`bp1` to `bp3` in `trees.js`) are not in `SPEC`, or the main game would paint them as well while it loads.

**Saved games**
- With a username the saved game (`save` in `main.js`) also goes to the server. Two devices can change it at once: `combine()` in `account.js` puts them together. A new record (best time, highest speed) needs a rule there, a setting that belongs to the device goes into `LOCAL`; for everything else the latest change counts.
- Save with `store()`, never straight to `localStorage`.

**The compiled version**
- `server/build.mjs` makes small edits to some files (the list `EDITS`) and stops if one no longer fits. If you change such a line, update the edit.
- It also renames pictures. A new file that loads a picture by name needs its own line in `EDITS` and in the file filter below it; otherwise the picture is missing only in the compiled version.

**Phones**
- Phones have their own layout (`body.phone`). The start screen must fit without scrolling, also with the cookie notice, and Drive and Race now must stay in view. `tests/handset.js` checks seven sizes.
- Something new for the driving screen goes into the menu on phones, unless it is needed while the car moves.

**Motion of the menus**
- `hidden` opens and closes a panel at once, for the game and the tests. Only the picture takes longer, by CSS. Don't wait for an animation in the code.
- Move with `translate` and `scale`, not `transform`: that one already places many panels.
- Many lists are made anew at every click, or four times a second. An animation in their CSS plays again each time: use `arrive()` for what opens and `pop()` for what was chosen.
- Measure a panel only after `document.getAnimations()` has finished.

**Loading**
- `town.js` runs `raise()` from `facade.js` in a worker, over the same map. Without the worker the page does it itself, so `raise()` has to work in both. Test both: `npm start`, then once more with `town.js` blocked in the browser's network tools.
- A module that the worker loads takes three.js from `./three.js`, not from `'three'` (an import map doesn't count in a worker), and doesn't touch `document` or the scene while it loads or in `raise()`.
- What the houses leave behind goes back to the page by itself if it is in `W`, but only data: no functions, no three.js objects. Whatever has to be in the map before the first house goes into `land.js`, not into `boot()`.
- In `boot()`, what doesn't ask where the houses stand comes before `houses.done`. `hitWalls` knows only a part of the walls until then.
- Railings and grilles have a small shader of their own (`HOLES` in `facade.js`). Don't add them to the big one again: that made it six seconds slower to compile.
- Everything is built on one thread, and while a long loop runs the page stands still. Put `await turn(done)` from `loading.js` in new loops that take longer than a tenth of a second or so.
- After a change to the coast or the roads run `node art/loadmap.js`: it draws the map of the loading screen.

**Adding things**
- A new challenge needs a line in `KIND` in `challenges.js` and a picture of 400 x 225 in `tex/ch-<id>.webp`, taken in the game.
- A new version gets an entry at the top of `news.js` and a picture of 256 x 144 in `tex/`.
- `TEST_CASH` in `tuneshop.js` gives everybody money while the game is being tested. Leave it unless you are asked.
