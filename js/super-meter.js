import { numColor } from './color-utils.js';

export class SuperMeter {
  constructor() {
    this.bars = 0;
    this.maxBars = 5;
  }

  add(amount) {
    this.bars = Math.min(this.maxBars, this.bars + amount);
  }

  spendAll() {
    const spent = this.bars;
    this.bars = 0;
    return spent;
  }

  canSpend() {
    return this.bars >= 1;
  }

  getMultiplier() {
    return this.bars;
  }

  update(dt) {
  }

  render(ctx, x, y, width, height, color) {
    const barSpacing = 2;
    const segmentWidth = (width - barSpacing * (this.maxBars - 1)) / this.maxBars;

    ctx.fillStyle = numColor(0x000000, 0.5);
    ctx.fillRect(x, y, width, height);

    for (let i = 0; i < this.maxBars; i++) {
      const sx = x + i * (segmentWidth + barSpacing);
      if (i < Math.floor(this.bars)) {
        ctx.fillStyle = color;
        ctx.fillRect(sx, y + 1, segmentWidth, height - 2);
      } else if (i < this.bars) {
        const partial = this.bars - Math.floor(this.bars);
        ctx.fillStyle = color;
        ctx.fillRect(sx, y + 1, segmentWidth * partial, height - 2);
      } else {
        ctx.fillStyle = numColor(0xffffff, 0.1);
        ctx.fillRect(sx, y + 1, segmentWidth, height - 2);
      }
    }

    ctx.strokeStyle = numColor(0xffffff, 0.3);
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, width, height);
  }
}
