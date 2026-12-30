# Aphrodite Speed: server and build

The game itself is in the folder above. `npm run build` copies it into `src/` first, so change the game there and never in `src/`.

## Play on your own computer, with multiplayer

You need Node.js 22.13 or newer.

```
cd server
npm ci
npm run build
npm start
```

Open http://localhost:8080. Press Friends to open a game and get a four-letter code. A second browser window can join with that code, and so should other devices in your network (not tested yet), at `http://<your computer's address>:8080`.

## What is here

- `build.mjs` turns `src/` into `dist/`: one minified script, the map data, the fonts and the relay. The list EDITS in it holds the differences from the version that runs on claude.ai. The build stops if one of them no longer fits.
- `game-files/` holds the two files that only this version has: `room.js`, the connection to the relay, and `icon.svg`. The build puts them into `src/` if they are missing.
- `relay/server.js` serves the page, decides who may join a game and passes messages between its players. It stores nothing on disk and logs no names or addresses.
- `stats/` keeps the list of public games for the start screen. It can also count visits and show them on a page at `/admin`; [stats/README.md](stats/README.md) explains how. Counting is off unless you build with `STATS=1`, which also adds the cookie notice. If you turn it on, make `stats/admin/privacy.html` fit your own site: its text describes one particular server.
- `stats/race.js` is the event for the fastest lap at Achna Speedway: players, laps and the board, in `race.db`. The owner makes an event of 1 to 31 days in `/admin`. Every lap counts at once; `stats/lapcheck.js` looks at each one and writes flags for `/admin`, where a lap can be revoked, a flag cleared and a player blocked, one or many at once. The board and `/admin` come in pages with a search. The check knows the cars, the parts and the track from the game's own files, so build and upload the statistics service again whenever one of them changes.
- Each lap of the event is kept with its full trace (`../telemetry.js`): place, speed, steering, pedals and gears about 20 times a second, some 20 to 30 KB packed. `/admin` plays it on a map (`stats/admin/lap.js`) and links to the game, which shows it in 3D (`../replay.js`). It also lists the fastest lap of each day, in Cyprus time (`RACE_ZONE`). All traces together may take 500 MB (`TRACES_MB`); after that the slowest laps lose theirs. Laps from before that have no trace and stay as they are.
- `stats/accounts.js` keeps usernames with their progress in `accounts.db`: a salted scrypt hash of the password and the saved game. A username belongs to one player in `race.db`. There is no email; when somebody forgets a password, `node stats.mjs unlock <username>` on the server prints a new one.
- `stats/touge.js` is the touge event at `/touge`: three official runs a day (Cyprus time) for each player and road, the board, and the check of each run. A run counts from its start, so leaving uses it up. Same players and names as the event at Achna, in `race.db`. It has no dates and no page in `/admin` yet.
- Limits against spam: in `relay/server.js` for opening games, connecting and loading files, in `stats/race.js` for names and laps. Each counts per browser or player and per internet address. They don't stop a large attack from many addresses; that takes something in front of the server.
- `start.mjs` runs both on your own computer.
- `test/relay.mjs` and `test/rooms.mjs` test the servers without a browser (`npm test`, with `test/race.mjs` for the event), and so do `test/stats.mjs` and `test/accounts.mjs`. `event.mjs` drives a lap of the event in the real game, `replay.mjs` records one and plays it, and `account-game.mjs` plays with one username on a computer and a phone. The other tests open the game in an installed Chrome: `quick.mjs` is the short check, `play.mjs`, `cars.mjs` and `eight.mjs` play with several players, `live.mjs [address]` loads a running game, `fps.mjs <dist folder>` measures frame rates.
- `deploy/` puts the compiled game on a server (without the list of public games, which needs `deploy/stats/` as well) with Docker, behind Caddy with HTTPS:

```
SERVER=user@server.example.com DOMAIN=game.example.com bash deploy/deploy.sh
```

The deploy scripts were adapted from the ones the game's own server uses and have not been run in this form yet. `deploy/rollback.sh` switches between versions the server already holds.
