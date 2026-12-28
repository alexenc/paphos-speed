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
| buildings, roads, fences | `onroad.js`, `onpavement.js` (through `gfx.js`), `routes.js` for the races that pass there |
| traffic and people | `flow.js` |
| sounds | `sfx.js`, `sndothers.js`, `limit.js` |
| the circuit, cars' numbers, tuning parts | `node test/race.mjs` in `server/`: no honest lap may get a flag |
| panels and start screen | `challenges.js`, `titles.js`, `phone.js` |
| loading screen, pause menu | `menu.js`, `hero.js` |
| how menus open, close and highlight | `motion.js` |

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
| `gfx.js`, `post.js`, `sea.js`, `trees.js`, `scrub.js` | light, picture effects, water, plants |
| `physics.js`, `drift.js`, `antilag.js` | driving. `SPECS` holds each car's real figures |
| `garage.js`, `coachwork.js`, `fine.js` and one file per car | the list of cars, shared bodywork, shared details |
| `tune.js`, `dress.js`, `tuneshop.js`, `pits.js` | tuning parts, their looks, the workshop, the garages on the map |
| `net.js`, `multi.js` | playing together |
| `folk.js`, `avatar.js`, `heroshop.js`, `emote.js`, `life.js` | people, the player's looks, emotes, traffic and street life |
| `quests.js`, `race.js`, `duel.js`, `radar.js`, `circuit.js`, `paintball.js`, `challenges.js` | things to do, and their panel |
| `engine.js`, `sfx.js`, `sound.js` | sounds: the engines and everything else, made by code, and the mixer that plays them. Where `audio/takes.bin` has a recording, the mixer takes that instead |
| `loading.js`, `pause.js` | the street map that lights up while the game loads, and the pause menu |
| `motion.js` | the motion of the menus, with the part "motion" at the end of `style.css` |
| `event.js`, `track.js` | the event for the fastest lap: its board and sending laps; the line of the circuit, shared with the server |
| `news.js` | what is new on the start screen |
| `art/` | scripts that painted textures and skies, run by hand |
| `server/` | relay, compiled version, server scripts; see `server/README.md` |

## Traps

**Shaders**
- Windows compiles big shaders very slowly: one wall shader once froze the start for half a minute. Call large functions once, not in several branches, use no screen derivatives inside branches, and time every large new shader on Windows.
- Never write a second output from a shader. The alpha of the picture already carries what the effects need: solid hand-written materials write 1, car parts 3.
- A normal of length zero gives NaN, which shows as glowing white.

**Drawing**
- On computers the page's own canvas has no depth buffer. Everything 3D goes through `post.js`; drawing straight to the canvas puts the ground over everything.
- New large surfaces are drawn after the ground (`renderOrder`), as the sea is.
- Cars, people and objects must not appear or vanish close to the player. `Near` in `world.js` is renewed only every 25 m, so don't choose a model by it: `Crowd.pick` in `cells.js` does that for every picture.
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
- `audio/takes.bin` holds recordings and is not in the repository, because most of them may not be passed on as files. `art/takes.py` makes it. Without it the browser reports one missing file and the game plays the sounds of `sfx.js`, so every sound needs a version there or in `sound.js`.

**The event for the fastest lap**
- `server/stats/lapcheck.js` uses `track.js`, `achna.js`, `physics.js` and `tune.js` on the server, with empty stand-ins for `world.js` and `garage.js`. Don't let these four import anything else that needs a browser.
- Nothing the game sends is trusted, and the repository is public: a check must not depend on something hidden in the page.

**The compiled version**
- `server/build.mjs` makes small edits to some files (the list `EDITS`) and stops if one no longer fits. If you change such a line, update the edit.
- It also renames pictures. A new file that loads a picture by name needs its own line in `EDITS` and in the file filter below it; otherwise the picture is missing only in the compiled version.

**Motion of the menus**
- `hidden` opens and closes a panel at once, for the game and the tests. Only the picture takes longer, by CSS. Don't wait for an animation in the code.
- Move with `translate` and `scale`, not `transform`: that one already places many panels.
- Many lists are made anew at every click, or four times a second. An animation in their CSS plays again each time: use `arrive()` for what opens and `pop()` for what was chosen.
- Measure a panel only after `document.getAnimations()` has finished.

**Loading**
- Everything is built on one thread, and while a long loop runs the page stands still. Put `await turn(done)` from `loading.js` in new loops that take longer than a tenth of a second or so.
- After a change to the coast or the roads run `node art/loadmap.js`: it draws the map of the loading screen.

**Adding things**
- A new challenge needs a line in `KIND` in `challenges.js` and a picture of 400 x 225 in `tex/ch-<id>.webp`, taken in the game.
- A new version gets an entry at the top of `news.js` and a picture of 256 x 144 in `tex/`.
- `TEST_CASH` in `tuneshop.js` gives everybody money while the game is being tested. Leave it unless you are asked.
