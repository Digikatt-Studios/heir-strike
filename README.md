# Heir Strike Online Party Prototype

A browser party arena prototype for up to four players. Rooms use a five-character invite code. The host starts an online match once at least two players are connected. Practice Solo starts a local sparring match against a lightweight AI and needs no network or other players. Each player receives a blue, red, green, or violet sprite and the same four-slot loadout: sword, shield, bow, and bomb.

## Controls

- WASD: move
- Z or Shift: sprint
- Space: dash
- 1–4: choose sword, shield, bow, or bomb
- J or left click: attack / hold and release to charge the bow
- K or right click: hold the shield

## Run locally

1. Install Node.js 22 or later.
2. In this folder, run `npm install`.
3. Run `npm run dev` and open the local URL Wrangler prints. Create a room in one browser and join it from another tab/device using the room code.

## Deploy to Cloudflare

1. Create or sign in to a Cloudflare account with Workers and Durable Objects available.
2. Run `npm install`.
3. Run `npm run login` and finish the browser sign-in.
4. Run `npm run deploy`.

Wrangler prints the `workers.dev` URL after deployment. Open it and create a room; share the room code or invite link with friends. The room WebSocket and state relay run in a SQLite-backed Durable Object. The deployment serves the static game assets from `public/`.

The files are ready to deploy, but this workspace could not install Wrangler because npm registry access is disabled here. Deployment still needs a Cloudflare login and a network-enabled `npm install` environment.
