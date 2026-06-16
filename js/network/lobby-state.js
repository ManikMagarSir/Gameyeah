import { GameClient } from './client.js';
import { encodeInput } from './protocol.js';
import { RemoteInput } from './remote-input.js';
import { Netcode } from './netcode.js';

export class LobbyState {
  constructor(stateManager, input, sound) {
    this.stateManager = stateManager;
    this.input = input;
    this.sound = sound;
    this.client = new GameClient('/ws');
    this.code = '';
    this.slot = null;
    this.status = 'idle';
    this.errorMsg = '';
    this.errorTimer = 0;
    this.remoteInput = new RemoteInput();
    this.netcode = new Netcode();
    this.animAlpha = 1;
    this.joinCode = '';
    this._joinListener = null;
    this.setupHandlers();
  }

  setupHandlers() {
    this.client.on('room_created', (msg) => {
      this.code = msg.code;
      this.slot = msg.slot;
      this.status = 'waiting';
    });

    this.client.on('room_joined', (msg) => {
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
      this.setError('Opponent disconnected');
      this.status = 'idle';
    });

    this.client.on('match_start', (msg) => {
      // Only handle match_start if we're still in lobby (e.g. fast-start edge case)
      if (this.stateManager.currentStateName !== 'lobby') return;
      const fightState = this.stateManager.states['fight'];
      if (fightState) {
        fightState.multiplayerSeed = msg.seed;
        fightState.multiplayerSlot = this.slot;
        fightState.remoteInput = this.remoteInput;
        fightState.netcode = this.netcode;
        fightState.multiplayerClient = this.client;
        fightState.setCharactersFromNames(msg.p1Char, msg.p2Char);
        this.stateManager.transition('fight');
      }
    });

    this.client.on('remote_input', (msg) => {
      this.remoteInput.push(msg.bits);
      this.netcode.acceptRemoteInput();
    });

    this.client.on('error', (msg) => {
      this.setError(msg.reason);
      if (this.status === 'joining_submit') {
        this.status = 'idle';
        this.joinCode = '';
      }
    });
  }

  setError(msg) {
    this.errorMsg = msg;
    this.errorTimer = 3;
  }

  enter() {
    this.client.connect();
    this.code = '';
    this.slot = null;
    this.status = 'idle';
    this.animAlpha = 1;
  }

  exit() {
    if (this._joinListener) {
      window.removeEventListener('keydown', this._joinListener);
      this._joinListener = null;
    }
  }

  update(dt) {
    if (this.errorTimer > 0) {
      this.errorTimer -= dt;
      if (this.errorTimer <= 0) this.errorMsg = '';
    }

    if (this.status === 'idle') {
      if (this.input.menuConfirm) {
        this.client.send({ type: 'create_room' });
      }
      if (this.input.justPressed(' ')) {
        this.client.close();
        this.status = 'local';
      }
      if (this.input.justPressed('j') || this.input.justPressed('J')) {
        this.status = 'joining';
        this.joinCode = '';
        this._joinListener = (e) => {
          if (this.status !== 'joining') return;
          e.preventDefault();
          if (e.key === 'Enter') {
            if (this.joinCode.length >= 4) {
              this.status = 'joining_submit';
              this.client.send({ type: 'join_room', code: this.joinCode });
              window.removeEventListener('keydown', this._joinListener);
              this._joinListener = null;
            }
          } else if (e.key === 'Escape') {
            this.status = 'idle';
            this.joinCode = '';
            window.removeEventListener('keydown', this._joinListener);
            this._joinListener = null;
          } else if (e.key === 'Backspace') {
            this.joinCode = this.joinCode.slice(0, -1);
          } else if (e.key.length === 1 && this.joinCode.length < 6) {
            this.joinCode += e.key.toUpperCase();
          }
        };
        window.addEventListener('keydown', this._joinListener);
      }
    } else if (this.status === 'joining') {
      // Key input handled by listener
    } else if (this.status === 'joining_submit') {
      // Waiting for server response (room_joined or error)
    } else if (this.status === 'local') {
      if (this.input.menuBack) {
        this.status = 'idle';
      }
    } else if (this.status === 'waiting') {
      if (this.input.menuBack) {
        this.client.send({ type: 'leave_room' });
        this.status = 'idle';
        this.code = '';
      }
    } else if (this.status === 'ready') {
      // Handled by main.js override
    }
  }

  render(ctx) {
    const w = 960, h = 540;
    ctx.fillStyle = '#0d0d1a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(30, 30, 80, 0.5)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = 'bold 48px sans-serif';
    ctx.fillStyle = '#ecf0f1';
    ctx.fillText('FIGHTER LOBBY', w / 2, h / 2 - 100);

    if (this.status === 'idle') {
      ctx.font = 'bold 24px sans-serif';
      ctx.fillStyle = '#2ecc71';
      ctx.fillText('Press ENTER to Create Room', w / 2, h / 2 - 30);

      ctx.font = 'bold 24px sans-serif';
      ctx.fillStyle = '#3498db';
      ctx.fillText('Press J to Join a Room', w / 2, h / 2 + 20);

      ctx.font = '20px sans-serif';
      ctx.fillStyle = '#7f8c8d';
      ctx.fillText('--- or ---', w / 2, h / 2 + 60);

      ctx.font = 'bold 24px sans-serif';
      ctx.fillStyle = '#e67e22';
      ctx.fillText('Press SPACE for Local Play', w / 2, h / 2 + 100);
    } else if (this.status === 'joining') {
      ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle = '#ecf0f1';
      ctx.fillText('Enter Room Code', w / 2, h / 2 - 40);

      const display = this.joinCode + (Math.floor(performance.now() / 500) % 2 === 0 ? '\u2588' : '');
      ctx.font = 'bold 48px sans-serif';
      ctx.fillStyle = '#f1c40f';
      ctx.fillText(display, w / 2, h / 2 + 15);

      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#7f8c8d';
      ctx.fillText('Type the 5-character code. Press ENTER to join, ESC to cancel.', w / 2, h / 2 + 60);
    } else if (this.status === 'joining_submit') {
      ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle = '#f39c12';
      ctx.fillText('Joining room ' + this.joinCode + '...', w / 2, h / 2);
    } else if (this.status === 'local') {
      ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle = '#e67e22';
      ctx.fillText('LOCAL PLAY', w / 2, h / 2 - 10);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#7f8c8d';
      ctx.fillText('Press ESC to go back.', w / 2, h / 2 + 30);
    } else if (this.status === 'waiting') {
      ctx.font = 'bold 32px sans-serif';
      ctx.fillStyle = '#f1c40f';
      ctx.fillText('ROOM CODE', w / 2, h / 2 - 60);

      ctx.font = 'bold 64px sans-serif';
      ctx.fillStyle = '#3498db';
      ctx.fillText(this.code, w / 2, h / 2 + 10);

      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#7f8c8d';
      ctx.fillText('Tell your opponent to press J and type this code.', w / 2, h / 2 + 60);
      ctx.fillText('Press ESC to leave the room.', w / 2, h / 2 + 90);
    } else if (this.status === 'ready') {
      ctx.font = 'bold 32px sans-serif';
      ctx.fillStyle = '#f1c40f';
      ctx.fillText('ROOM CODE', w / 2, h / 2 - 60);
      ctx.fillText(this.code, w / 2, h / 2 + 10);
      ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle = '#2ecc71';
      ctx.fillText('Opponent joined! Press ENTER to continue.', w / 2, h / 2 + 70);
    }

    if (this.errorMsg) {
      ctx.font = 'bold 18px sans-serif';
      ctx.fillStyle = '#e74c3c';
      ctx.fillText(this.errorMsg, w / 2, h / 2 + 130);
    }
  }
}
