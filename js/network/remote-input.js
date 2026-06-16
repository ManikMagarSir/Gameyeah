import { decodeInput } from './protocol.js';

export class RemoteInput {
  constructor() {
    this.queue = [];
  }

  push(bits) {
    this.queue.push(decodeInput(bits));
  }

  shift() {
    if (this.queue.length === 0) return null;
    return this.queue.shift();
  }

  clear() {
    this.queue = [];
  }
}
