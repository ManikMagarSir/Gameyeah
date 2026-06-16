import { numColor } from './color-utils.js';

export const PROJECTILE_GRAVITY = 600;
export const PROJECTILE_SPEED = 500;

export class Projectile {
  constructor(x, y, direction, damage, ownerIndex) {
    this.x = x;
    this.y = y;
    this.velX = direction * PROJECTILE_SPEED;
    this.velY = -100;
    this.damage = damage;
    this.ownerIndex = ownerIndex;
    this.lifetime = 2;
    this.age = 0;
    this.active = true;
    this.radius = 6;
  }

  update(dt) {
    this.x += this.velX * dt;
    this.velY += PROJECTILE_GRAVITY * dt;
    this.y += this.velY * dt;
    this.age += dt;

    if (this.age > this.lifetime) this.active = false;
    if (this.x < -50 || this.x > 1010) this.active = false;
    if (this.y > 460) this.active = false;
  }

  getHitbox() {
    return {
      x: this.x - this.radius,
      y: this.y - this.radius,
      w: this.radius * 2,
      h: this.radius * 2,
    };
  }

  render(ctx) {
    ctx.fillStyle = numColor(0xf1c40f);
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = numColor(0xf1c40f, 0.3);
    ctx.beginPath();
    ctx.arc(this.x - this.velX * 0.03, this.y - this.velY * 0.03, this.radius * 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = numColor(0xf1c40f, 0.15);
    ctx.beginPath();
    ctx.arc(this.x - this.velX * 0.06, this.y - this.velY * 0.06, this.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}
