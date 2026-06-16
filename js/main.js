import anime from 'animejs';
import { Input } from './input.js';
import { StateManager } from './state-manager.js';
import { CharacterSelectState } from './character-select.js';
import { FightState } from './fight.js';
import { characters } from './characters/index.js';
import { SoundManager } from './sound.js';
import { LobbyState } from './network/lobby-state.js';

const GAME_WIDTH = 960;
const GAME_HEIGHT = 540;

const loadingEl = document.getElementById('loading');

async function init() {
  const canvas = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = GAME_WIDTH * dpr;
  canvas.height = GAME_HEIGHT * dpr;
  canvas.style.width = GAME_WIDTH + 'px';
  canvas.style.height = GAME_HEIGHT + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const container = document.getElementById('game-container');
  container.appendChild(canvas);

  function resize() {
    const maxW = window.innerWidth;
    const maxH = window.innerHeight;
    const scale = Math.min(maxW / GAME_WIDTH, maxH / GAME_HEIGHT);
    canvas.style.width = `${Math.floor(GAME_WIDTH * scale)}px`;
    canvas.style.height = `${Math.floor(GAME_HEIGHT * scale)}px`;
  }
  window.addEventListener('resize', resize);
  resize();

  if (loadingEl) loadingEl.style.display = 'none';

  const input = new Input();
  const sound = new SoundManager();
  const stateManager = new StateManager();

  const lobby = new LobbyState(stateManager, input, sound);
  const charSelect = new CharacterSelectState(stateManager, input, sound);
  const fightState = new FightState(stateManager, input, sound);

  stateManager.add('lobby', lobby);
  stateManager.add('character-select', charSelect);
  stateManager.add('fight', fightState);

  canvas.addEventListener('click', () => sound.resume());
  document.addEventListener('keydown', () => sound.resume(), { once: true });

  charSelect.setAnime(anime);

  const originalLobbyUpdate = lobby.update.bind(lobby);
  lobby.update = function (dt) {
    if (lobby.status === 'ready' && lobby.input.menuConfirm) {
      lobby.status = 'transitioning';
      charSelect.setClient(lobby.client, lobby.slot);
      stateManager.transition('character-select');
      return;
    }
    if (lobby.status === 'local') {
      charSelect.setClient(null);
      stateManager.transition('character-select');
      return;
    }
    originalLobbyUpdate(dt);
  };

  const originalCharSelectUpdate = charSelect.update.bind(charSelect);
  charSelect.update = function (dt) {
    if (charSelect.transitioning) {
      charSelect.countdown -= dt;
      if (charSelect.countdown <= 0) {
        if (charSelect._matchStartMsg) {
          const msg = charSelect._matchStartMsg;
          fightState.multiplayerSeed = msg.seed;
          fightState.multiplayerSlot = lobby.slot;
          fightState.remoteInput = lobby.remoteInput;
          fightState.netcode = lobby.netcode;
          fightState.multiplayerClient = lobby.client;
          fightState.setCharactersFromNames(msg.p1Char, msg.p2Char);
          charSelect._matchStartMsg = null;
        } else if (lobby.slot != null) {
          lobby.client.send({
            type: 'start_match',
            p1Char: characters[charSelect.p1Index].name,
            p2Char: characters[charSelect.p2Index].name,
          });
          fightState.multiplayerSeed = 1;
          fightState.multiplayerSlot = lobby.slot;
          fightState.remoteInput = lobby.remoteInput;
          fightState.netcode = lobby.netcode;
          fightState.multiplayerClient = lobby.client;
          fightState.setCharacters(characters[charSelect.p1Index], characters[charSelect.p2Index]);
        } else {
          fightState.setCharacters(
            characters[charSelect.p1Index],
            characters[charSelect.p2Index]
          );
        }
        stateManager.transition('fight');
      }
    } else {
      originalCharSelectUpdate(dt);
    }
  };

  stateManager.start('lobby');

  let lastTime = performance.now();
  function gameLoop(time) {
    const rawDt = (time - lastTime) / 1000;
    lastTime = time;
    const dt = Math.min(rawDt, 0.05);

    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    stateManager.update(dt);
    stateManager.render(ctx);

    input.endFrame();
    requestAnimationFrame(gameLoop);
  }
  requestAnimationFrame(gameLoop);
}

init().catch(err => {
  console.error('Game init failed:', err);
  if (loadingEl) {
    loadingEl.textContent = 'FAILED TO LOAD: ' + err.message;
    loadingEl.style.color = '#e74c3c';
  }
});
