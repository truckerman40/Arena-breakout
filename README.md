# Arena Strike Online

A starter browser-based 3D multiplayer arena shooter. Players join the same room, see one another move, and can shoot other players. The Node.js server relays movement and performs basic server-side hit checks.

## Run locally

1. Install Node.js 18 or newer.
2. In this folder run:

   ```bash
   npm install
   npm start
   ```

3. Open http://localhost:3000 in two browser windows (or on two devices on the same network using your computer's LAN IP).

## Put it online

Deploy this folder to a Node.js hosting provider that supports long-running WebSocket applications (for example, Render, Railway, Fly.io, or a VPS).

- Build command: `npm install`
- Start command: `npm start`
- The host should provide a `PORT` environment variable; the server uses it automatically.
- Use the public HTTPS URL after deployment. Socket.IO will use the secure WebSocket connection automatically.

For a VPS, install Node.js, upload this folder, run `npm install`, then keep `npm start` running with a process manager such as PM2 and put it behind an HTTPS reverse proxy.

## Controls

- WASD: move
- Mouse: aim
- Left click: shoot
- Escape: release mouse pointer
- On touch screens: use the on-screen movement and fire controls

## Important prototype notes

- This is a playable starter project, not a production-ready competitive shooter.
- It uses a single shared room and in-memory player state. Restarting the server clears the match.
- The server clamps movement and applies a fire-rate limit, but the client still supplies position and aim. For serious public play, move all movement simulation and collision validation fully server-side, add authentication, rate limits, anti-cheat, room management, persistence, and moderation.
- Three.js is loaded from jsDelivr, so clients need internet access.
