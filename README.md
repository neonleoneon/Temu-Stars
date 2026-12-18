# ⭐ TEMU STARS

Authentic 3D web-based Brawl Stars arena built with **Three.js**, **HTML5 Canvas**, **Vite**, and **Vitest** — deployed automatically to **GitHub Pages**.

🎮 **Live Play:** https://neonleoneon.github.io/Temu-Stars/

## Features (`v3.0.0`)
- **6 Classic Brawl Stars Game Modes**:
  - 💎 **Gem Grab (3v3)** — Collect 10 gems from the mine and hold them for 15 seconds.
  - ☠️ **Solo Showdown (10 Players)** — Smash Power Cube crates, dodge the closing poison cloud, be the last brawler standing.
  - ⚽ **Brawl Ball (3v3)** — Dribble, pass, and score 2 goals; use your Super for a wall-breaking power kick!
  - ⭐ **Bounty (3v3)** — Stack Bounty Stars with every elimination.
  - 🔐 **Heist (3v3)** — Destroy the enemy team's 3D Safe while defending your own!
  - 💀 **Knockout (3v3)** — Best-of-3 elimination rounds with closing poison smoke and no mid-round respawns!
- **12 Iconic 3D Brawlers** with articulated Three.js toon-shaded models, signature 3D weapons, **Gadgets**, **Star Powers**, **Hypercharges**, **Ranks (1–35)**, and **Power Levels (1–11)**:
  - **Shelly**, **Nita** (+ 3D Bear **Bruce**), **Colt**, **El Primo**, **Barley**, **Poco**, **Bull**, **Piper**, **Mortis**, **Spike**, **Crow** (Poison DoT), and **Leon** (True Invisibility!).
- **Authentic 4-Tap Starr Drops & Trophy Road**:
  - Tap the smiling **Starr Drop** 4 times for chances to upgrade **Rare → Super Rare → Epic → Mythic → Legendary**, then tap to crack it open!
  - Earn free Daily Win Starr Drops (1, 4, and 8 wins) and claim Coins, Power Points, Gems, and Starr Drops along the **Trophy Road**.
- **Simultaneous Walk & Shoot Controls**:
  - **Mobile Twin-Stick Multi-Touch**: Walk anywhere on the left side with a dynamic blue joystick while aiming & firing the red Attack stick, yellow Super stick, green Gadget button, purple Hypercharge button, and Emote Pins at the exact same time!
  - **Desktop**: `WASD`/Arrows to walk simultaneously while aiming & shooting with Mouse Left-Click (`Space` Auto-Aim, `Q`/Right-Click Super, `F` Gadget, `R` Hypercharge, `1–4` Emote Pins).
- **Visible Version Number**: Synced automatically from `package.json` (`v3.0.0`) and displayed in the Lobby and Match HUD.

## Development & Testing
```bash
npm install
npm run dev      # Start local dev server
npm test         # Run Vitest unit & integration tests (23 tests)
npm run build    # Build production bundle in dist/
```
