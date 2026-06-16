import { Character } from '../character.js';
import { numColor } from '../color-utils.js';

export const ronin = new Character({
  name: 'Ronin',
  description: 'Balanced samurai with swift katana strikes.',
  tags: ['MELEE', 'BALANCED'],

  hp: 100,
  speed: 220,
  jumpVelocity: 420,
  attackDamage: 10,
  attackRange: 70,
  attackSpeed: 0.25,
  specialDamage: 18,
  superDamagePerBar: 6,
  specialCooldown: 3,

  bodyWidth: 26,
  bodyHeight: 32,
  legColor: '#2c3e50',
  bodyColor: '#c0392b',
  skinColor: '#e8b88a',
  hairColor: '#1a1a2e',
  weaponColor: '#ecf0f1',
  accentColor: '#f1c40f',

  specialName: 'Quick Slash',
  specialDesc: 'A rapid sword slash dealing 1.8x damage.',
  superName: 'Blade Storm',
  superDesc: 'Unleashes a flurry of 5 slashes.',

  getWeaponAngle(active) { return active ? -0.2 : -0.9; },
  getWeaponPos(facingRight) { return { x: 18 * (facingRight ? 1 : -1), y: -48 }; },

  renderWeapon(ctx, facingRight, active) {
    ctx.fillStyle = this.weaponColor;
    ctx.fillRect(0, -2, 36, 4);
    ctx.fillStyle = numColor(0x95a5a6);
    ctx.fillRect(0, -4, 6, 8);
  },

  renderSpecialEffect(ctx, x, y, facingRight, frame) {
    const f = facingRight ? 1 : -1;
    const progress = frame / 10;
    const alpha = Math.max(0, 1 - progress);
    ctx.fillStyle = numColor(0xf1c40f, alpha);
    ctx.beginPath();
    ctx.arc(x + 50 * f, y - 40, 20 + progress * 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = numColor(0xffffff, alpha);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + 50 * f, y - 40, 10 + progress * 40, 0, Math.PI * 2);
    ctx.stroke();
  },

  renderSuperEffect(ctx, x, y, facingRight, frame) {
    const f = facingRight ? 1 : -1;
    for (let i = 0; i < 5; i++) {
      const offset = i * 12 + frame * 8;
      const alpha = Math.max(0, 1 - (offset % 60) / 60) * 0.6;
      const sx = x + (30 + offset % 60) * f;
      const sy = y - 45 + Math.sin(i + frame * 0.3) * 10;
      ctx.fillStyle = numColor(0xffffff, alpha);
      ctx.fillRect(sx - 15, sy - 2, 30, 4);
    }
  },

  renderAttackEffect(ctx, x, y, facingRight, frame) {
    const f = facingRight ? 1 : -1;
    const alpha = 0.5 * Math.max(0, 1 - frame / 6);
    ctx.fillStyle = numColor(0xffffff, alpha);
    ctx.beginPath();
    ctx.arc(x + 35 * f, y - 42, 10 + frame * 4, 0, Math.PI * 2);
    ctx.fill();
  },
});
