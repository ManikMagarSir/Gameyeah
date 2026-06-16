import { Character } from '../character.js';
import { numColor } from '../color-utils.js';

export const shinobi = new Character({
  name: 'Shinobi',
  description: 'Fast ninja with ranged kunai attacks.',
  tags: ['RANGED', 'FAST'],

  hp: 75,
  speed: 280,
  jumpVelocity: 480,
  attackDamage: 7,
  attackRange: 45,
  attackSpeed: 0.2,
  specialDamage: 14,
  superDamagePerBar: 5,
  specialCooldown: 3.5,

  bodyWidth: 22,
  bodyHeight: 28,
  legColor: '#1a1a2e',
  bodyColor: '#2c3e50',
  skinColor: '#e8b88a',
  hairColor: '#0a0a1a',
  weaponColor: '#95a5a6',
  accentColor: '#8e44ad',

  specialName: 'Smoke Bomb',
  specialDesc: 'Teleports behind the opponent for a surprise attack.',
  superName: 'Shadow Strike',
  superDesc: 'Performs 3 rapid shadow teleport strikes.',

  getWeaponAngle(active) { return active ? -0.5 : 0.1; },
  getWeaponPos(facingRight) { return { x: 18 * (facingRight ? 1 : -1), y: -48 }; },

  renderWeapon(ctx, facingRight, active) {
    ctx.fillStyle = this.weaponColor;
    ctx.fillRect(0, -1, 16, 2);
    ctx.fillRect(7, -1, 2, 8);
  },

  renderSpecialEffect(ctx, x, y, facingRight, frame) {
    const progress = frame / 10;
    const alpha1 = 0.5 * Math.max(0, 1 - progress);
    const alpha2 = 0.3 * Math.max(0, 1 - progress);
    ctx.fillStyle = numColor(0x8e44ad, alpha1);
    ctx.beginPath();
    ctx.arc(x, y - 40, 15 + progress * 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = numColor(0xffffff, alpha2);
    ctx.beginPath();
    ctx.arc(x, y - 40, 5 + progress * 15, 0, Math.PI * 2);
    ctx.fill();
  },

  renderSuperEffect(ctx, x, y, facingRight, frame) {
    for (let i = 0; i < 3; i++) {
      const offset = i * 8 + frame * 10;
      const sx = x + Math.sin(offset * 0.2) * 30;
      const sy = y - 45 + Math.cos(offset * 0.3) * 15;
      const alpha = Math.max(0, 1 - (offset % 30) / 30) * 0.7;
      ctx.fillStyle = numColor(0x8e44ad, alpha);
      ctx.fillRect(sx - 8, sy - 2, 16, 4);
      ctx.fillRect(sx - 2, sy - 8, 4, 16);
    }
  },

  renderAttackEffect(ctx, x, y, facingRight, frame) {
    const f = facingRight ? 1 : -1;
    const alpha = 0.4 * Math.max(0, 1 - frame / 5);
    ctx.fillStyle = numColor(0x8e44ad, alpha);
    ctx.fillRect(x + 25 * f - 6, y - 40 - 6, 12, 12);
  },
});
