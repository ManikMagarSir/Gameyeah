# RPG Fighter

A 2D fighting game with online multiplayer, built with pure JavaScript (Canvas 2D).

## Features

- **4 characters**: Ronin, Brute, Shinobi, Valkyrie — each with unique normals, specials, and supers
- **Local 2-player**: P1 (WASD + J/K/L) vs P2 (Numpad)
- **Online multiplayer**: WebSocket room-based matchmaking with 5-character join codes
- **Deterministic lockstep netcode**: 2-frame input delay with FIFO queue
- **Super cutscenes**: Cinematic slow-motion sequences on super move activation
- **Hitstop, screen shake, particle effects**
- **Synthesized audio** via Howler.js + JS sound synthesis (no audio files)
- **Canvas 2D renderer**: 960×540 logical, handles devicePixelRatio up to 2x

## Quick Start

```bash
# Install dependencies
npm install
cd server && npm install && cd ..

# Start dev server (client) + WebSocket server
npm run dev
```

This starts Vite on port 5173 and the WebSocket server on port 3000.

For multiplayer: one player hosts, shares the 5-character code, the other joins.

## Controls

| Action | P1 | P2 |
|--------|----|----|
| Move | A / D | Num4 / Num6 |
| Dash | AA / DD | Num44 / Num66 |
| Jump | W | Num8 |
| Block | S | Num5 |
| Pushblock | S → J | Num5 → Num1 |
| Attack | J | Num1 |
| Special | K | Num2 |
| Super | L (needs 1 bar) | Num3 (needs 1 bar) |

## Project Structure

```
├── index.html              Entry point
├── js/
│   ├── main.js             Game loop, state routing
│   ├── fight.js            Core fight state
│   ├── fighter.js          Fighter class (physics, states, combat)
│   ├── character-select.js Character selection screen
│   ├── characters/         Character definitions
│   ├── network/
│   │   ├── client.js       WebSocket client
│   │   ├── protocol.js     Input bit-packing
│   │   ├── remote-input.js FIFO queue for remote inputs
│   │   ├── netcode.js      Lockstep throttle + buffer management
│   │   └── lobby-state.js  Lobby UI + room management
│   ├── state-manager.js    State machine
│   ├── particles.js        Particle system
│   ├── super-meter.js      Super meter UI
│   └── ...
├── server/
│   ├── src/
│   │   ├── index.ts        WebSocket server
│   │   ├── room.ts         Room/match management
│   │   └── protocol.ts     Shared input encoding
│   └── package.json
└── vite.config.js
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Build client + compile server |
| `npm run server` | Start WebSocket server only |
| `npm run dev:mp` | Vite in multiplayer mode |

## Netcode

Lockstep with 2-frame input delay. Both clients simulate identical game states by processing inputs on the same logical frame. The server acts as a relay for inputs — no simulation logic runs server-side.
