import { Character } from '../character.js';
import { numColor } from '../color-utils.js';

export const valkyrie = new Character({
  name: 'Valkyrie',
  description: 'Winged warrior with a long spear.',
  tags: ['MELEE', 'REACH'],

  hp: 100,
  speed: 200,
  jumpVelocity: 400,
  attackDamage: 11,
  attackRange: 85,
  attackSpeed: 0.28,
  specialDamage: 16,
  superDamagePerBar: 7,
  specialCooldown: 3,

  bodyWidth: 26,
  bodyHeight: 34,
  legColor: '#7f8c8d',
  bodyColor: '#bdc3c7',
  skinColor: '#f0d5b0',
  hairColor: '#f1c40f',
  weaponColor: '#ecf0f1',
  accentColor: '#16a085',

  specialName: 'Shield Bash',
  specialDesc: 'A powerful shield strike that knocks back opponents.',
  superName: "Valkyrie's Dive",
  superDesc: 'Leaps into the air and slams down with her spear.',

  getWeaponAngle(active) { return active ? 0.1 : -0.5; },
  getWeaponPos(facingRight) { return { x: 20 * (facingRight ? 1 : -1), y: -50 }; },

  renderWeapon(ctx, facingRight, active) {
    const len = active ? 50 : 44;
    ctx.fillStyle = numColor(0xecf0f1);
    ctx.fillRect(0, -2, len, 4);
    ctx.fillStyle = numColor(0x95a5a6);
    ctx.fillRect(0, -4, 6, 8);
    ctx.fillStyle = numColor(0xe74c3c);
    ctx.beginPath();
    ctx.moveTo(len, -4);
    ctx.lineTo(len + 6, 0);
    ctx.lineTo(len, 4);
    ctx.closePath();
    ctx.fill();
  },

  renderShield(ctx, facingRight) {
    const f = facingRight ? 1 : -1;
    ctx.fillStyle = numColor(0x16a085);
    ctx.beginPath();
    ctx.ellipse(-12 * f, -48, 10, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = numColor(0x1abc9c);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-12 * f, -48, 7, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  },

  renderSpecialEffect(ctx, x, y, facingRight, frame) {
    const f = facingRight ? 1 : -1;
    const progress = frame / 10;
    const alpha = 0.6 * Math.max(0, 1 - progress);
    ctx.strokeStyle = numColor(0x16a085, alpha);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 20 * f, y - 40, 25 + frame * 4, -Math.PI * 0.8, Math.PI * 0.8);
    ctx.stroke();
  },

  renderSuperEffect(ctx, x, y, facingRight, frame) {
    const progress = (frame % 30) / 30;
    const sy = y - 60 - (1 - progress) * 100;
    const alpha = 0.5 * (1 - progress);
    ctx.fillStyle = numColor(0xffffff, alpha);
    ctx.beginPath();
    ctx.arc(x, sy, 8 + progress * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = numColor(0x16a085, 0.4 * (1 - progress));
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, sy - 15);
    ctx.lineTo(x, sy + 15);
    ctx.stroke();
    if (progress > 0.9) {
      const a = 0.3 * Math.max(0, 1 - (progress - 0.9) / 0.1);
      ctx.fillStyle = numColor(0xffffff, a);
      ctx.beginPath();
      ctx.arc(x, 460, 40 + (progress - 0.9) / 0.1 * 20, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  renderAttackEffect(ctx, x, y, facingRight, frame) {
    const f = facingRight ? 1 : -1;
    const alpha = 0.4 * Math.max(0, 1 - frame / 7);
    ctx.fillStyle = numColor(0x16a085, alpha);
    ctx.beginPath();
    ctx.arc(x + 45 * f, y - 42, 8 + frame * 3, 0, Math.PI * 2);
    ctx.fill();
  },
});
