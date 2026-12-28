# Visitor statistics and /admin

`stats/server.js` is a small service beside the game server. The game sends it a signal every 30 seconds (`game-files/visits.js`), and `/admin` shows the numbers behind a password. `npm run build` puts it in `dist/stats`.

## Put it on the server the first time

1. `npm ci && npm run build && npm run test:stats`, then `bash deploy/stats/get-geo.sh`.
2. Build the image with `deploy/stats/Dockerfile` (build context: this folder) as `paphos-stats:<tag>` and load it on the server.
3. In `/opt/paphos/stats`: `compose.yaml`, `geo/` and `.env` with `TAG=` and `CONTACT=` (the address for privacy questions). `docker compose up -d --wait`.
4. In the paphos address file, with `site set paphos`: `/admin`, `/admin/*`, `/stats` and `/stats/*` go to `paphos-stats:8080`, the rest stays with the game. Caddy must pass the visitor's address in `X-Forwarded-For` (it does by default).
5. The owner sets the password on their own computer: `ssh -t <server> docker exec -it paphos-stats node stats.mjs password`. Running it again changes it and signs everyone out.
6. Upload the game as usual. Do this last: without the service the signals are lost, but the game runs.

Check afterwards: open the game from a phone and see that /admin shows the right country. "Unknown" for everybody means that the visitor's address does not arrive.

## Good to know

- The data is one SQLite file in the volume `paphos-stats_data`, with a copy made daily (`backup.db`, on the same disk). The event's players and laps are in `race.db` beside it, with a daily copy of their own (`race-backup.db`), and usernames with their saved games in `accounts.db` (`accounts-backup.db`).
- A player forgot the password: `docker exec paphos-stats node stats.mjs unlock <username>` prints a new one and signs their devices out.
- A new quest needs a line in `stats/spots.js`. A business counts when it has a shop sign in `places.json` or a line there.
- Tests: `node test/stats.mjs` (seconds) and `node test/visits.mjs` (the whole game in a browser).
