export class Netcode {
  constructor() {
    this.inputDelay = 2;
    this._framesBuffered = 0;
    this._paused = false;
  }

  get isPaused() { return this._paused; }

  waitForRemote() {
    if (this._framesBuffered < this.inputDelay) {
      this._paused = true;
      return true;
    }
    this._paused = false;
    return false;
  }

  acceptRemoteInput() {
    this._framesBuffered++;
  }

  consumeInput() {
    this._framesBuffered--;
  }

  reset() {
    this._framesBuffered = 0;
    this._paused = false;
  }
}
