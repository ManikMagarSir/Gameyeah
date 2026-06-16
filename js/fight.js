import { Fighter, GROUND_Y, STAGE_LEFT, STAGE_RIGHT } from './fighter.js';
import { ParticleSystem } from './particles.js';
import { numColor } from './color-utils.js';
import { encodeInput } from './network/protocol.js';
import { characters } from './characters/index.js';

export class FightState {
  constructor(stateManager, input, soundManager) {
    this.stateManager = stateManager;
    this.input = input;
    this.sound = soundManager;
    this.fighter1 = null;
    this.fighter2 = null;
    this.p1Char = null;
    this.p2Char = null;
    this.multiplayerSeed = 0;
    this.multiplayerSlot = null;
    this.remoteInput = null;
    this.netcode = null;
    this.multiplayerClient = null;

    this.round = 1;
    this.maxRounds = 3;
    this.roundTimer = 99;
    this.phase = 'intro';
    this.phaseTimer = 0;
    this.message = '';
    this.messageTimer = 0;

    this.shakeX = 0;
    this.shakeY = 0;
    this.screenShake = 0;
    this.hitstopTimer = 0;
    this.screenFlash = 0;

    this.particles = new ParticleSystem();

    this.hitCounts = [0, 0];
    this.superCutscene = null;
    this._superWasActive = [false, false];
    this._superCutscenePending = false;
    this._superCutsceneTimer = 0;
    this._superPendingAttacker = null;
    this.hitCounts = [0, 0];
    this._prevTimerSecond = 99;
    this._prevP1ProjCount = 0;
    this._prevP2ProjCount = 0;
    this._prevMeterFull1 = false;
    this._prevMeterFull2 = false;
    if (this.remoteInput) this.remoteInput.clear();
    if (this.netcode) this.netcode.reset();
  }

  enter() {
  }

  exit() {
    this.sound.stopBGM();
  }

  setCharacters(char1, char2) {
    this.p1Char = char1;
    this.p2Char = char2;
    this.fighter1 = new Fighter(char1, 0);
    this.fighter2 = new Fighter(char2, 1);
    this.sound.startBGM();
    this.startRound();
  }

  setCharactersFromNames(name1, name2) {
    const c1 = characters.find(c => c.name === name1);
    const c2 = characters.find(c => c.name === name2);
    if (c1 && c2) {
      this.setCharacters(c1, c2);
    }
  }

  startRound() {
    this.fighter1.reset(200);
    this.fighter2.reset(760);
    this.fighter1.facingRight = true;
    this.fighter2.facingRight = false;
    this.roundTimer = 99;
    this.phase = 'intro';
    this.phaseTimer = 0;
    this.message = 'ROUND ' + this.round;
    this.messageTimer = 2;
    this._prevTimerSecond = 99;
    this._prevP1ProjCount = 0;
    this._prevP2ProjCount = 0;
    this._prevMeterFull1 = false;
    this._prevMeterFull2 = false;
    if (this.remoteInput) this.remoteInput.clear();
    if (this.netcode) this.netcode.reset();
  }

  update(dt) {
    if (this.multiplayerSlot != null) {
      dt = 1 / 60;
    }
    if (this.superCutscene) {
      this.updateSuperCutscene(dt);
      return;
    }

    if (this.screenFlash > 0) this.screenFlash -= dt;
    if (this.screenShake > 0) {
      this.screenShake -= dt;
      this.shakeX = (Math.random() - 0.5) * this.screenShake * 8;
      this.shakeY = (Math.random() - 0.5) * this.screenShake * 8;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    this.particles.update(dt);
    this.messageTimer -= dt;

    if (this.phase === 'intro') {
      this.phaseTimer += dt;
      if (this.phaseTimer > 1.5) {
        this.phase = 'fighting';
        this.messageTimer = 0.5;
        this.message = 'FIGHT!';
        this.sound.playRoundStart();
      }
      return;
    }

    if (this.phase === 'round_end' || this.phase === 'match_end') {
      this.phaseTimer += dt;
      if (this.phaseTimer > 2.5) {
        if (this.phase === 'match_end') {
          if (this.multiplayerSlot != null) {
            this.stateManager.transition('lobby');
          } else {
            this.stateManager.transition('character-select');
          }
        } else {
          this.round++;
          this.startRound();
        }
      }
      return;
    }

    if (this.phase === 'fighting') {
      if (this.multiplayerSlot == null) {
        const superNow1 = this.fighter1.state === 'using_super';
        const superNow2 = this.fighter2.state === 'using_super';
        if ((superNow1 && !this._superWasActive[0]) || (superNow2 && !this._superWasActive[1])) {
          this.startSuperCutscene(superNow1 ? this.fighter1 : this.fighter2);
          this._superWasActive[0] = superNow1;
          this._superWasActive[1] = superNow2;
          return;
        }
        this._superWasActive[0] = superNow1;
        this._superWasActive[1] = superNow2;
      }

      if (this.hitstopTimer > 0) {
        if (this.multiplayerClient) {
          this.multiplayerClient.send({ type: 'input_frame', bits: encodeInput(this.input.p1) });
        }
        this.hitstopTimer -= dt;
        if (this.hitstopTimer < 0) this.hitstopTimer = 0;
      } else if (this.netcode && this.multiplayerSlot != null) {
        this.updateMultiplayer(dt);
        if (this._superCutscenePending) {
          this._superCutscenePending = false;
          this.startSuperCutscene(this._superPendingAttacker);
          this._superPendingAttacker = null;
          return;
        }
      } else {
        this.updateLocal(dt);
      }

      if (!this.netcode || this.multiplayerSlot == null) {
        this.updateProjectiles(dt);
        this.processHitEvents(this.fighter1, this.fighter2);
        this.processHitEvents(this.fighter2, this.fighter1);

        this.roundTimer -= dt;
        if (this.roundTimer < 0) this.roundTimer = 0;

        const currSecond = Math.ceil(this.roundTimer);
        if (currSecond < this._prevTimerSecond && currSecond <= 10 && currSecond > 0) {
          this.sound.playTimerWarning();
        }
        this._prevTimerSecond = currSecond;

        if (this.fighter1.hp <= 0 || this.fighter2.hp <= 0 || this.roundTimer <= 0) {
          this.endRound();
        }

        if (this.fighter1.hp < 0) this.fighter1.hp = 0;
        if (this.fighter2.hp < 0) this.fighter2.hp = 0;
      }
    }
  }

  startSuperCutscene(attacker) {
    const ax = attacker.x, ay = attacker.y;
    const energyParticles = [];
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 160;
      energyParticles.push({
        x: ax, y: ay,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 1, maxLife: 0.4 + Math.random() * 0.3,
        size: 2 + Math.random() * 4,
      });
    }
    const accent = attacker.char.accentColor;
    this.superCutscene = {
      timer: 0,
      phase: 'freeze',
      attacker,
      darkAlpha: 0,
      flashAlpha: 1,
      zoom: 1,
      textAlpha: 0,
      textScale: 0.5,
      letterboxH: 0,
      shockwaveR: 0,
      shockwaveA: 0,
      borderGlow: 0,
      energyParticles,
      freezeDuration: 0.2,
      zoomDuration: 0.35,
      slowmoDuration: 0.8,
      totalDuration: 1.35,
      accentColor: accent ? (parseInt(accent.replace('#', ''), 16) || 0xf1c40f) : 0xf1c40f,
    };
    this.screenFlash = 0.2;
    this.hitstopTimer = 0.2;
  }

  updateSuperCutscene(dt) {
    const sc = this.superCutscene;
    sc.timer += dt;

    const freezeTime = sc.freezeDuration;
    const zoomTime = freezeTime + sc.zoomDuration;
    const totalTime = zoomTime + sc.slowmoDuration;

    if (sc.timer < freezeTime) {
      sc.flashAlpha = Math.max(0, 1 - sc.timer / freezeTime);
      sc.letterboxH = (sc.timer / freezeTime) * 60;
      sc.borderGlow = sc.timer / freezeTime;
    } else if (sc.timer < zoomTime) {
      const t = (sc.timer - freezeTime) / sc.zoomDuration;
      sc.zoom = 1 + 0.3 * Math.sin(t * Math.PI);
      sc.darkAlpha = t * 0.5;
      sc.textAlpha = Math.min(1, t * 1.5);
      sc.textScale = 0.5 + 0.7 * (1 - Math.cos(t * Math.PI * 0.5));
      sc.letterboxH = 60 * (1 - t * 0.3);
      sc.shockwaveR = t * 200;
      sc.shockwaveA = (1 - t) * 0.6;
      sc.borderGlow = 1 - t * 0.5;

      for (const p of sc.energyParticles) {
        p.x += (p.vx + (Math.random() - 0.5) * 40) * dt;
        p.y += (p.vy + (Math.random() - 0.5) * 20) * dt;
        p.life -= dt / p.maxLife;
      }
    } else if (sc.timer < totalTime) {
      const t = (sc.timer - zoomTime) / sc.slowmoDuration;
      sc.darkAlpha = 0.5 * Math.max(0, 1 - t * 1.2);
      sc.textAlpha = Math.max(0, 1 - t * 1.5);
      sc.textScale = 1.2 + t * 0.3;
      sc.letterboxH = 60 * 0.7 * Math.max(0, 1 - t);
      sc.shockwaveR = 200 + t * 180;
      sc.shockwaveA = 0.6 * Math.max(0, 1 - t * 1.2);
      sc.borderGlow = Math.max(0, 0.5 * (1 - t));

      for (const p of sc.energyParticles) {
        p.x += (p.vx * 0.5 + (Math.random() - 0.5) * 20) * dt;
        p.y += (p.vy * 0.5 + (Math.random() - 0.5) * 10) * dt;
        p.life -= dt / p.maxLife;
      }

      const slowDt = dt * 0.3;
      if (this.netcode && this.multiplayerSlot != null) {
        const localSlot = this.multiplayerSlot;
        const localInput = this.input.p1;
        if (this.multiplayerClient) {
          this.multiplayerClient.send({ type: 'input_frame', bits: encodeInput(localInput) });
        }
        const remoteInp = this.remoteInput.shift();
        const remoteInput = remoteInp || {
          left: false, right: false, jump: false, block: false,
          attack: false, special: false, super: false,
        };
        if (remoteInp && this.netcode) this.netcode.consumeInput();
        const p1Input = localSlot === 0 ? localInput : remoteInput;
        const p2Input = localSlot === 1 ? localInput : remoteInput;
        this.fighter1.update(slowDt, p1Input, this.fighter2);
        this.fighter2.update(slowDt, p2Input, this.fighter1);
      } else {
        this.fighter1.update(slowDt, this.input.p1, this.fighter2);
        this.fighter2.update(slowDt, this.input.p2, this.fighter1);
      }
      this.updateProjectiles(slowDt);
      this.processHitEvents(this.fighter1, this.fighter2);
      this.processHitEvents(this.fighter2, this.fighter1);
    } else {
      this.superCutscene = null;
      this.screenShake = 0.5;
      return;
    }

    this.particles.update(dt);
    this.messageTimer -= dt;
  }

  processHitEvents(fighter, opponent) {
    if (!fighter.lastHitEvent) return;
    const evt = fighter.lastHitEvent;
    fighter.lastHitEvent = null;

    if (evt.type === 'hit') {
      this.hitCounts[fighter.playerIndex]++;
    }

    if (evt.type === 'block') {
      this.particles.emitBlock(evt.x, evt.y);
      this.particles.emitRing(evt.x, evt.y, 0x3498db, 30);
      this.sound.playBlock();
      if (evt.hitstop) this.hitstopTimer = Math.max(this.hitstopTimer, evt.hitstop);
    } else if (evt.type === 'hit') {
      if (evt.isSuper) {
        this.particles.emitSuper(evt.x, evt.y, fighter.char.accentColor);
        this.sound.playSuper();
        this.screenShake = 0.5;
        this.screenFlash = 0.2;
      } else if (evt.isSpecial) {
        this.particles.emitSpecial(evt.x, evt.y, fighter.char.accentColor);
        this.sound.playSpecial();
        this.screenShake = 0.25;
        this.screenFlash = 0.08;
      } else {
        this.particles.emitHit(evt.x, evt.y, fighter.char.accentColor);
        this.particles.emitRing(evt.x, evt.y, fighter.char.accentColor, 35);
        this.sound.playHit();
        this.screenShake = 0.12;
        this.screenFlash = 0.04;
      }
      if (evt.hitstop) this.hitstopTimer = Math.max(this.hitstopTimer, evt.hitstop);
    }
  }

  updateProjectiles(dt) {
    const allProjectiles = [
      ...this.fighter1.projectiles.map(p => ({ proj: p, owner: this.fighter1, target: this.fighter2 })),
      ...this.fighter2.projectiles.map(p => ({ proj: p, owner: this.fighter2, target: this.fighter1 })),
    ];

    for (const { proj, owner, target } of allProjectiles) {
      if (!proj.active) continue;
      const hb = proj.getHitbox();
      if (hb.x < target.x + 22 && hb.x + hb.w > target.x - 22 &&
          hb.y < target.y && hb.y + hb.h > target.y - 55) {
        owner.damageOpponent(target, proj.damage, 180, -100);
        proj.active = false;
        this.particles.emitBurst(proj.x, proj.y, 16, 0xf1c40f);
        this.sound.playProjectileHit();
      }
    }
  }

  updateLocal(dt) {
    const p1PrevState = this.fighter1.state;
    const p2PrevState = this.fighter2.state;
    const p1PrevGrounded = this.fighter1.grounded;
    const p2PrevGrounded = this.fighter2.grounded;
    const p1PrevProj = this._prevP1ProjCount;
    const p2PrevProj = this._prevP2ProjCount;
    const p1PrevMeterFull = this._prevMeterFull1;
    const p2PrevMeterFull = this._prevMeterFull2;

    this.fighter1.update(dt, this.input.p1, this.fighter2);
    this.fighter2.update(dt, this.input.p2, this.fighter1);

    this.afterFighterUpdate(p1PrevState, p2PrevState, p1PrevGrounded, p2PrevGrounded, p1PrevProj, p2PrevProj, p1PrevMeterFull, p2PrevMeterFull);
  }

  updateMultiplayer(dt) {
    const localSlot = this.multiplayerSlot;
    const p1PrevState = this.fighter1.state;
    const p2PrevState = this.fighter2.state;
    const p1PrevGrounded = this.fighter1.grounded;
    const p2PrevGrounded = this.fighter2.grounded;
    const p1PrevProj = this._prevP1ProjCount;
    const p2PrevProj = this._prevP2ProjCount;
    const p1PrevMeterFull = this._prevMeterFull1;
    const p2PrevMeterFull = this._prevMeterFull2;

    const localInput = this.input.p1;

    if (this.multiplayerClient) {
      const bits = encodeInput(localInput);
      this.multiplayerClient.send({ type: 'input_frame', bits });
    }

    if (this.netcode.waitForRemote()) {
      return;
    }

    const remoteInput = this.remoteInput.shift() || {
      left: false, right: false, jump: false, block: false,
      attack: false, special: false, super: false,
    };
    this.netcode.consumeInput();

    const p1Input = localSlot === 0 ? localInput : remoteInput;
    const p2Input = localSlot === 1 ? localInput : remoteInput;

    this.fighter1.update(dt, p1Input, this.fighter2);
    this.fighter2.update(dt, p2Input, this.fighter1);

    this.updateProjectiles(dt);
    this.processHitEvents(this.fighter1, this.fighter2);
    this.processHitEvents(this.fighter2, this.fighter1);

    this.roundTimer -= dt;
    if (this.roundTimer < 0) this.roundTimer = 0;

    const currSecond = Math.ceil(this.roundTimer);
    if (currSecond < this._prevTimerSecond && currSecond <= 10 && currSecond > 0) {
      this.sound.playTimerWarning();
    }
    this._prevTimerSecond = currSecond;

    if (this.fighter1.hp <= 0 || this.fighter2.hp <= 0 || this.roundTimer <= 0) {
      this.endRound();
    }

    if (this.fighter1.hp < 0) this.fighter1.hp = 0;
    if (this.fighter2.hp < 0) this.fighter2.hp = 0;

    const superNow1 = this.fighter1.state === 'using_super';
    const superNow2 = this.fighter2.state === 'using_super';
    if ((superNow1 && !this._superWasActive[0]) || (superNow2 && !this._superWasActive[1])) {
      this._superCutscenePending = true;
      this._superPendingAttacker = superNow1 ? this.fighter1 : this.fighter2;
    }
    this._superWasActive[0] = superNow1;
    this._superWasActive[1] = superNow2;

    this.afterFighterUpdate(p1PrevState, p2PrevState, p1PrevGrounded, p2PrevGrounded, p1PrevProj, p2PrevProj, p1PrevMeterFull, p2PrevMeterFull);
  }

  afterFighterUpdate(p1PrevState, p2PrevState, p1PrevGrounded, p2PrevGrounded, p1PrevProj, p2PrevProj, p1PrevMeterFull, p2PrevMeterFull) {
    this._prevP1ProjCount = this.fighter1.projectiles.length;
    this._prevP2ProjCount = this.fighter2.projectiles.length;
    this._prevMeterFull1 = this.fighter1.superMeter.bars >= 1;
    this._prevMeterFull2 = this.fighter2.superMeter.bars >= 1;

    if (this.fighter1.state === 'dashing' && p1PrevState !== 'dashing') this.sound.playDash();
    if (this.fighter2.state === 'dashing' && p2PrevState !== 'dashing') this.sound.playDash();
    if (this.fighter1.state === 'jumping' && p1PrevState !== 'jumping') this.sound.playJump();
    if (this.fighter2.state === 'jumping' && p2PrevState !== 'jumping') this.sound.playJump();
    if (this.fighter1.grounded && !p1PrevGrounded && p1PrevState === 'jumping') {
      this.sound.playLand();
      this.particles.emitLand(this.fighter1.x, 460);
    }
    if (this.fighter2.grounded && !p2PrevGrounded && p2PrevState === 'jumping') {
      this.sound.playLand();
      this.particles.emitLand(this.fighter2.x, 460);
    }
    if (this.fighter1.state === 'pushblock' && p1PrevState !== 'pushblock') this.sound.playPushblock();
    if (this.fighter2.state === 'pushblock' && p2PrevState !== 'pushblock') this.sound.playPushblock();
    if (this.fighter1.state === 'quick_rising' && p1PrevState !== 'quick_rising') this.sound.playRise();
    if (this.fighter2.state === 'quick_rising' && p2PrevState !== 'quick_rising') this.sound.playRise();
    if (this.fighter1.projectiles.length > p1PrevProj) this.sound.playProjectile();
    if (this.fighter2.projectiles.length > p2PrevProj) this.sound.playProjectile();
    if (this._prevMeterFull1 && !p1PrevMeterFull) this.sound.playCharge();
    if (this._prevMeterFull2 && !p2PrevMeterFull) this.sound.playCharge();
  }

  endRound() {
    this.phase = 'round_end';
    this.phaseTimer = 0;

    let winner = null;
    if (this.fighter1.hp <= 0 && this.fighter2.hp <= 0) {
      winner = null;
    } else if (this.fighter2.hp <= 0) {
      winner = 0;
    } else if (this.fighter1.hp <= 0) {
      winner = 1;
    } else if (this.roundTimer <= 0) {
      if (this.fighter1.hp > this.fighter2.hp) winner = 0;
      else if (this.fighter2.hp > this.fighter1.hp) winner = 1;
      else winner = null;
    }

    if (winner === 0) {
      this.fighter1.roundsWon++;
      this.message = 'P1 WINS THE ROUND!';
      this.screenShake = 0.3;
    } else if (winner === 1) {
      this.fighter2.roundsWon++;
      this.message = 'P2 WINS THE ROUND!';
      this.screenShake = 0.3;
    } else {
      this.message = 'DRAW!';
    }

    this.messageTimer = 2.5;
    this.sound.playKO();

    if (this.fighter1.roundsWon >= 2 || this.fighter2.roundsWon >= 2) {
      this.phase = 'match_end';
      if (this.fighter1.roundsWon >= 2) {
        this.message = 'PLAYER 1 VICTORY!';
      } else {
        this.message = 'PLAYER 2 VICTORY!';
      }
      this.messageTimer = 3;
    }
  }

  render(ctx) {
    ctx.save();

    if (this.superCutscene) {
      const sc = this.superCutscene;
      const cx = 480, cy = 270;
      ctx.translate(cx, cy);
      ctx.scale(sc.zoom, sc.zoom);
      ctx.translate(-cx, -cy);
    }

    ctx.translate(this.shakeX, this.shakeY);

    this.renderBackground(ctx);

    if (this.fighter1) this.fighter1.render(ctx);
    if (this.fighter2) this.fighter2.render(ctx);

    this.particles.render(ctx);

    if (this.superCutscene) {
      const sc = this.superCutscene;
      const ax = sc.attacker.x, ay = sc.attacker.y;

      if (sc.letterboxH > 0) {
        ctx.fillStyle = numColor(0x000000);
        ctx.fillRect(0, 0, 960, sc.letterboxH);
        ctx.fillRect(0, 540 - sc.letterboxH, 960, sc.letterboxH);
      }

      if (sc.borderGlow > 0) {
        ctx.strokeStyle = numColor(sc.accentColor, sc.borderGlow * 0.5);
        ctx.lineWidth = 4 + sc.borderGlow * 8;
        ctx.strokeRect(2, 2, 956, 536);
      }

      ctx.fillStyle = numColor(0x000000, sc.darkAlpha);
      ctx.fillRect(0, 0, 960, 540);

      if (sc.shockwaveA > 0) {
        ctx.strokeStyle = numColor(sc.accentColor, sc.shockwaveA);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ax, ay, sc.shockwaveR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = numColor(0xffffff, sc.shockwaveA * 0.3);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ax, ay, sc.shockwaveR * 0.85, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const p of sc.energyParticles) {
        if (p.life <= 0) continue;
        ctx.globalAlpha = Math.max(0, p.life) * 0.8;
        ctx.fillStyle = numColor(sc.accentColor);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * Math.max(0, p.life), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = numColor(0xffffff);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * Math.max(0, p.life) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (sc.textAlpha > 0) {
        const superName = sc.attacker.char.superName || 'SUPER!';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.save();
        ctx.translate(480, 200);
        ctx.scale(sc.textScale, sc.textScale);
        ctx.globalAlpha = sc.textAlpha;
        ctx.font = 'bold 56px sans-serif';
        ctx.fillStyle = numColor(0x000000);
        ctx.fillText(superName, 4, 4);
        ctx.fillStyle = numColor(sc.accentColor);
        ctx.fillText(superName, 0, 0);
        ctx.strokeStyle = numColor(0xffffff, 0.3);
        ctx.lineWidth = 2;
        ctx.strokeText(superName, 0, 0);
        ctx.font = 'bold 16px sans-serif';
        ctx.fillStyle = numColor(0xffffff, 0.8 * sc.textAlpha);
        ctx.fillText(sc.attacker.char.name.toUpperCase(), 0, 44);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }

    if (this.screenFlash > 0) {
      ctx.fillStyle = numColor(0xffffff, Math.min(0.6, this.screenFlash * 4));
      ctx.fillRect(0, 0, 960, 540);
    }

    this.renderHUD(ctx);
    this.renderMessage(ctx);

    ctx.restore();
  }

  renderBackground(ctx) {
    ctx.fillStyle = numColor(0x0a0a2e);
    ctx.fillRect(0, 0, 960, GROUND_Y);
    ctx.fillStyle = numColor(0x1a1a4e, 0.5);
    ctx.fillRect(0, 0, 960, 270);
    ctx.fillStyle = numColor(0x0d0d0d);
    ctx.fillRect(0, GROUND_Y, 960, 80);
    ctx.fillStyle = numColor(0x2a2a2a);
    ctx.fillRect(0, GROUND_Y, 960, 2);

    ctx.fillStyle = numColor(0x1a1a1a);
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(i * 80, GROUND_Y + 4, 40, 3);
    }

    ctx.fillStyle = numColor(0xffffff, 0.02);
    for (let i = 0; i < 20; i++) {
      const sx = 50 + i * 45;
      const sy = 100 + Math.sin(i * 1.3) * 60 + i * 12;
      ctx.fillRect(sx, sy, 2, 4);
    }

    ctx.fillStyle = numColor(0xffffff, 0.03);
    ctx.fillRect(STAGE_LEFT - 2, GROUND_Y - 100, 4, 100);
    ctx.fillRect(STAGE_RIGHT - 2, GROUND_Y - 100, 4, 100);
  }

  renderHUD(ctx) {
    const hudY = 10;
    const barWidth = 300;
    const barHeight = 18;
    const w = 960;

    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = numColor(0xecf0f1);
    ctx.fillText(this.p1Char.name, 20, hudY + 5);

    ctx.textAlign = 'right';
    ctx.fillText(this.p2Char.name, w - 20, hudY + 5);

    ctx.textAlign = 'left';

    const hpRatio1 = this.fighter1.hp / this.fighter1.maxHp;
    const c1 = hpRatio1 > 0.5 ? 0x2ecc71 : hpRatio1 > 0.25 ? 0xf39c12 : 0xe74c3c;
    ctx.fillStyle = numColor(0x333333);
    ctx.fillRect(20, hudY + 24, barWidth, barHeight);
    ctx.fillStyle = numColor(c1);
    ctx.fillRect(20, hudY + 24, barWidth * hpRatio1, barHeight);

    const hpRatio2 = this.fighter2.hp / this.fighter2.maxHp;
    const c2 = hpRatio2 > 0.5 ? 0x2ecc71 : hpRatio2 > 0.25 ? 0xf39c12 : 0xe74c3c;
    ctx.fillStyle = numColor(0x333333);
    ctx.fillRect(w - 20 - barWidth, hudY + 24, barWidth, barHeight);
    ctx.fillStyle = numColor(c2);
    ctx.fillRect(w - 20 - barWidth, hudY + 24, barWidth * hpRatio2, barHeight);

    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = numColor(0xecf0f1);
    ctx.fillText(`${Math.ceil(this.fighter1.hp)}/${this.fighter1.maxHp}`, 20 + barWidth / 2, hudY + 26);
    ctx.fillText(`${Math.ceil(this.fighter2.hp)}/${this.fighter2.maxHp}`, w - 20 - barWidth / 2, hudY + 26);

    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`${Math.ceil(this.roundTimer)}`, w / 2, hudY + 4);

    ctx.font = '10px sans-serif';
    ctx.fillStyle = numColor(0x7f8c8d);
    ctx.fillText(`ROUND ${this.round}`, w / 2, hudY + 52);

    this.fighter1.superMeter.render(ctx, 20, hudY + 44, barWidth, 6, numColor(0xf1c40f));
    this.fighter2.superMeter.render(ctx, w - 20 - barWidth, hudY + 44, barWidth, 6, numColor(0xf1c40f));

    ctx.font = '9px sans-serif';
    ctx.fillStyle = numColor(0x7f8c8d);
    ctx.fillText(`HITS: ${this.hitCounts[0]}`, 20, hudY + 54);
    ctx.textAlign = 'right';
    ctx.fillText(`HITS: ${this.hitCounts[1]}`, w - 20, hudY + 54);
    ctx.textAlign = 'left';

    for (let i = 0; i < this.maxRounds - 1; i++) {
      const dotX = w / 2 - 20 + i * 40;
      const p1Won = i < this.fighter1.roundsWon;
      const p2Won = i < this.fighter2.roundsWon;

      if (p1Won) {
        ctx.fillStyle = numColor(0xe74c3c);
      } else {
        ctx.fillStyle = numColor(0xffffff, 0.2);
      }
      ctx.beginPath();
      ctx.arc(dotX - 10, hudY + 5, 5, 0, Math.PI * 2);
      ctx.fill();

      if (p2Won) {
        ctx.fillStyle = numColor(0x3498db);
      } else {
        ctx.fillStyle = numColor(0xffffff, 0.2);
      }
      ctx.beginPath();
      ctx.arc(dotX + 10, hudY + 5, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.fighter1.comboCount >= 2 && this.fighter1.comboTimer > 0) {
      const pulse = 1 + Math.sin(performance.now() * 0.01) * 0.05;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.save();
      ctx.translate(this.fighter1.x, this.fighter1.y - 108);
      ctx.scale(pulse, pulse);
      ctx.font = 'bold 32px sans-serif';
      ctx.fillStyle = numColor(0x000000);
      ctx.fillText(`${this.fighter1.comboCount} HIT`, 2, 2);
      ctx.fillStyle = numColor(0xf1c40f);
      ctx.fillText(`${this.fighter1.comboCount} HIT`, 0, 0);
      ctx.font = '14px sans-serif';
      ctx.fillStyle = numColor(0xffffff, 0.8);
      ctx.fillText('COMBO', 0, 18);
      ctx.restore();
    }
    if (this.fighter2.comboCount >= 2 && this.fighter2.comboTimer > 0) {
      const pulse = 1 + Math.sin(performance.now() * 0.01) * 0.05;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.save();
      ctx.translate(this.fighter2.x, this.fighter2.y - 108);
      ctx.scale(pulse, pulse);
      ctx.font = 'bold 32px sans-serif';
      ctx.fillStyle = numColor(0x000000);
      ctx.fillText(`${this.fighter2.comboCount} HIT`, 2, 2);
      ctx.fillStyle = numColor(0xf1c40f);
      ctx.fillText(`${this.fighter2.comboCount} HIT`, 0, 0);
      ctx.font = '14px sans-serif';
      ctx.fillStyle = numColor(0xffffff, 0.8);
      ctx.fillText('COMBO', 0, 18);
      ctx.restore();
    }

    const controlsY = 518;
    ctx.fillStyle = numColor(0x000000, 0.45);
    ctx.fillRect(0, controlsY, w, 22);

    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = numColor(0xe74c3c);
    ctx.fillText('P1', 10, controlsY + 3);
    ctx.fillStyle = numColor(0x7f8c8d);
    ctx.fillText('A/D:Move  AA/DD:Dash  W:Jump  S:Block  S>J:Pushblock  J:Atk  K:Special  L:Super', 30, controlsY + 3);

    ctx.textAlign = 'right';
    ctx.fillStyle = numColor(0x3498db);
    ctx.fillText('P2', w - 10, controlsY + 3);
    ctx.fillStyle = numColor(0x7f8c8d);
    ctx.fillText('4/6:Move  44/66:Dash  8:Jump  5:Block  5>1:Pushblock  1:Atk  2:Special  3:Super', w - 20, controlsY + 3);
  }

  renderMessage(ctx) {
    if (this.messageTimer <= 0) return;

    let msgColor = 0xf1c40f;
    if (this.message.includes('VICTORY')) msgColor = 0xf1c40f;
    else if (this.message.includes('WINS')) msgColor = 0x2ecc71;
    else if (this.message.includes('DRAW')) msgColor = 0xe74c3c;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 60px sans-serif';
    ctx.fillStyle = numColor(0x000000);
    ctx.fillText(this.message, 482, 222);
    ctx.fillText(this.message, 478, 222);
    ctx.fillText(this.message, 480, 218);
    ctx.fillText(this.message, 480, 226);
    ctx.fillStyle = numColor(msgColor);
    ctx.fillText(this.message, 480, 220);
  }
}
