# Heir Strike Online Party Prototype

A browser party arena prototype for up to four players. Rooms use a five-character invite code. The host starts an online match once at least two players are connected. Practice Solo starts a local sparring match against a lightweight AI and needs no network or other players. Each player receives a blue, red, green, or violet sprite and the same four-slot loadout: sword, shield, bow, and bomb.

## Controls

- WASD: move
- Z or Shift: sprint
- Space: dash
- 1–4: choose sword, shield, bow, or bomb
- J or left click: attack / hold and release to charge the bow
- K or right click: hold the shield

On a phone or tablet: the left thumb moves (push far to sprint), the right thumb has the two items in hand, dash, and two buttons that swap in the other items. PACK picks the items and holds the shake, flash, volume and music sliders. With a keyboard, those are behind the gear button, next to the full list of keys.

## How online play works

Whoever creates the room runs the match in their own browser; the others connect straight to it with PeerJS (WebRTC). PeerJS's public broker introduces the browsers and Google's STUN server helps them find each other. When a direct connection is not possible, that player goes through the relay in `src-worker.js` instead and the match shows `Relayed`. The room closes when the host leaves.

Knockback and bombs follow the same rules online as in solo. A bomb lies under your feet for two seconds, then hits everyone within a tile, you too. You carry eight, and get them back with each new life.

| File | What it does |
| --- | --- |
| `public/sim.js` | How one player moves and uses items, in fixed 1/60 s steps. Host and guests run the same code. Also the push of a blow and how bombs work, for online and solo. |
| `public/room.js` | The match: hits, deaths, winner. Runs in the host's browser. |
| `public/net.js` | Connections: PeerJS first, then the relay. |
| `public/index.html` | The page, drawing, input, solo practice and prediction. `index.html` in the root is a copy. |
| `public/ui.js`, `ui.css` | The look: hearts, items, pack, room and result screens. |
| `public/sound.js` | Every sound effect, made in code. Also wakes the browser's audio on the first tap. |
| `public/music.js` | The music, written as notes and played in the browser. Change a tune at the top of the file. |
| `public/ui/` | Pictures and fonts. `tools/ui-art.py` draws the pictures from `tileset.png` and the character sheets. |
| `public/touch.js`, `touch.css` | Touch controls and the phone layout. They press the same keys as a keyboard. |
| `src-worker.js` | Serves the page and relays messages. No game rules. |

If the messages between players change, raise `PROTOCOL` in `sim.js`. `npm test` checks the match rules.

## Run locally

1. Install Node.js 22 or later.
2. In this folder, run `npm install`.
3. Run `npm run dev` and open the local URL Wrangler prints. Create a room in one browser and join it from another tab/device using the room code.

## Deploy to Cloudflare

1. Create or sign in to a Cloudflare account with Workers and Durable Objects available.
2. Run `npm install`.
3. Run `npm run login` and finish the browser sign-in.
4. Run `npm run deploy`.

Wrangler prints the `workers.dev` URL after deployment. Open it and create a room; share the room code or invite link with friends. The fallback relay runs in a SQLite-backed Durable Object. The deployment serves the static game assets from `public/`.

The files are ready to deploy, but this workspace could not install Wrangler because npm registry access is disabled here. Deployment still needs a Cloudflare login and a network-enabled `npm install` environment.
