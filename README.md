# ⭐ TEMU STARS

Web-based Brawl Stars arcade arena built with HTML5 Canvas, Vite, and Vitest — deployed automatically to **GitHub Pages**.

🎮 **Live Play:** https://neonleoneon.github.io/Temu-Stars/

## Features
- **4 Classic Game Modes**:
  - 💎 **Gem Grab (3v3)** — Collect 10 gems from the mine and hold them for 15 seconds.
  - ☠️ **Solo Showdown (10 Players)** — Smash Power Cube crates, dodge the closing poison cloud, be the last brawler standing.
  - ⚽ **Brawl Ball (3v3)** — Grab the ball and score 2 goals; use your Super for a wall-breaking power kick!
  - ⭐ **Bounty (3v3)** — Eliminate enemies to stack Bounty Stars and outscore the enemy team.
- **8 Iconic 3D Brawlers**: **Shelly**, **Colt**, **El Primo**, **Barley**, **Poco**, **Bull**, **Piper**, and **Spike** — custom-crafted toon-shaded 3D Three.js models with articulated limbs, signature 3D weapons, 360° interactive Lobby podium, unique attacks & Supers, and Power Levels (1–11).
- **Full 3D WebGL Arena**: Tilted 3/4 Brawl Stars perspective camera, 3D destructible walls/crates, swaying 3D bushes with stealth transparency, 3D gems/power cubes/soccer ball, raycast mouse aiming, and crisp 2D HP & 3-bar Ammo HUD overlay.
- **Visible Version Number**: Synced automatically from `package.json` (`v2.0.0`) and displayed in both the Lobby and Match HUD.

## Controls
- **Move**: `W A S D` or Arrow Keys (or virtual touch joystick on mobile)
- **Aim & Shoot**: Mouse + Left Click
- **Auto-Aim**: `Space`
- **Super**: Right Click, `Q` / `E`, or click the glowing Super button

## Development & Testing
```bash
npm install
npm run dev      # Start local dev server
npm test         # Run Vitest unit & integration tests
npm run build    # Build production bundle in dist/
```
