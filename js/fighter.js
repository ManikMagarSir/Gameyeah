import { SuperMeter } from './super-meter.js';
import { Projectile } from './projectile.js';
import { numColor } from './color-utils.js';

export const GROUND_Y = 460;
export const GRAVITY = 1500;
export const MAX_FALL_SPEED = 1000;
export const STAGE_LEFT = 30;
export const STAGE_RIGHT = 930;

export class Fighter {
  constructor(characterConfig, playerIndex) {
    this.char = characterConfig;
    this.playerIndex = playerIndex;

    this.maxHp = characterConfig.hp;
    this.hp = characterConfig.hp;
    this.x = playerIndex === 0 ? 200 : 760;
    this.y = GROUND_Y;
    this.velX = 0;
    this.velY = 0;
    this.facingRight = playerIndex === 0;

    this.state = 'idle';
    this.stateTimer = 0;
    this.stateDuration = 0;
    this.grounded = true;
    this.friction = 1200;

    this.superMeter = new SuperMeter();
    this.specialCooldown = 0;

    this.animFrame = 0;
    this.animTimer = 0;

    this.hitConnected = false;
    this.projectiles = [];

    this.invincible = false;
    this.invincibleTimer = 0;

    this.roundsWon = 0;
    this.lastHitEvent = null;

    this._lastDir = 0;
    this._lastDirTime = 0;
    this._canDash = true;

    this.comboCount = 0;
    this.comboTimer = 0;
  }

  reset(x) {
    this.hp = this.maxHp;
    this.x = x;
    this.y = GROUND_Y;
    this.velX = 0;
    this.velY = 0;
    this.state = 'idle';
    this.stateTimer = 0;
    this.grounded = true;
    this.superMeter = new SuperMeter();
    this.specialCooldown = 0;
    this.hitConnected = false;
    this.invincible = false;
    this.invincibleTimer = 0;
    this.facingRight = this.playerIndex === 0;
    this.lastHitEvent = null;
  }

  update(dt, input, opponent) {
    this.stateTimer += dt;
    this.animTimer += dt;
    if (this.animTimer >= 0.08) {
      this.animTimer = 0;
      this.animFrame++;
    }

    if (this.invincibleTimer > 0) {
      this.invincibleTimer -= dt;
      this.invincible = this.invincibleTimer > 0;
    } else {
      this.invincible = false;
    }

    if (this.specialCooldown > 0) {
      this.specialCooldown -= dt;
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    this._lastDirTime += dt;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      this.projectiles[i].update(dt);
      if (!this.projectiles[i].active) {
        this.projectiles.splice(i, 1);
      }
    }

    if (input) {
      switch (this.state) {
        case 'idle':
        case 'walking':
          this.updateGroundState(dt, input, opponent);
          break;
        case 'jumping':
          this.updateAirState(dt, input, opponent);
          break;
        case 'attacking':
          this.updateAttackingState(dt, opponent);
          break;
        case 'hitstun':
          this.updateHitstunState(dt);
          break;
        case 'blocking':
          this.updateBlockingState(dt, input);
          break;
        case 'using_special':
          this.updateSpecialState(dt, opponent);
          break;
        case 'using_super':
          this.updateSuperState(dt, opponent);
          break;
        case 'knocked_down':
          this.updateKnockdownState(dt, input);
          break;
        case 'pushblock':
          this.updatePushblockState(dt);
          break;
        case 'dashing':
          this.updateDashingState(dt);
          break;
        case 'quick_rising':
          this.updateQuickRisingState(dt);
          break;
      }
    }

    this.velY += GRAVITY * dt;
    if (this.velY > MAX_FALL_SPEED) this.velY = MAX_FALL_SPEED;

    if (!['attacking', 'using_special', 'using_super', 'hitstun', 'knocked_down', 'dashing'].includes(this.state)) {
      if (this.grounded && this.state !== 'blocking') {
        if (this.velX > 0) {
          this.velX = Math.max(0, this.velX - this.friction * dt);
        } else if (this.velX < 0) {
          this.velX = Math.min(0, this.velX + this.friction * dt);
        }
      }
    }

    if (this.state !== 'knocked_down') {
      this.x += this.velX * dt;
    }
    this.y += this.velY * dt;

    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y;
      this.velY = 0;
      if (!this.grounded) {
        this.grounded = true;
        if (this.state === 'jumping') {
          this.state = 'idle';
          this.stateTimer = 0;
        }
      }
    }

    this.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, this.x));

    if (opponent) {
      if (!['attacking', 'using_special', 'using_super', 'hitstun', 'knocked_down', 'dashing'].includes(this.state)) {
        this.facingRight = opponent.x > this.x;
      }
    }
  }

  updateGroundState(dt, input, opponent) {
    if (input.jump) {
      this.velY = -this.char.jumpVelocity;
      this.grounded = false;
      this.state = 'jumping';
      this.stateTimer = 0;
      return;
    }

    if (this.state === 'blocking') {
      if (input.attack && this.superMeter.bars >= 0.5) {
        this.superMeter.add(-0.5);
        this.state = 'pushblock';
        this.stateTimer = 0;
        this.stateDuration = 0.15;
        this.velX = (this.facingRight ? -1 : 1) * 250;
        return;
      }
      if (!input.block) {
        this.state = 'idle';
        this.stateTimer = 0;
      }
      return;
    }

    if (input.block) {
      this.state = 'blocking';
      this.stateTimer = 0;
      this.velX = 0;
      return;
    }

    let moveDir = 0;
    if (input.left) moveDir = -1;
    else if (input.right) moveDir = 1;

    if (moveDir !== 0) {
      if (moveDir === this._lastDir && this._lastDirTime < 0.25 && this._lastDirTime > 0.02 && this._canDash) {
        this._canDash = false;
        this.startDash(moveDir);
        return;
      }
      if (moveDir !== this._lastDir) this._canDash = true;
      this._lastDir = moveDir;
      this._lastDirTime = 0;
      this.velX = moveDir * this.char.speed;
      this.state = 'walking';
      this.stateTimer = 0;
    } else {
      this.velX = 0;
      this.state = 'idle';
    }

    if (input.attack) {
      this.startAttack();
    } else if (input.special && this.specialCooldown <= 0) {
      this.startSpecial(opponent);
    } else if (input.super && this.superMeter.canSpend()) {
      this.startSuper(opponent);
    }
  }

  updateAirState(dt, input, opponent) {
    if (input.left) this.velX = -this.char.speed;
    else if (input.right) this.velX = this.char.speed;

    if (input.attack) this.startAttack();
    else if (input.special && this.specialCooldown <= 0) this.startSpecial(opponent);
  }

  startAttack() {
    this.state = 'attacking';
    this.stateTimer = 0;
    this.stateDuration = this.char.attackSpeed;
    this.hitConnected = false;
    this.velX = 0;
  }

  updateAttackingState(dt, opponent) {
    if (!this.hitConnected && opponent) {
      if (this.char.name === 'Shinobi') {
        const dir = this.facingRight ? 1 : -1;
        const proj = new Projectile(
          this.x + 20 * dir, this.y - 40, dir,
          this.char.attackDamage, this.playerIndex
        );
        this.projectiles.push(proj);
        this.hitConnected = true;
      } else if (this.isOpponentInRange(opponent)) {
        this.damageOpponent(opponent, this.char.attackDamage, 200, -80);
        this.hitConnected = true;
      }
    }
    if (this.stateTimer >= this.stateDuration) {
      this.state = this.grounded ? 'idle' : 'jumping';
      this.stateTimer = 0;
    }
  }

  startSpecial(opponent) {
    this.state = 'using_special';
    this.stateTimer = 0;
    this.stateDuration = 0.4;
    this.hitConnected = false;
    this.velX = 0;

    if (this.char.name === 'Shinobi' && opponent) {
      const teleDist = this.facingRight ? 90 : -90;
      this.x = opponent.x - teleDist;
      this.facingRight = !this.facingRight;
    }
  }

  updateSpecialState(dt, opponent) {
    if (!this.hitConnected && opponent && this.isOpponentInRange(opponent)) {
      if (this.char.name === 'Brute') {
        this.damageOpponent(opponent, this.char.specialDamage, 150, -60);
        opponent.stateTimer = 0;
        opponent.stateDuration = 0.5;
      } else {
        this.damageOpponent(opponent, this.char.specialDamage, 350, -120);
      }
      this.hitConnected = true;
    }
    if (this.stateTimer >= this.stateDuration) {
      this.specialCooldown = this.char.specialCooldown;
      this.state = this.grounded ? 'idle' : 'jumping';
      this.stateTimer = 0;
    }
  }

  startSuper(opponent) {
    const bars = this.superMeter.bars;
    this.superMeter.spendAll();
    this.hitConnected = false;

    if (this.char.name === 'Ronin') {
      this.state = 'using_super';
      this.stateTimer = 0;
      this.stateDuration = 0.7;
      this.velX = 0;
      this._superData = { hits: 0, totalHits: 5, damage: this.char.superDamagePerBar * bars, range: 60 };
    } else if (this.char.name === 'Brute') {
      this.state = 'using_super';
      this.stateTimer = 0;
      this.stateDuration = 0.5;
      this.velX = 0;
      this._superData = { hits: 0, totalHits: 1, damage: this.char.superDamagePerBar * bars, range: 160 };
    } else if (this.char.name === 'Shinobi') {
      this.state = 'using_super';
      this.stateTimer = 0;
      this.stateDuration = 0.55;
      this.velX = 0;
      this._superData = { hits: 0, totalHits: 3, damage: this.char.superDamagePerBar * bars, range: 999 };
    } else if (this.char.name === 'Valkyrie') {
      this.state = 'using_super';
      this.stateTimer = 0;
      this.stateDuration = 0.8;
      this.velX = this.facingRight ? 400 : -400;
      this._superData = { hits: 0, totalHits: 1, damage: this.char.superDamagePerBar * bars, range: 250 };
    }
  }

  updateSuperState(dt, opponent) {
    const data = this._superData;
    if (!data) return;

    if (this.char.name === 'Ronin') {
      const hitInterval = this.stateDuration / data.totalHits;
      const currentHit = Math.floor(this.stateTimer / hitInterval);
      if (currentHit < data.totalHits && currentHit > data.hits) {
        data.hits = currentHit;
        if (opponent && Math.abs(opponent.x - this.x) < data.range) {
          this.damageOpponent(opponent, data.damage, 80, -30);
        }
      }
    } else if (this.char.name === 'Brute') {
      if (!this.hitConnected && opponent && Math.abs(opponent.x - this.x) < data.range) {
        this.damageOpponent(opponent, data.damage, 600, -280);
        this.hitConnected = true;
        opponent.state = 'knocked_down';
        opponent.stateTimer = 0;
        opponent.stateDuration = 0.7;
        opponent.velX = this.facingRight ? 350 : -350;
        opponent.velY = -250;
      }
    } else if (this.char.name === 'Shinobi') {
      const hitInterval = this.stateDuration / data.totalHits;
      const currentHit = Math.floor(this.stateTimer / hitInterval);
      if (currentHit < data.totalHits && currentHit > data.hits) {
        data.hits = currentHit;
        if (opponent) {
          this.x = opponent.x + (this.facingRight ? -50 : 50);
          this.damageOpponent(opponent, data.damage, 120, -40);
        }
      }
    } else if (this.char.name === 'Valkyrie') {
      if (!this.hitConnected && opponent && Math.abs(opponent.x - this.x) < data.range) {
        this.damageOpponent(opponent, data.damage, 500, -200);
        this.hitConnected = true;
        opponent.state = 'knocked_down';
        opponent.stateTimer = 0;
        opponent.stateDuration = 0.6;
        opponent.velX = this.facingRight ? 300 : -300;
        opponent.velY = -200;
        this.velX = 0;
      }
    }

    if (this.stateTimer >= this.stateDuration) {
      this.velX *= 0.3;
      this.state = this.grounded ? 'idle' : 'jumping';
      this.stateTimer = 0;
      this._superData = null;
    }
  }

  updateHitstunState(dt) {
    if (this.stateTimer >= 0.25) {
      this.state = this.grounded ? 'idle' : 'jumping';
      this.stateTimer = 0;
      this.velX *= 0.5;
    }
  }

  updateBlockingState(dt, input) {
    this.velX = 0;
    if (!input.block) {
      this.state = 'idle';
      this.stateTimer = 0;
    }
  }

  updateKnockdownState(dt, input) {
    if (input && input.block && this.stateTimer > 0.15) {
      this.state = 'quick_rising';
      this.stateTimer = 0;
      this.stateDuration = 0.15;
      this.velX = 0;
      this.velY = 0;
      this.y = GROUND_Y;
      this.invincible = true;
      this.invincibleTimer = 0.2;
      return;
    }
    if (this.stateTimer >= 0.6) {
      this.state = 'idle';
      this.stateTimer = 0;
      this.y = GROUND_Y;
      this.velX = 0;
      this.velY = 0;
    }
  }

  updatePushblockState(dt) {
    if (this.stateTimer >= this.stateDuration) {
      this.state = 'idle';
      this.stateTimer = 0;
    }
  }

  updateDashingState(dt) {
    if (this.stateTimer >= this.stateDuration) {
      this.velX *= 0.3;
      this.state = 'idle';
      this.stateTimer = 0;
    }
  }

  updateQuickRisingState(dt) {
    if (this.stateTimer >= this.stateDuration) {
      this.state = 'idle';
      this.stateTimer = 0;
    }
  }

  startDash(dir) {
    const isBackdash = (this.facingRight && dir === -1) || (!this.facingRight && dir === 1);
    this.state = 'dashing';
    this.stateTimer = 0;
    this.stateDuration = isBackdash ? 0.2 : 0.18;
    this.velX = dir * this.char.speed * (isBackdash ? 1.8 : 2.5);
    if (isBackdash) {
      this.invincible = true;
      this.invincibleTimer = 0.12;
    }
  }

  isOpponentInRange(opponent) {
    if (!opponent) return false;
    const dx = opponent.x - this.x;
    const dy = Math.abs(opponent.y - this.y);
    if (this.facingRight && dx < 0) return false;
    if (!this.facingRight && dx > 0) return false;
    return Math.abs(dx) < this.char.attackRange && dy < 50;
  }

  damageOpponent(opponent, damage, knockbackX, knockbackY) {
    if (opponent.invincible) return;

    const kbDir = this.facingRight ? 1 : -1;
    const hitX = (this.x + opponent.x) / 2;
    const hitY = (this.y + opponent.y) / 2;
    const isSpecial = this.state === 'using_special';
    const isSuper = this.state === 'using_super';

    if (opponent.state === 'blocking') {
      const blockedDamage = Math.floor(damage * 0.5);
      opponent.hp -= blockedDamage;
      opponent.velX = kbDir * knockbackX * 0.3;
      this.lastHitEvent = { x: hitX, y: hitY, type: 'block', isSpecial, isSuper, hitstop: 0.06 };
      this.superMeter.add(1);
      return;
    }

    const scaling = Math.max(0, 1 - 0.1 * opponent.comboCount);
    const finalDamage = Math.floor(damage * scaling);
    opponent.hp -= finalDamage;
    opponent.velX = kbDir * knockbackX;
    opponent.velY = knockbackY;
    opponent.grounded = false;

    if (knockbackY < -100) {
      opponent.state = 'knocked_down';
      opponent.stateTimer = 0;
      opponent.stateDuration = 0.6;
    } else {
      opponent.state = 'hitstun';
      opponent.stateTimer = 0;
      opponent.stateDuration = 0.25;
    }

    opponent.comboCount++;
    opponent.comboTimer = 0.5;
    opponent.superMeter.add(0.5);
    this.superMeter.add(1);
    this.lastHitEvent = { x: hitX, y: hitY, type: 'hit', damage: finalDamage, isSpecial, isSuper, hitstop: isSuper ? 0.18 : isSpecial ? 0.1 : 0.06, comboCount: opponent.comboCount };
  }

  checkProjectileHit(projectile, opponent) {
    if (projectile.ownerIndex === this.playerIndex) return false;
    const hb = projectile.getHitbox();
    if (hb.x < opponent.x + 20 && hb.x + hb.w > opponent.x - 20 &&
        hb.y < opponent.y && hb.y + hb.h > opponent.y - 50) {
      this.damageOpponent(opponent, projectile.damage, 150, -80);
      projectile.active = false;
      return true;
    }
    return false;
  }

  render(ctx) {
    const f = this.facingRight ? 1 : -1;
    const flash = this.state === 'hitstun' && Math.floor(this.animFrame * 4) % 2 === 0;
    const c = this.char;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.globalAlpha = this.invincible ? 0.5 + Math.sin(this.invincibleTimer * 30) * 0.3 : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.superMeter.bars >= 1) {
      const pulse = 1 + Math.sin(this.animFrame * 0.06) * 0.12;
      const accentNum = parseInt(c.accentColor.replace('#', ''), 16);

      for (let i = 3; i >= 0; i--) {
        const r = (18 + i * 8) * pulse;
        const a = (0.08 + Math.sin(this.animFrame * 0.06) * 0.04) / (1 + i * 0.4);
        ctx.globalAlpha = a;
        ctx.fillStyle = numColor(accentNum);
        ctx.beginPath();
        ctx.ellipse(0, 3, r, r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 0.05 + Math.sin(this.animFrame * 0.06) * 0.03;
      ctx.fillStyle = numColor(accentNum);
      ctx.beginPath();
      ctx.ellipse(0, -35, 22 * pulse, 30 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = this.invincible ? 0.5 + Math.sin(this.invincibleTimer * 30) * 0.3 : 1;
    }

    this.renderLegs(ctx, f, flash);
    this.renderBody(ctx, f, flash);
    this.renderArms(ctx, f, flash);
    this.renderHead(ctx, f, flash);

    const isAttacking = this.state === 'attacking';
    const wAngle = c.getWeaponAngle ? c.getWeaponAngle(isAttacking) : 0;
    const wPos = c.getWeaponPos ? c.getWeaponPos(this.facingRight) : { x: 18 * f, y: -48 };
    ctx.save();
    ctx.translate(wPos.x, wPos.y);
    ctx.scale(f, 1);
    ctx.rotate(wAngle);
    c.renderWeapon(ctx, this.facingRight, isAttacking);
    ctx.restore();

    if (c.renderShield) {
      c.renderShield(ctx, this.facingRight);
    }

    const attackMode = ['attacking', 'using_special', 'using_super'].includes(this.state);
    if (attackMode && this.state === 'attacking' && c.renderAttackEffect) {
      c.renderAttackEffect(ctx, 0, 0, this.facingRight, Math.floor(this.stateTimer * 60));
    } else if (this.state === 'using_special' && c.renderSpecialEffect) {
      c.renderSpecialEffect(ctx, 0, 0, this.facingRight, Math.floor(this.stateTimer * 60));
    } else if (this.state === 'using_super' && c.renderSuperEffect) {
      c.renderSuperEffect(ctx, 0, 0, this.facingRight, Math.floor(this.stateTimer * 60));
    }

    const barW = 50;
    const barH = 6;
    const bx = -barW / 2;
    const by = -100;
    ctx.fillStyle = numColor(0x000000, 0.6);
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    const hpRatio = this.hp / this.maxHp;
    let hpColor = '#2ecc71';
    if (hpRatio <= 0.25) hpColor = '#e74c3c';
    else if (hpRatio <= 0.5) hpColor = '#f39c12';
    ctx.fillStyle = hpColor;
    ctx.fillRect(bx, by, barW * hpRatio, barH);
    ctx.strokeStyle = numColor(0xffffff, 0.3);
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - 1, by - 1, barW + 2, barH + 2);

    ctx.restore();

    for (const p of this.projectiles) {
      if (p.active) p.render(ctx);
    }
  }

  renderLegs(ctx, f, flash) {
    const c = this.char;
    const walkPhase = this.state === 'walking' ? Math.sin(this.animFrame * 0.12) : 0;
    const tuck = this.state === 'jumping' || !this.grounded ? 8 : 0;
    const splay = this.state === 'knocked_down' ? 10 : 0;
    const stagger = this.state === 'hitstun' ? 3 : 0;

    const legW = 7;
    const legH = 34 - tuck;
    const top = -legH;

    const legColor = flash ? '#ffffff' : c.legColor;
    const bootColor = flash ? '#ffffff' : '#1a1a1a';

    const lSwing = walkPhase * 4;
    const lx = -5 + lSwing * 0.3 + splay;
    ctx.fillStyle = legColor;
    ctx.fillRect(lx - legW / 2 + stagger, top, legW, legH);

    const rSwing = -walkPhase * 4;
    const rx = 5 + rSwing * 0.3 - splay;
    ctx.fillRect(rx - legW / 2 - stagger, top, legW, legH);

    ctx.fillStyle = bootColor;
    ctx.fillRect(lx - legW / 2 - 1 + stagger, top + legH - 7, legW + 2, 7);
    ctx.fillRect(rx - legW / 2 - 1 - stagger, top + legH - 7, legW + 2, 7);

    if (this.state === 'knocked_down') {
      ctx.fillStyle = legColor;
      ctx.fillRect(-18, -4, 36, 8);
    }
  }

  renderBody(ctx, f, flash) {
    const c = this.char;
    const bob = Math.sin(this.animFrame * 0.04) * 1.5;
    const crunch = this.state === 'blocking' ? 5 : 0;
    const tilt = this.state === 'hitstun' ? 4 : 0;

    const topY = -64 + bob - crunch;
    const botY = -34 + bob - crunch;
    const bw = c.bodyWidth;

    const bodyColor = flash ? '#ffffff' : c.bodyColor;
    const accentColor = flash ? '#ffffff' : c.accentColor;

    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(-bw / 2 + tilt, topY);
    ctx.lineTo(bw / 2 + tilt, topY);
    ctx.lineTo(bw / 2 + tilt + 4, botY);
    ctx.lineTo(-bw / 2 + tilt - 4, botY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentColor;
    ctx.fillRect(-bw / 2 + 2 + tilt, topY + 4, bw - 4, 4);
    ctx.fillRect(-bw / 2 + 4 + tilt, topY + 14, bw - 8, 3);

    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(-bw / 2 - 2 + tilt, botY - 4, bw + 4, 6);
    ctx.fillStyle = numColor(0xf1c40f);
    ctx.fillRect(-3 + tilt, botY - 3, 6, 4);
  }

  renderArms(ctx, f, flash) {
    const c = this.char;
    const bob = Math.sin(this.animFrame * 0.04) * 1.5;
    const shoulderY = -64 + bob;
    const crunch = this.state === 'blocking' ? 5 : 0;

    const aSwing = this.state === 'walking' ? Math.sin(this.animFrame * 0.12) * 5 : 0;
    const atkExt = this.state === 'attacking' ? Math.min(this.stateTimer / 0.05, 1) * 22 : 0;
    const spExt = this.state === 'using_special' ? 18 : 0;
    const extend = atkExt || spExt;

    const skinColor = flash ? '#ffffff' : c.skinColor;
    const accentColor = flash ? '#ffffff' : c.accentColor;
    const fistColor = flash ? '#ffffff' : '#5d4037';

    if (this.state === 'blocking') {
      ctx.fillStyle = skinColor;
      ctx.fillRect(-c.bodyWidth / 2 - 4, shoulderY + 5 + crunch, 6, 16);
      ctx.fillRect(c.bodyWidth / 2 - 2, shoulderY + 5 + crunch, 6, 16);
      ctx.fillStyle = accentColor;
      ctx.fillRect(-c.bodyWidth / 2 - 3, shoulderY + 8 + crunch, 4, 11);
      ctx.fillRect(c.bodyWidth / 2 - 1, shoulderY + 8 + crunch, 4, 11);
    } else {
      const backSwing = this.state === 'walking' ? -aSwing : 0;
      ctx.fillStyle = skinColor;
      ctx.beginPath();
      ctx.ellipse(-c.bodyWidth / 2 + (this.state === 'walking' ? 2 : 0),
        shoulderY + 10, 3, 10, backSwing * 0.01, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(c.bodyWidth / 2 - 2,
        shoulderY + 10 + (extend ? -2 : 0), 2.5, 10 + (extend ? 0 : aSwing * 0.3),
        extend * 0.05, 0, Math.PI * 2);
      ctx.fill();

      if (extend) {
        ctx.fillStyle = fistColor;
        ctx.beginPath();
        ctx.arc(c.bodyWidth / 2 - 2 + extend, shoulderY + 10 + (extend ? -3 : 0), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  renderHead(ctx, f, flash) {
    const c = this.char;
    const bob = Math.sin(this.animFrame * 0.04) * 1.5;
    const crunch = this.state === 'blocking' ? 5 : 0;
    const tilt = this.state === 'hitstun' ? 3 : 0;

    const headY = -73 + bob - crunch;

    const skinColor = flash ? '#ffffff' : c.skinColor;
    const hairColor = flash ? '#ffffff' : c.hairColor;

    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(0 + tilt, headY, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(0 + tilt, headY - 3, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-11 + tilt, headY - 3, 22, 5);

    const eyeX = 3 * f + tilt;

    if (this.state === 'hitstun') {
      ctx.fillStyle = numColor(0xe74c3c);
      ctx.fillRect(eyeX, headY - 3, 3, 2);
      ctx.fillRect(eyeX - 7, headY - 3, 3, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(eyeX, headY - 2, 1, 1);
      ctx.fillRect(eyeX - 7, headY - 2, 1, 1);
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(eyeX, headY - 3, 3, 2);
      ctx.fillRect(eyeX - 7, headY - 3, 3, 2);
    }
  }
}
