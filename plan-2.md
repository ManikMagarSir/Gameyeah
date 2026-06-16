# Multiplayer Implementation Plan (Executable for Agentic AI)

## Objective
Add online multiplayer (room-based, 2 players, WebSocket) to the existing local fighting game. Do not modify core fighting mechanics unless required for determinism. All changes must preserve existing local gameplay as fallback.

---

## File Layout (exact paths)

Create these new files:
- `server/package.json`
- `server/tsconfig.json`
- `server/src/index.ts`
- `server/src/room.ts`
- `server/src/protocol.ts`
- `js/network/client.ts`
- `js/network/remote-input.ts`
- `js/network/protocol.ts`
- `js/network/lobby-state.ts`
- `js/network/netcode.ts`

Modify these existing files:
- `js/main.js`
- `js/input.js`
- `js/character-select.js`
- `js/fight.js`
- `package.json` (add workspace dependency on server if needed, or leave separate)
- `vite.config.js` (add proxy for WS in dev)
- `index.html` (update title/loading to show lobby first)
- `style.css` (add lobby overlay styles)

---

## Step 1: Package / Config Setup

### `server/package.json`
```json
{
  "name": "rpg-server",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  },
  "dependencies": {
    "ws": "^8.16.0"
  },
  "devDependencies": {
    "tsx": "^4.7.0",
    "typescript": "^5.5.0"
  }
}
```

### `server/tsconfig.json`
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ES2020",
    "moduleResolution": "bundler",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true
  },
  "include": ["src"]
}
```

### `package.json` (root)
Add:
```json
{
  "scripts": {
    "server": "cd server && npm install && npm run dev",
    "dev:mp": "vite --mode multiplayer",
    "build": "tsc -p server/tsconfig.json && vite build"
  }
}
```

### `vite.config.js`
Add proxy for WS in dev so browser connects to same origin:
```js
export default {
  server: {
    proxy: {
      '/ws': {
        target: 'ws://localhost:3000',
        ws: true,
      },
    },
  },
}
```

---

## Step 2: Server Protocol (shared types)

### `js/network/protocol.ts`
Export plain object type placeholders. No runtime code.

```ts
export type Message =
  | { type: 'create_room' }
  | { type: 'join_room'; code: string }
  | { type: 'leave_room' }
  | { type: 'opponent_joined' }
  | { type: 'opponent_left' }
  | { type: 'char_select_update'; slot: 0 | 1; charName: string }
  | { type: 'start_match'; seed: number; p1Char: string; p2Char: string }
  | { type: 'input_frame'; frame: number; bits: number }
  | { type: 'remote_input'; frame: number; bits: number }
  | { type: 'opponent_disconnected' }
  | { type: 'error'; reason: string };

export const INPUT_BITS = {
  LEFT: 0,
  RIGHT: 1,
  JUMP: 2,
  BLOCK: 3,
  ATTACK: 4,
  SPECIAL: 5,
  SUPER: 6,
} as const;

export function encodeInput(input: {
  left: boolean;
  right: boolean;
  jump: boolean;
  block: boolean;
  attack: boolean;
  special: boolean;
  super: boolean;
}): number {
  let bits = 0;
  if (input.left) bits |= 1 << INPUT_BITS.LEFT;
  if (input.right) bits |= 1 << INPUT_BITS.RIGHT;
  if (input.jump) bits |= 1 << INPUT_BITS.JUMP;
  if (input.block) bits |= 1 << INPUT_BITS.BLOCK;
  if (input.attack) bits |= 1 << INPUT_BITS.ATTACK;
  if (input.special) bits |= 1 << INPUT_BITS.SPECIAL;
  if (input.super) bits |= 1 << INPUT_BITS.SUPER;
  return bits;
}

export function decodeInput(bits: number): {
  left: boolean;
  right: boolean;
  jump: boolean;
  block: boolean;
  attack: boolean;
  special: boolean;
  super: boolean;
} {
  return {
    left: !!(bits & (1 << INPUT_BITS.LEFT)),
    right: !!(bits & (1 << INPUT_BITS.RIGHT)),
    jump: !!(bits & (1 << INPUT_BITS.JUMP)),
    block: !!(bits & (1 << INPUT_BITS.BLOCK)),
    attack: !!(bits & (1 << INPUT_BITS.ATTACK)),
    special: !!(bits & (1 << INPUT_BITS.SPECIAL)),
    super: !!(bits & (1 << INPUT_BITS.SUPER)),
  };
}
```

---

## Step 3: Server Implementation

### `server/src/protocol.ts`
Copy `encodeInput`/`decodeInput` logic from client protocol. Keeps server self-contained.

```ts
export const INPUT_BITS = {
  LEFT: 0,
  RIGHT: 1,
  JUMP: 2,
  BLOCK: 3,
  ATTACK: 4,
  SPECIAL: 5,
  SUPER: 6,
} as const;

export function encodeInput(input: {
  left: boolean;
  right: boolean;
  jump: boolean;
  block: boolean;
  attack: boolean;
  special: boolean;
  super: boolean;
}): number { /* same logic as client */ }

export function decodeInput(bits: number) { /* same logic as client */ }
```

### `server/src/room.ts`
Manage a single match room. Store only relay data, NOT game state.

```ts
import { WebSocket } from 'ws';
import { encodeInput, decodeInput, INPUT_BITS } from './protocol.js';

export type RoomPlayer = {
  ws: WebSocket;
  slot: 0 | 1;
  charName: string | null;
  confirmed: boolean;
};

export class Room {
  readonly code: string;
  private players: (RoomPlayer | null)[] = [null, null];
  private frame = 0;
  private seed = 0;
  private started = false;
  private inputBuffer = new Map<number, { slot: 0 | 1; bits: number }>();

  constructor(code: string) {
    this.code = code;
  }

  addPlayer(ws: WebSocket): 0 | 1 | null {
    if (this.players[0] == null) {
      this.players[0] = { ws, slot: 0, charName: null, confirmed: false };
      return 0;
    }
    if (this.players[1] == null) {
      this.players[1] = { ws, slot: 1, charName: null, confirmed: false };
      return 1;
    }
    return null;
  }

  removePlayer(slot: 0 | 1) {
    this.players[slot] = null;
  }

  getPlayer(slot: 0 | 1) {
    return this.players[slot];
  }

  isFull() {
    return this.players[0] != null && this.players[1] != null;
  }

  setSeed(seed: number) {
    this.seed = seed;
  }

  getSeed() {
    return this.seed;
  }

  setStarted() {
    this.started = true;
  }

  isStarted() {
    return this.started;
  }

  recordInput(frame: number, slot: 0 | 1, bits: number) {
    this.inputBuffer.set(frame, { slot, bits });
  }

  getInputsForFrame(frame: number): [number, number] | null {
    const a = this.inputBuffer.get(frame);
    const b = this.inputBuffer.get(frame);
    // Since slots are fixed 0 and 1, fetch both:
    const s0 = this.inputBuffer.get(frame)?.slot === 0 ? this.inputBuffer.get(frame)!.bits : null;
    const s1 = this.inputBuffer.get(frame)?.slot === 1 ? this.inputBuffer.get(frame)!.bits : null;
    if (s0 != null && s1 != null) {
      return [s0, s1];
    }
    return null;
  }

  advanceFrame() {
    this.frame++;
  }

  getFrame() {
    return this.frame;
  }
}
```

### `server/src/index.ts`
Main WebSocket server.

```ts
import { WebSocketServer, WebSocket } from 'ws';
import { Room } from './room.js';

const wss = new WebSocketServer({ port: 3000 });
const rooms = new Map<string, Room>();

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function send(ws: WebSocket, msg: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

wss.on('connection', (ws) => {
  console.log('client connected');

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg.type) {
      case 'create_room': {
        const code = generateCode();
        const room = new Room(code);
        rooms.set(code, room);
        const slot = room.addPlayer(ws);
        send(ws, { type: 'room_created', code, slot });
        console.log(`room ${code} created, slot ${slot}`);
        break;
      }
      case 'join_room': {
        const room = rooms.get(msg.code);
        if (!room) {
          send(ws, { type: 'error', reason: 'room_not_found' });
          return;
        }
        if (room.isFull()) {
          send(ws, { type: 'error', reason: 'room_full' });
          return;
        }
        const slot = room.addPlayer(ws)!;
        send(ws, { type: 'room_joined', code: msg.code, slot });
        const other = room.getPlayer(slot === 0 ? 1 : 0);
        if (other) send(other.ws, { type: 'opponent_joined' });
        console.log(`player joined ${msg.code}, slot ${slot}`);
        break;
      }
      case 'start_match': {
        // Find which room this socket belongs to
        let targetRoom: Room | undefined;
        for (const r of rooms.values()) {
          if (r.getPlayer(0)?.ws === ws || r.getPlayer(1)?.ws === ws) {
            targetRoom = r;
            break;
          }
        }
        if (!targetRoom) return;
        // Broadcast match start to both with seed
        const seed = Math.floor(Math.random() * 2 ** 31);
        targetRoom.setSeed(seed);
        targetRoom.setStarted();
        const p1 = targetRoom.getPlayer(0);
        const p2 = targetRoom.getPlayer(1);
        const payload = {
          type: 'match_start',
          seed,
          p1Char: msg.p1Char,
          p2Char: msg.p2Char,
          startFrame: 0,
        };
        if (p1) send(p1.ws, payload);
        if (p2) send(p2.ws, payload);
        break;
      }
      case 'input_frame': {
        let targetRoom: Room | undefined;
        for (const r of rooms.values()) {
          if (r.getPlayer(0)?.ws === ws || r.getPlayer(1)?.ws === ws) {
            targetRoom = r;
            break;
          }
        }
        if (!targetRoom) return;
        const slot = targetRoom.getPlayer(0)?.ws === ws ? 0 : 1;
        targetRoom.recordInput(msg.frame, slot, msg.bits);

        // Relay to opponent
        const opponentSlot = slot === 0 ? 1 : 0;
        const opponent = targetRoom.getPlayer(opponentSlot);
        if (opponent) {
          send(opponent.ws, { type: 'remote_input', frame: msg.frame, bits: msg.bits, from: slot });
        }
        break;
      }
      case 'char_select_update': {
        let targetRoom: Room | undefined;
        for (const r of rooms.values()) {
          if (r.getPlayer(0)?.ws === ws || r.getPlayer(1)?.ws === ws) {
            targetRoom = r;
            break;
          }
        }
        if (!targetRoom) return;
        const slot = targetRoom.getPlayer(0)?.ws === ws ? 0 : 1;
        const opponentSlot = slot === 0 ? 1 : 0;
        const opponent = targetRoom.getPlayer(opponentSlot);
        if (opponent) {
          send(opponent.ws, { type: 'char_select_update', slot, charName: msg.charName });
        }
        break;
      }
    }
  });

  ws.on('close', () => {
    console.log('client disconnected');
    // Find room and notify opponent
    for (const r of rooms.values()) {
      const p0 = r.getPlayer(0);
      const p1 = r.getPlayer(1);
      if (p0?.ws === ws || p1?.ws === ws) {
        const slot = p0?.ws === ws ? 0 : 1;
        r.removePlayer(slot);
        const opponentSlot = slot === 0 ? 1 : 0;
        const opponent = r.getPlayer(opponentSlot);
        if (opponent) {
          send(opponent.ws, { type: 'opponent_disconnected' });
          send(opponent.ws, { type: 'opponent_left' });
        }
        // Delete empty rooms
        if (!r.getPlayer(0) && !r.getPlayer(1)) {
          rooms.delete(r.code);
        }
        break;
      }
    }
  });
});

console.log('server listening on :3000');
```

---

## Step 4: Client Network Layer

### `js/network/client.ts`

```ts
export class GameClient {
  private ws: WebSocket | null = null;
  private handlers = new Map<string, ((msg: unknown) => void)[]>();
  private reconnectAttempts = 0;
  private url: string;

  constructor(url: string) {
    this.url = url;
  }

  connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = this.url || `${protocol}//${location.host}/ws`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      console.log('ws connected');
      this.reconnectAttempts = 0;
    };

    this.ws.onmessage = (ev) => {
      let msg: unknown;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      const type = (msg as { type?: string }).type;
      if (type) {
        const fns = this.handlers.get(type) || [];
        for (const fn of fns) fn(msg);
      }
    };

    this.ws.onclose = () => {
      console.log('ws closed, retrying...');
      this.reconnectAttempts++;
      if (this.reconnectAttempts < 5) {
        const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 10000);
        setTimeout(() => this.connect(), delay);
      }
    };
  }

  on(type: string, fn: (msg: unknown) => void) {
    const arr = this.handlers.get(type) || [];
    arr.push(fn);
    this.handlers.set(type, arr);
  }

  send(msg: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  close() {
    this.ws?.close();
  }
}
```

### `js/network/remote-input.ts`

```ts
import { decodeInput, INPUT_BITS } from './protocol.js';

export class RemoteInput {
  private buffer = new Map<number, ReturnType<typeof decodeInput>>();

  setFrame(frame: number, bits: number) {
    this.buffer.set(frame, decodeInput(bits));
  }

  getForFrame(frame: number) {
    return this.buffer.get(frame) || null;
  }
}
```

### `js/network/netcode.ts`

```ts
export class Netcode {
  private localFrame = 0;
  private remoteFrame = 0;
  private readonly inputDelay = 2; // frames
  private paused = false;

  get localFrameNumber() { return this.localFrame; }
  get isPaused() { return this.paused; }

  tick() {
    this.localFrame++;
  }

  waitForRemote() {
    // Returns true if we should stall this frame
    const required = this.localFrame - this.inputDelay;
    if (this.remoteFrame < required) {
      this.paused = true;
      return true;
    }
    this.paused = false;
    return false;
  }

  acceptRemoteInput(frame: number) {
    if (frame > this.remoteFrame) {
      this.remoteFrame = frame;
    }
  }
}
```

---

## Step 5: Lobby State

### `js/network/lobby-state.ts`

```ts
import { GameClient } from './client.js';
import { State } from './state-manager.js';
import { encodeInput } from './protocol.js';
import { RemoteInput } from './remote-input.js';
import { Netcode } from './netcode.js';
import { SoundManager } from '../sound.js';

export class LobbyState implements State {
  private client: GameClient;
  private input: any; // Input
  private sound: SoundManager;
  private code = '';
  private slot: 0 | 1 | null = null;
  private status = 'idle'; // idle | waiting | ready | error
  private errorMsg = '';
  private remoteInput = new RemoteInput();
  private netcode = new Netcode();
  private animAlpha = 1;

  constructor(stateManager: any, input: any, sound: SoundManager) {
    this.stateManager = stateManager;
    this.input = input;
    this.sound = sound;
    this.client = new GameClient('/ws');
    this.setupHandlers();
  }

  private stateManager: any;

  setupHandlers() {
    this.client.on('room_created', (msg: any) => {
      this.code = msg.code;
      this.slot = msg.slot;
      this.status = 'waiting';
    });

    this.client.on('room_joined', (msg: any) => {
      this.code = msg.code;
      this.slot = msg.slot;
      this.status = 'waiting';
    });

    this.client.on('opponent_joined', () => {
      this.status = 'ready';
    });

    this.client.on('opponent_left', () => {
      this.status = 'waiting';
    });

    this.client.on('opponent_disconnected', () => {
      this.status = 'idle';
      this.errorMsg = 'Opponent disconnected';
      setTimeout(() => { this.errorMsg = ''; }, 3000);
    });

    this.client.on('match_start', (msg: any) => {
      // Delegate to fight state - see main.js wiring
      this.stateManager.currentState.startMultiplayerMatch?.(msg);
    });

    this.client.on('remote_input', (msg: any) => {
      this.remoteInput.setFrame(msg.frame, msg.bits);
      this.netcode.acceptRemoteInput(msg.frame);
    });

    this.client.on('error', (msg: any) => {
      this.errorMsg = msg.reason;
      setTimeout(() => { this.errorMsg = ''; }, 3000);
    });
  }

  enter() {
    this.client.connect();
    this.code = '';
    this.slot = null;
    this.status = 'idle';
  }

  exit() {
    this.client.close();
  }

  update(dt: number) {
    if (this.status === 'idle') {
      if (this.input.menuConfirm) {
        this.client.send({ type: 'create_room' });
      }
    } else if (this.status === 'waiting') {
      if (this.input.menuBack) {
        this.client.send({ type: 'leave_room' });
        this.status = 'idle';
        this.code = '';
      }
    } else if (this.status === 'ready') {
      if (this.input.menuConfirm) {
        // Determine chars from character select indices (need to lift into state)
        // Or briefly switch to char select then auto-start
        this.stateManager.transition('character-select');
      }
    }
  }

  render(ctx: CanvasRenderingContext2D) {
    const w = 960, h = 540;
    ctx.fillStyle = '#0d0d1a';
    ctx.fillRect(0, 0, w, h);

    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ecf0f1';
    ctx.fillText('FIGHTER LOBBY', w / 2, h / 2 - 60);

    if (this.status === 'idle') {
      ctx.font = '20px sans-serif';
      ctx.fillStyle = '#2ecc71';
      ctx.fillText('Press ENTER to Create Room', w / 2, h / 2);
    } else {
      ctx.font = 'bold 24px sans-serif';
      ctx.fillStyle = '#3498db';
      ctx.fillText(`Room Code: ${this.code}`, w / 2, h / 2 - 10);
      if (this.status === 'waiting') {
        ctx.font = '16px sans-serif';
        ctx.fillStyle = '#7f8c8d';
        ctx.fillText('Share code with opponent. Press ESC to leave.', w / 2, h / 2 + 30);
      } else if (this.status === 'ready') {
        ctx.fillStyle = '#2ecc71';
        ctx.fillText('Opponent joined! Press ENTER to continue.', w / 2, h / 2 + 30);
      }
    }

    if (this.errorMsg) {
      ctx.fillStyle = '#e74c3c';
      ctx.fillText(this.errorMsg, w / 2, h / 2 + 80);
    }
  }
}
```

---

## Step 6: Update `js/main.js`

Key changes:
1. Add `LobbyState` import and instantiation.
2. Route initial state to `lobby` by default.
3. On multiplayer match start, pass network data into `FightState`.
4. Provide `startMultiplayerMatch(msg)` on `FightState`.
5. In game loop, if multiplayer slot set, feed remote inputs into fighters.

Exact modified sections:

```ts
import { LobbyState } from './network/lobby-state.js';

// In init():
const lobby = new LobbyState(stateManager, input, sound);
const charSelect = new CharacterSelectState(stateManager, input, sound);
const fightState = new FightState(stateManager, input, sound);

stateManager.add('lobby', lobby);
stateManager.add('character-select', charSelect);
stateManager.add('fight', fightState);

stateManager.start('lobby');

// Add multiplayer bridge on FightState prototype:
fightState.startMultiplayerMatch = function (msg: { seed: number; p1Char: string; p2Char: string }) {
  // Use the chars passed by server
  this.setCharacters(
    characters.find(c => c.name === msg.p1Char) || characters[0],
    characters.find(c => c.name === msg.p2Char) || characters[1]
  );
  this.netcode = new Netcode(); // or assign to this
  this.remoteInput = new RemoteInput();
  this.multiplayerSeed = msg.seed;
  this.multiplayerSlot = lobby.slot; // need to expose or store
};
```

---

## Step 7: Update `js/fight.js`

Add multiplayer fields to `FightState` constructor:
```ts
this.multiplayerSeed = 0;
this.multiplayerSlot: 0 | 1 | null = null;
this.remoteInput: RemoteInput | null = null;
this.netcode: Netcode | null = null;
```

In `enter()`, if `multiplayerSeed != 0`, do not reset to local defaults; keep chars from server.

In `update(dt)`:
```ts
if (this.netcode && this.multiplayerSlot != null) {
  const localSlot = this.multiplayerSlot;
  const remoteSlot = localSlot === 0 ? 1 : 0;
  const localFighter = localSlot === 0 ? this.fighter1 : this.fighter2;
  const remoteFighter = remoteSlot === 0 ? this.fighter1 : this.fighter2;

  if (this.netcode.waitForRemote()) {
    // Stall; do not update fighters this frame
    return;
  }

  const frame = this.netcode.localFrameNumber;
  const remoteInput = this.remoteInput?.getForFrame(frame) || {
    left: false, right: false, jump: false, block: false, attack: false, special: false, super: false
  };

  // Feed local and remote into respective fighters
  const localInput = this.input.p1; // if slot 0, else adapt dynamically
  const p1Input = localSlot === 0 ? localInput : remoteInput;
  const p2Input = localSlot === 1 ? localInput : remoteInput;

  this.fighter1.update(dt, p1Input, this.fighter2);
  this.fighter2.update(dt, p2Input, this.fighter1);

  // Send local input for this frame
  const bits = encodeInput(localInput);
  lobby.client.send({ type: 'input_frame', frame, bits });

  this.netcode.tick();
} else {
  // Original local code
  this.fighter1.update(dt, this.input.p1, this.fighter2);
  this.fighter2.update(dt, this.input.p2, this.fighter1);
}
```

---

## Step 8: Networked Character Select

Modify `js/character-select.js`:

Add in `update()`:
```ts
if (lobby.slot != null && this.input.p1) {
  const bits = encodeInput({
    left: p1Left, right: p1Right,
    jump: false, block: false,
    attack: this.p1Confirmed,
    special: false, super: false,
  });
  lobby.client.send({ type: 'char_select_update', slot: lobby.slot, charName: characters[localIndex].name });
}
```

Listen for `char_select_update` from client and move remote cursor:
```ts
this.client.on('char_select_update', (msg: any) => {
  if (msg.slot === 0) this.p1RemoteIndex = characters.findIndex(c => c.name === msg.charName);
  else this.p2RemoteIndex = characters.findIndex(c => c.name === msg.charName);
});
```

Render remote cursors with different color labels (P1 vs P2 remote).

---

## Step 9: Determinism Validation

Before launch, run a determinism test in Node:
- File: `server/test-determinism.ts`
- Import the same `Fighter` class compiled to JS (or a simplified JS version).
- Run 10,000 frames with the same input sequence.
- Hash final `[{x, y, hp, state}]` and ensure identical across runs.

Example test command:
```
cd server && npx tsx test-determinism.ts
```

If hash mismatches, identify non-deterministic operations (use `performance.now()`, unseeded `Math.random()`, object mutation order) and fix.

---

## Step 10: Deployment Runbook

Run locally:
```bash
npm install
npm run server   # Node WebSocket on :3000
npm run dev:mp   # Vite with WS proxy
```

Production build:
```bash
npm run build    # builds server TS + client bundle
node server/dist/index.js
SERVE_PORT=3000 npx serve dist
```

Environment variables:
- `PORT` (server HTTP/WS port, default 3000)
- `CLIENT_ORIGIN` (CORS / allowed origins for WS)

---

## Acceptance Criteria

1. Agent can generate all files above verbatim and the game runs.
2. Two browser tabs can create/join a room, select characters, and fight.
3. Fight state is synchronized (HP, positions, projectiles) between tabs.
4. Disconnect shows "Opponent disconnected" and returns to lobby.
5. If one tab closes, the other returns to idle lobby state.
6. Determinism test passes (hash stable over 1000 frames).
