import { Character } from '../character.js';
import { numColor } from '../color-utils.js';

export const brute = new Character({
  name: 'Brute',
  description: 'Slow powerhouse that crushes opponents.',
  tags: ['MELEE', 'TANK'],

  hp: 150,
  speed: 150,
  jumpVelocity: 350,
  attackDamage: 15,
  attackRange: 55,
  attackSpeed: 0.35,
  specialDamage: 22,
  superDamagePerBar: 8,
  specialCooldown: 4,

  bodyWidth: 38,
  bodyHeight: 40,
  legColor: '#5d4037',
  bodyColor: '#7f8c8d',
  skinColor: '#d4a574',
  hairColor: '#4e342e',
  weaponColor: '#e74c3c',
  accentColor: '#c0392b',

  specialName: 'Headbutt',
  specialDesc: 'A crushing headbutt that stuns the opponent.',
  superName: 'Earth Shatter',
  superDesc: 'Smashes the ground with devastating force.',

  getWeaponAngle(active) { return 0; },
  getWeaponPos(facingRight) { return { x: 22 * (facingRight ? 1 : -1), y: -48 }; },

  renderWeapon(ctx, facingRight, active) {
    ctx.fillStyle = this.accentColor;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = numColor(0xecf0f1);
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  },

  renderSpecialEffect(ctx, x, y, facingRight, frame) {
    const f = facingRight ? 1 : -1;
    const progress = frame / 12;
    const alpha = Math.max(0, 1 - progress);
    ctx.strokeStyle = numColor(0xe74c3c, alpha);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x + 30 * f, y - 36, 15 + progress * 25, 0, Math.PI * 2);
    ctx.stroke();
  },

  renderSuperEffect(ctx, x, y, facingRight, frame) {
    const centerX = x;
    const centerY = 460;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + frame * 0.2;
      const dist = 40 + (frame % 15) * 8;
      const sx = centerX + Math.cos(angle) * dist;
      const sy = centerY + Math.sin(angle) * dist;
      const alpha = Math.max(0, 1 - (frame % 15) / 15) * 0.5;
      ctx.fillStyle = numColor(0xd35400, alpha);
      ctx.beginPath();
      ctx.arc(sx, sy, 8 + (frame % 15) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    const a2 = 0.3 * Math.max(0, 1 - (frame % 20) / 20);
    ctx.fillStyle = numColor(0xffff00, a2);
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, 80 + (frame % 20) * 5, 20 + (frame % 20) * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  },

  renderAttackEffect(ctx, x, y, facingRight, frame) {
    const f = facingRight ? 1 : -1;
    const alpha = 0.6 * Math.max(0, 1 - frame / 8);
    ctx.fillStyle = numColor(0xe74c3c, alpha);
    ctx.beginPath();
    ctx.arc(x + 30 * f, y - 35, 15 + frame * 3, 0, Math.PI * 2);
    ctx.fill();
  },
});
