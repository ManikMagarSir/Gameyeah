# Bug Fixes — 2D Fighting Game

## Critical Mechanic Bugs

### 1. Block damage reduction is 20% instead of 50%
- **File:** `js/fighter.js:431`
- **Current:** `const blockedDamage = Math.floor(damage * 0.2);`
- **Expected:** Block should reduce damage by 50% per `plan.md` ("Blocking reduces damage by 50%").
- **Fix:** Change `0.2` to `0.5`

### 2. Super meter gain on block is not paused
- **File:** `js/fighter.js:434`
- **Current:** `this.superMeter.add(0.3);` (attacker gains 0.3 bars on blocked hit)
- **Expected:** Per `plan.md`, "Blocking pauses meter gain". The attacker should not gain any meter when the opponent blocks.
- **Fix:** Remove or set to `this.superMeter.add(0)` in the block branch.

### 3. Defender gains no meter when taking damage
- **File:** `js/fighter.js:439-455`
- **Current:** Only `this.superMeter.add(1)` is called on the attacker.
- **Expected:** Per `plan.md`, "Gain +0.5 bar on taking damage". The `opponent` (defender) should also gain 0.5 bars when hit.
- **Fix:** Add `opponent.superMeter.add(0.5);` in the hit branch (before or after `opponent.hp -= damage;`).

## Design/Mechanic Mismatches

### 4. Brute "Headbutt" stuns but code applies knockdown
- **File:** `js/fighter.js:288` + `js/characters/brute.js`
- **Current:** Brute special has `knockbackY = -120` which triggers `knocked_down` state because it's `< -100`.
- **Expected:** Per `plan.md` and description, Brute special "stuns 0.5s" (hitstun, standing). The code should use knockbackY between `0` and `-100` to cause hitstun, and set a 0.5s state duration.
- **Fix:** Either adjust damageOpponent knockbackY to keep it in hitstun range, or update the description/plan to reflect knockdown.

### 5. Valkyrie "Shield Bash" description claims block/counter but no mechanic is implemented
- **File:** `js/characters/valkyrie.js:27-29`
- **Current:** Description is "Blocks and counters with a powerful shield strike." But the code just performs a normal melee special attack.
- **Expected:** The special should include a shield block phase and a counter attack, or the description should be updated to match the simple melee attack.

## Dead Code

### 6. `hitboxActive` flag is unused
- **File:** `js/fighter.js:37,104`
- The flag is reset to `false` every frame but is never set to `true`. Hit detection bypasses it entirely using `isOpponentInRange`.
- **Fix:** Either remove the flag or wire it into the attack state for actual hitbox-based collision.

### 7. `renderHealthBar` method is dead code
- **File:** `js/fighter.js:654-671`
- This method is defined but never called. HP bars are drawn inline inside `draw()`.
- **Fix:** Delete the method or replace the inline drawing with a call to this method.

### 8. `StateManager.render(ctx)` is never called
- **File:** `js/state-manager.js:36-40`
- `main.js` does not call `stateManager.render()`. All rendering is handled by PixiJS display objects.
- **Fix:** Remove the unused method or integrate it if intended for non-Pixi rendering.

### 9. Empty `render()` overrides in states
- **File:** `js/character-select.js:459-461`, `js/fight.js:409-411`
- Both states have empty `render()` methods that are never invoked.
- **Fix:** Remove the empty methods.

## Code Quality / Maintenance

### 10. Redundant second `keydown` listener
- **File:** `js/input.js:31-35`
- A second `keydown` listener only prevents default for Enter when not in an input. The first listener (line 6-18) already adds Enter to `gameKeys` and prevents it unconditionally.
- **Fix:** Merge the Enter-specific logic into the first listener, or remove the duplicate.

### 11. Debug `console.log` in production code
- **File:** `js/character-select.js:76`
- `console.log('CharacterSelect entered, container children:', ...)` should be removed before release.

### 12. Brute `getWeaponAngle` missing parameter
- **File:** `js/characters/brute.js:32`
- `getWeaponAngle()` does not accept `active` but `fighter.js:492` passes `isAttacking`. JavaScript ignores the extra argument so it doesn't crash, but it's inconsistent.
- **Fix:** Change signature to `getWeaponAngle(active)` for consistency.

## Notes for Agentic AI

- The project uses **PixiJS v8** and **animejs v3** loaded from CDN via importmap.
- `hero` patterns for blocks: when the player holds `block` (S for P1, 5 for P2), they should enter the `'blocking'` state. The `damageOpponent` method is the single source of truth for all hit/block resolution — fixes should be applied there.
- Input is frame-based (`justPressed` cleared each frame by `endFrame()`). Animations use `stateTimer` driven by delta-time.
- `fighters.js` uses local container coordinates for drawing; do not mix world and local coordinates.
- Be careful with `superMeter.add()` calls: the plan defines exact values (+1 landing, +0.5 on hit taken, paused on block).
