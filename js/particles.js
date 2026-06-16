import { numColor } from './color-utils.js';

export class Particle {
  constructor(x, y, vx, vy, color, life, size) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.active = true;
    this.additive = false;
    this.shape = 'square';
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += 800 * dt;
    this.life -= dt;
    if (this.life <= 0) this.active = false;
  }

  draw(ctx) {
    const t = this.life / this.maxLife;
    if (this.additive) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = t;
    ctx.fillStyle = numColor(this.color);
    if (this.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  emit(x, y, opts = {}) {
    const count = opts.count || 8;
    const spread = opts.spread !== undefined ? opts.spread : Math.PI * 2;
    const speed = opts.speed || 150;
    const color = opts.color || 0xffffff;
    const life = opts.life || 0.4;
    const size = opts.size || 4;
    const blendMode = opts.blendMode || 'normal';

    for (let i = 0; i < count; i++) {
      const angle = Math.atan2(y - (opts.targetY || y), x - (opts.targetX || x)) +
        (Math.random() - 0.5) * spread;
      const spd = speed * (0.4 + Math.random() * 0.6);
      const p = new Particle(
        x + (Math.random() - 0.5) * 8,
        y + (Math.random() - 0.5) * 8,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd - 50,
        color,
        life * (0.6 + Math.random() * 0.4),
        size * (0.5 + Math.random() * 0.5)
      );
      p.additive = blendMode === 'add';
      this.particles.push(p);
    }
  }

  emitBurst(x, y, count, color) {
    this.emit(x, y, {
      count,
      spread: Math.PI * 2,
      speed: 200,
      color: typeof color === 'string' ? parseInt(color.replace('#', ''), 16) : color,
      life: 0.5,
      size: 5,
      blendMode: 'add',
    });
  }

  emitHit(x, y, accentColor) {
    const c = accentColor ? (typeof accentColor === 'string' ? parseInt(accentColor.replace('#', ''), 16) : accentColor) : 0xf1c40f;
    this.emit(x, y, {
      count: 12,
      spread: Math.PI * 1.2,
      speed: 280,
      color: c,
      life: 0.35,
      size: 5,
      blendMode: 'add',
    });
    this.emit(x, y, {
      count: 8,
      spread: Math.PI * 0.8,
      speed: 200,
      color: 0xffffff,
      life: 0.3,
      size: 3,
      blendMode: 'add',
    });
    this.emit(x, y, {
      count: 6,
      spread: Math.PI * 2,
      speed: 100,
      color: c,
      life: 0.5,
      size: 6,
      blendMode: 'add',
    });
  }

  emitBlock(x, y) {
    this.emit(x, y, {
      count: 8,
      spread: Math.PI * 1.5,
      speed: 180,
      color: 0x3498db,
      life: 0.3,
      size: 4,
      blendMode: 'add',
    });
  }

  emitRing(x, y, color, maxRadius) {
    const c = typeof color === 'string' ? parseInt(color.replace('#', ''), 16) : color;
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const p = new Particle(x, y, 0, 0, c, 0.25, 3);
      p.shape = 'circle';
      p._ringAngle = angle;
      p._ringRadius = 0;
      p._ringMaxRadius = maxRadius || 40;
      p.active = true;
      p.additive = true;
      p.update = function (dt) {
        this._ringRadius += (this._ringMaxRadius / 0.25) * dt;
        this.x = x + Math.cos(this._ringAngle) * this._ringRadius;
        this.y = y + Math.sin(this._ringAngle) * this._ringRadius;
        this.life -= dt;
        if (this.life <= 0) this.active = false;
      };
      this.particles.push(p);
    }
  }

  emitLand(x, y) {
    for (let i = 0; i < 6; i++) {
      const p = new Particle(
        x + (Math.random() - 0.5) * 20,
        y,
        (Math.random() - 0.5) * 80,
        -Math.random() * 40 - 20,
        0x7f8c8d,
        0.3 + Math.random() * 0.2,
        3 + Math.random() * 3
      );
      p.additive = false;
      this.particles.push(p);
    }
  }

  emitSpecial(x, y, color) {
    this.emit(x, y, {
      count: 15,
      spread: Math.PI * 2,
      speed: 200,
      color: color ? (typeof color === 'string' ? parseInt(color.replace('#', ''), 16) : color) : 0xf1c40f,
      life: 0.5,
      size: 5,
      blendMode: 'add',
    });
    this.emit(x, y, {
      count: 8,
      spread: Math.PI,
      speed: 100,
      color: 0xffffff,
      life: 0.4,
      size: 3,
      blendMode: 'add',
    });
  }

  emitSuper(x, y, color) {
    for (let i = 0; i < 3; i++) {
      this.emit(x, y + i * 20, {
        count: 12,
        spread: Math.PI * 2,
        speed: 250 + i * 50,
        color: color ? (typeof color === 'string' ? parseInt(color.replace('#', ''), 16) : color) : 0x9b59b6,
        life: 0.6,
        size: 6 + i * 2,
        blendMode: 'add',
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(dt);
      if (!this.particles[i].active) {
        this.particles.splice(i, 1);
      }
    }
  }

  render(ctx) {
    for (const p of this.particles) {
      if (p.active) p.draw(ctx);
    }
  }
}
