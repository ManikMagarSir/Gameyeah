import { WebSocket } from 'ws';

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
  private inputBuffer0 = new Map<number, number>();
  private inputBuffer1 = new Map<number, number>();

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
    if (slot === 0) {
      this.inputBuffer0.set(frame, bits);
    } else {
      this.inputBuffer1.set(frame, bits);
    }
  }

  getInputsForFrame(frame: number): [number, number] | null {
    const s0 = this.inputBuffer0.get(frame);
    const s1 = this.inputBuffer1.get(frame);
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
