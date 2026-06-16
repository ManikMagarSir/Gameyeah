# 2-Player 2D Fighting Game — Plan

## Overview
Browser-based 2D fighting game (HTML5 Canvas + JavaScript). Two players on the same keyboard: P1 uses WASD + nearby keys, P2 uses the numpad. Players pick from 4 unique characters with special moves and super meter mechanics, then fight best-of-3 rounds.

---

## Project Structure

```
rpg/
├── index.html                # Entry point
├── style.css                 # Page styling (fullscreen canvas)
├── plan.md                   # This file
├── js/
│   ├── main.js               # Game loop, init, asset loading
│   ├── input.js              # Maps keyboard → dual player actions
│   ├── state-manager.js      # State machine (select → fight → result)
│   ├── fighter.js            # Fighter entity (physics, health, hitbox, knockback)
│   ├── projectile.js         # Projectile entity
│   ├── super-meter.js        # Super meter logic (gain, spend, UI)
│   ├── character.js          # Character definition (stats, move list, sprite)
│   ├── character-select.js   # Selection screen rendering + logic
│   ├── fight.js              # Combat screen (rounds, timer, HUD)
│   └── characters/
│       ├── index.js          # Character registry (all 4 chars)
│       ├── ronin.js          # Balanced melee
│       ├── brute.js          # Slow heavy hitter
│       ├── shinobi.js        # Fast fragile zoner
│       └── valkyrie.js       # Mid-range spear fighter
├── sprites/                  # Placeholder pixel art (generated at runtime)
└── audio/                    # Sound effects (added later)
```

---

## Screens / Flow

```
Character Select
  ├── Two cursors (P1 / P2) pick from 4 characters
  ├── Preview shows name, stats, special
  └── Both press confirm → fight begins

Fight!
  ├── 3 rounds (first to 2 wins)
  ├── 99-second round timer
  ├── HUD: HP bars, super meters, round indicator
  └── Players swap sides each round

Victory Screen
  ├── Winner announcement
  ├── "Rematch" → back to fight
  └── "Main Menu" → character select
```

---

## Characters

| Character | HP | Speed | Attack | Style | Special (3s CD) | Super (uses meter) |
|-----------|----|-------|--------|-------|-----------------|---------------------|
| **Ronin** | 100 | Medium | 10 | Balanced katana slashes | Quick Slash (fast, 1.5x damage) | Blade Storm (5-hit combo) |
| **Brute** | 150 | Slow | 15 | Heavy slow punches | Headbutt (short range, stuns 0.5s) | Earth Shatter (AoE ground pound) |
| **Shinobi** | 75 | Fast | 7 | Kunai projectiles, dodges | Smoke Bomb (teleport behind enemy) | Shadow Strike (teleport + backstab) |
| **Valkyrie** | 100 | Medium | 11 | Spear thrusts (long range) | Shield Bash (block + counter) | Valkyrie's Dive (aerial slam) |

---

## Controls

| Action | Player 1 | Player 2 |
|--------|----------|----------|
| Move Left | A | Numpad 4 |
| Move Right | D | Numpad 6 |
| Jump | W | Numpad 8 |
| Block / Crouch | S | Numpad 5 |
| Attack | J | Numpad 1 |
| Special Move | K | Numpad 2 |
| Super | L | Numpad 3 |

---

## Mechanics

### Health & Damage
- Each attack deals base damage × multiplier
- Blocking reduces damage by 50% and negates knockback
- Blocking pauses meter gain

### Super Meter
- Gain +1 bar on landing an attack
- Gain +0.5 bar on taking damage
- Max 5 bars
- Super moves consume all bars → scales damage: `bars × base_super_damage`

### Knockback
- Hit connects → defender pushed back based on `attack_power × 2`
- Knockback pauses during hitstun (0.2s)
- Wall bounce if pushed to stage edge (reduced knockback)

### Round Rules
- Round timer: 99 seconds
- HP depleted → opponent wins round
- Time expires → player with higher HP wins (if equal → simultaneous loss)
- First to 2 rounds wins the match

---

## Tech Details

- **Rendering**: HTML5 Canvas 2D, `requestAnimationFrame` game loop with delta-time
- **No libraries** — pure JavaScript
- **Placeholder art**: Canvas-drawn pixel characters (colored rects with features) — swap to sprite sheets later
- **Hitboxes**: Axis-aligned bounding boxes (AABB) for collision detection
- **State machine**: Simple `currentState` object with `enter()` / `update(dt)` / `render(ctx)` / `exit()`

---

## Milestones

1. **Skeleton** — index.html, canvas, game loop, input handler with both key sets
2. **Fighters** — movement, jumping, gravity, basic attack with hitbox
3. **Characters** — all 4 chars with different stats and placeholder art
4. **Special moves + Super meter** — cooldowns, meter mechanics, unique abilities
5. **Character select screen** — cursors, character preview, confirm logic
6. **Round system** — HP, timer, round tracking, victory conditions
7. **Polish** — screen shake, hit effects, block feedback, UI styling
8. **Audio** — hit sounds, super activation, background music
