import { characters } from './characters/index.js';
import { numColor } from './color-utils.js';

export class CharacterSelectState {
  constructor(stateManager, input, sound) {
    this.stateManager = stateManager;
    this.input = input;
    this.sound = sound;
    this.p1Index = 0;
    this.p2Index = 1;
    this.p1Confirmed = false;
    this.p2Confirmed = false;
    this.countdown = -1;
    this.transitioning = false;
    this.p1SelCooldown = 0;
    this.p2SelCooldown = 0;
    this.anime = null;

    this.animAlpha = 1;
    this.animScale = 1;

    this.cards = characters.map(() => ({ alpha: 1, scale: 1 }));

    this.client = null;
    this.multiplayerSlot = null;
    this.remoteP1Index = -1;
    this.remoteP2Index = -1;
    this.remoteP1Confirmed = false;
    this.remoteP2Confirmed = false;
    this._matchStartMsg = null;
    this._updateHandler = null;
    this._matchHandler = null;
  }

  setAnime(anime) {
    this.anime = anime;
  }

  setClient(client, slot = null) {
    if (this.client) {
      if (this._updateHandler) this.client.off('char_select_update', this._updateHandler);
      if (this._matchHandler) this.client.off('match_start', this._matchHandler);
    }
    this.client = client;
    this.multiplayerSlot = slot;
    this.remoteP1Index = -1;
    this.remoteP2Index = -1;
    this.remoteP1Confirmed = false;
    this.remoteP2Confirmed = false;
    this._matchStartMsg = null;
    this._updateHandler = null;
    this._matchHandler = null;

    if (client) {
      this._updateHandler = (msg) => {
        const idx = characters.findIndex(c => c.name === msg.charName);
        if (msg.slot === 0) {
          this.remoteP1Index = idx;
          this.remoteP1Confirmed = msg.confirmed || false;
        } else {
          this.remoteP2Index = idx;
          this.remoteP2Confirmed = msg.confirmed || false;
        }
      };
      client.on('char_select_update', this._updateHandler);
      this._matchHandler = (msg) => {
        if (this.stateManager.currentStateName === 'character-select') {
          this._matchStartMsg = msg;
        }
      };
      client.on('match_start', this._matchHandler);
    }
  }

  enter() {
    this.p1Index = 0;
    this.p2Index = 1;
    this.p1Confirmed = false;
    this.p2Confirmed = false;
    this.countdown = -1;
    this.transitioning = false;
    this.p1SelCooldown = 0;
    this.p2SelCooldown = 0;
    this.animAlpha = 1;
    this.animScale = 1;
    this._matchStartMsg = null;

    this.cards = characters.map(() => ({ alpha: 1, scale: 1 }));

    if (this.anime) {
      this.cards.forEach((card, i) => {
        card.scale = 0.8;
        this.anime({
          targets: card,
          scale: [0.8, 1],
          duration: 400,
          delay: 100 + i * 80,
          easing: 'easeOutBack',
        });
      });
    }
  }

  exit() {
    if (this.client) {
      if (this._updateHandler) this.client.off('char_select_update', this._updateHandler);
      if (this._matchHandler) this.client.off('match_start', this._matchHandler);
    }
    this._updateHandler = null;
    this._matchHandler = null;
  }

  update(dt) {
    if (this.transitioning) {
      return;
    }

    if (this._matchStartMsg) {
      this.transitioning = true;
      this.countdown = 1;
      if (this.anime) {
        this.anime({
          targets: this,
          animAlpha: [1, 0],
          animScale: [1, 1.2],
          duration: 800,
          easing: 'easeInCubic',
        });
      }
      return;
    }

    const p1 = this.input.p1;
    const p2 = this.input.p2;

    this.p1SelCooldown -= dt;
    this.p2SelCooldown -= dt;

    if (this.multiplayerSlot === 0 || this.multiplayerSlot == null) {
      if (!this.p1Confirmed) {
        const p1Left = this.input.justPressed('a') || this.input.justPressed('A') ||
                       (this.input.isDown('a') && this.p1SelCooldown <= 0) ||
                       (this.input.isDown('A') && this.p1SelCooldown <= 0);
        const p1Right = this.input.justPressed('d') || this.input.justPressed('D') ||
                        (this.input.isDown('d') && this.p1SelCooldown <= 0) ||
                        (this.input.isDown('D') && this.p1SelCooldown <= 0);

        if (p1Left) {
          this.p1Index = (this.p1Index - 1 + characters.length) % characters.length;
          this.p1SelCooldown = 0.15;
          this.sound.playSelect();
          if (this.client) this.client.send({ type: 'char_select_update', slot: 0, charName: characters[this.p1Index].name, confirmed: this.p1Confirmed });
        }
        if (p1Right) {
          this.p1Index = (this.p1Index + 1) % characters.length;
          this.p1SelCooldown = 0.15;
          this.sound.playSelect();
          if (this.client) this.client.send({ type: 'char_select_update', slot: 0, charName: characters[this.p1Index].name, confirmed: this.p1Confirmed });
        }
        if (this.input.justPressed('j') || this.input.justPressed('J')) {
          this.p1Confirmed = true;
          this.sound.playConfirm();
          if (this.client) this.client.send({ type: 'char_select_update', slot: 0, charName: characters[this.p1Index].name, confirmed: true });
          if (this.anime) {
            this.anime({
              targets: this.cards[this.p1Index],
              scale: [1, 1.15, 1],
              duration: 400,
              easing: 'easeOutElastic',
            });
          }
        }
      }
    }

    if (this.multiplayerSlot === 1 || this.multiplayerSlot == null) {
      if (!this.p2Confirmed) {
        let p2Left, p2Right, p2Confirm;
        if (this.multiplayerSlot === 1) {
          p2Left = this.input.justPressed('a') || this.input.justPressed('A') ||
                   (this.input.isDown('a') && this.p2SelCooldown <= 0) ||
                   (this.input.isDown('A') && this.p2SelCooldown <= 0);
          p2Right = this.input.justPressed('d') || this.input.justPressed('D') ||
                    (this.input.isDown('d') && this.p2SelCooldown <= 0) ||
                    (this.input.isDown('D') && this.p2SelCooldown <= 0);
          p2Confirm = this.input.justPressed('j') || this.input.justPressed('J');
        } else {
          p2Left = this.input.justPressed('4') ||
                   (this.input.isDown('4') && this.p2SelCooldown <= 0);
          p2Right = this.input.justPressed('6') ||
                    (this.input.isDown('6') && this.p2SelCooldown <= 0);
          p2Confirm = this.input.justPressed('1');
        }

        if (p2Left) {
          this.p2Index = (this.p2Index - 1 + characters.length) % characters.length;
          this.p2SelCooldown = 0.15;
          this.sound.playSelect();
          if (this.client) this.client.send({ type: 'char_select_update', slot: 1, charName: characters[this.p2Index].name, confirmed: this.p2Confirmed });
        }
        if (p2Right) {
          this.p2Index = (this.p2Index + 1) % characters.length;
          this.p2SelCooldown = 0.15;
          this.sound.playSelect();
          if (this.client) this.client.send({ type: 'char_select_update', slot: 1, charName: characters[this.p2Index].name, confirmed: this.p2Confirmed });
        }
        if (p2Confirm) {
          this.p2Confirmed = true;
          this.sound.playConfirm();
          if (this.client) this.client.send({ type: 'char_select_update', slot: 1, charName: characters[this.p2Index].name, confirmed: true });
          if (this.anime) {
            this.anime({
              targets: this.cards[this.p2Index],
              scale: [1, 1.15, 1],
              duration: 400,
              easing: 'easeOutElastic',
            });
          }
        }
      }
    }

    if (this.multiplayerSlot == null &&
        (this.input.justPressed('Enter') || (p1.confirm && p2.confirm)) &&
        this.p1Confirmed && this.p2Confirmed) {
      this.transitioning = true;
      this.countdown = 1;
      if (this.anime) {
        this.anime({
          targets: this,
          animAlpha: [1, 0],
          animScale: [1, 1.2],
          duration: 800,
          easing: 'easeInCubic',
        });
      }
    }
  }

  render(ctx) {
    if (this.transitioning) {
      const w = 960;
      const h = 540;
      ctx.save();
      ctx.globalAlpha = this.animAlpha;
      ctx.translate(w / 2, h / 2);
      ctx.scale(this.animScale, this.animScale);
      ctx.translate(-w / 2, -h / 2);
      this.drawScene(ctx, w, h);
      ctx.fillStyle = numColor(0x000000, 1 - this.countdown);
      ctx.fillRect(0, 0, w, h);
      if (this.countdown < 0.8) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 80px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('READY?', w / 2, h / 2);
      }
      ctx.restore();
    } else {
      this.drawScene(ctx, 960, 540);
    }
  }

  drawScene(ctx, w, h) {
    ctx.fillStyle = numColor(0x0d0d1a);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = numColor(0x1e1e50, 0.5);
    ctx.fillRect(0, 0, w, h);

    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = numColor(0xecf0f1);
    ctx.fillText('SELECT YOUR CHARACTER', w / 2, 20);

    ctx.font = '16px sans-serif';
    ctx.fillStyle = numColor(0x7f8c8d);
    if (this.multiplayerSlot != null) {
      const youLabel = this.multiplayerSlot === 0 ? 'P1' : 'P2';
      ctx.fillText(`${youLabel}: A/D to move, J to confirm  |  Waiting for opponent...`, w / 2, 68);
      ctx.fillText('Match starts when both players pick', w / 2, 90);
    } else {
      ctx.fillText('P1: A/D to move, J to confirm  |  P2: Numpad 4/6 to move, 1 to confirm', w / 2, 68);
      ctx.fillText('Press Enter when both are ready', w / 2, 90);
    }

    const cardWidth = 180;
    const cardHeight = 280;
    const gap = 16;
    const totalWidth = characters.length * cardWidth + (characters.length - 1) * gap;
    const startX = (w - totalWidth) / 2;
    const cardY = 115;

    for (let i = 0; i < characters.length; i++) {
      const cx = startX + i * (cardWidth + gap);
      this.drawCharacterCard(ctx, characters[i], cx, cardY, cardWidth, cardHeight, i);
    }

    if (this.multiplayerSlot != null) {
      if (this.multiplayerSlot === 0 || this.remoteP1Index >= 0) {
        const showP1Local = this.multiplayerSlot === 0;
        const p1Idx = showP1Local ? this.p1Index : this.remoteP1Index;
        const p1Conf = showP1Local ? this.p1Confirmed : this.remoteP1Confirmed;
        if (p1Idx >= 0) {
          const cx1 = startX + p1Idx * (cardWidth + gap) + cardWidth / 2;
          if (!p1Conf) {
            ctx.font = 'bold 26px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = showP1Local ? 'bottom' : 'top';
            ctx.fillStyle = showP1Local ? numColor(0xe74c3c) : numColor(0xe74c3c, 0.4);
            ctx.fillText('\u25BC', cx1, showP1Local ? cardY : cardY + cardHeight);
          } else {
            ctx.font = 'bold 16px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = showP1Local ? 'top' : 'bottom';
            ctx.fillStyle = showP1Local ? numColor(0x2ecc71) : numColor(0x2ecc71, 0.4);
            ctx.fillText('\u2713 ' + (showP1Local ? 'YOU' : 'P1'), cx1, showP1Local ? cardY + cardHeight + 8 : cardY - 8);
          }
        }
      }

      if (this.multiplayerSlot === 1 || this.remoteP2Index >= 0) {
        const showP2Local = this.multiplayerSlot === 1;
        const p2Idx = showP2Local ? this.p2Index : this.remoteP2Index;
        const p2Conf = showP2Local ? this.p2Confirmed : this.remoteP2Confirmed;
        if (p2Idx >= 0) {
          const cx2 = startX + p2Idx * (cardWidth + gap) + cardWidth / 2;
          if (!p2Conf) {
            ctx.font = 'bold 26px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = showP2Local ? 'top' : 'bottom';
            ctx.fillStyle = showP2Local ? numColor(0x3498db) : numColor(0x3498db, 0.4);
            ctx.fillText('\u25B2', cx2, showP2Local ? cardY + cardHeight : cardY);
          } else {
            ctx.font = 'bold 16px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = showP2Local ? 'top' : 'bottom';
            ctx.fillStyle = showP2Local ? numColor(0x2ecc71) : numColor(0x2ecc71, 0.4);
            ctx.fillText('\u2713 ' + (showP2Local ? 'YOU' : 'P2'), cx2, showP2Local ? cardY + cardHeight + 8 : cardY - 8);
          }
        }
      }
    } else {
      if (!this.p1Confirmed) {
        const cx1 = startX + this.p1Index * (cardWidth + gap) + cardWidth / 2;
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = numColor(0xe74c3c);
        ctx.fillText('\u25BC', cx1, cardY);
      } else {
        const cx1 = startX + this.p1Index * (cardWidth + gap) + cardWidth / 2;
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = numColor(0x2ecc71);
        ctx.fillText('\u2713 P1 READY', cx1, cardY + cardHeight + 8);
      }

      if (!this.p2Confirmed) {
        const cx2 = startX + this.p2Index * (cardWidth + gap) + cardWidth / 2;
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = numColor(0x3498db);
        ctx.fillText('\u25B2', cx2, cardY + cardHeight);
      } else {
        const cx2 = startX + this.p2Index * (cardWidth + gap) + cardWidth / 2;
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = numColor(0x2ecc71);
        ctx.fillText('\u2713 P2 READY', cx2, cardY + cardHeight + 24);
      }
    }

    if (this.p1Confirmed && this.p2Confirmed && !this.transitioning && this.multiplayerSlot == null) {
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = numColor(0xf1c40f);
      ctx.fillText('Press ENTER to start!', w / 2, h - 5);
    }

    this.drawLegend(ctx);
  }

  drawCharacterCard(ctx, character, x, y, w, h, index) {
    const card = this.cards[index];

    ctx.save();
    if (card.scale !== 1) {
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(card.scale, card.scale);
      ctx.translate(-(x + w / 2), -(y + h / 2));
    }

    ctx.fillStyle = numColor(0x000000, 0.55);
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = numColor(0x444444);
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    if (this.multiplayerSlot != null) {
      if ((this.multiplayerSlot === 0 && this.p1Confirmed && this.p1Index === index) ||
          (this.remoteP1Confirmed && this.remoteP1Index === index)) {
        ctx.strokeStyle = numColor(0xe74c3c);
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);
      }
      if ((this.multiplayerSlot === 1 && this.p2Confirmed && this.p2Index === index) ||
          (this.remoteP2Confirmed && this.remoteP2Index === index)) {
        ctx.strokeStyle = numColor(0x3498db);
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);
      }
    } else {
      if (this.p1Confirmed && this.p1Index === index) {
        ctx.strokeStyle = numColor(0xe74c3c);
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);
      }
      if (this.p2Confirmed && this.p2Index === index) {
        ctx.strokeStyle = numColor(0x3498db);
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);
      }
    }

    const cx = x + w / 2;
    const portraitY = y + 8;
    this.drawPortrait(ctx, character, cx, portraitY);

    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = numColor(0xecf0f1);
    ctx.fillText(character.name, cx, y + 72);

    this.drawTags(ctx, character.tags, cx, y + 94);

    this.drawStatBar(ctx, 'HP', character.hp, 150, x + 12, y + 122, w - 24, numColor(0x2ecc71));
    this.drawStatBar(ctx, 'SPD', character.speed, 300, x + 12, y + 138, w - 24, numColor(0x3498db));
    this.drawStatBar(ctx, 'ATK', character.attackDamage, 20, x + 12, y + 154, w - 24, numColor(0xe74c3c));

    ctx.fillStyle = numColor(0xffffff, 0.06);
    ctx.fillRect(x + 12, y + 174, w - 24, 1);

    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = numColor(0xf1c40f);
    ctx.fillText('\u25C6 ' + character.specialName, x + 12, y + 180);
    ctx.fillStyle = numColor(0x9b59b6);
    ctx.fillText('\u2605 ' + character.superName, x + 12, y + 198);

    ctx.fillStyle = numColor(0xffffff, 0.06);
    ctx.fillRect(x + 12, y + 218, w - 24, 1);

    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = numColor(0x7f8c8d);
    ctx.fillText(`Range: ${character.attackRange}  CD: ${character.specialCooldown}s`, cx, y + 224);

    ctx.restore();
  }

  drawPortrait(ctx, character, cx, portraitY) {
    ctx.globalAlpha = this.cards[characters.indexOf(character)].alpha;
    const c = character;

    ctx.fillStyle = numColor(0x000000, 0.3);
    ctx.beginPath();
    ctx.arc(cx, portraitY + 65, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = c.legColor;
    ctx.fillRect(cx - 7, portraitY + 30, 3, 35);
    ctx.fillRect(cx + 4, portraitY + 30, 3, 35);

    const bodyTop = portraitY + 30;
    const bodyBot = portraitY + 62;
    const bw = c.bodyWidth;

    ctx.fillStyle = c.bodyColor;
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.45, bodyTop);
    ctx.lineTo(cx + bw * 0.45, bodyTop);
    ctx.lineTo(cx + bw * 0.45 + 2, bodyBot);
    ctx.lineTo(cx - bw * 0.45 - 2, bodyBot);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = c.accentColor;
    ctx.fillRect(cx - bw * 0.4, bodyTop + 2, bw * 0.8, 4);

    ctx.fillStyle = c.skinColor;
    ctx.fillRect(cx - bw * 0.5, bodyTop + 8, 4, 20);
    ctx.fillRect(cx + bw * 0.5 - 4, bodyTop + 8, 4, 20);

    const headY = bodyTop - 9;
    ctx.beginPath();
    ctx.arc(cx, headY, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = c.hairColor;
    ctx.beginPath();
    ctx.arc(cx, headY - 2, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 11, headY - 2, 22, 4);

    ctx.fillStyle = '#000000';
    ctx.fillRect(cx + 1, headY - 2, 3, 3);
    ctx.fillRect(cx - 4, headY - 2, 3, 3);

    ctx.save();
    ctx.translate(cx + 22, portraitY + 58);
    ctx.rotate(c.getWeaponAngle ? c.getWeaponAngle(false) : 0);
    c.renderWeapon(ctx, true, false);
    ctx.restore();

    ctx.globalAlpha = 1;
  }

  drawTags(ctx, tags, cx, y) {
    if (!tags || tags.length === 0) return;
    let totalW = 0;
    ctx.font = '10px sans-serif';
    const widths = [];
    for (const tag of tags) {
      const w = ctx.measureText(tag).width;
      widths.push(w);
      totalW += w + 12;
    }
    totalW -= 6;
    let tx = cx - totalW / 2;
    for (let i = 0; i < tags.length; i++) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = numColor(0xbdc3c7);
      ctx.fillText(tags[i], tx + 6, y + 9);
      tx += widths[i] + 18;
    }
  }

  drawStatBar(ctx, label, value, maxValue, x, y, width, color) {
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = numColor(0x95a5a6);
    ctx.fillText(label, x, y + 1);

    ctx.textAlign = 'right';
    ctx.fillStyle = numColor(0xecf0f1);
    ctx.fillText(`${value}`, x + width, y + 1);

    const barX = x + 34;
    const barW = width - 58;
    ctx.fillStyle = numColor(0xffffff, 0.08);
    ctx.fillRect(barX, y + 2, barW, 8);
    ctx.fillStyle = color;
    ctx.fillRect(barX, y + 2, barW * Math.min(value / maxValue, 1), 8);
  }

  drawLegend(ctx) {
    ctx.fillStyle = numColor(0x000000, 0.4);
    ctx.fillRect(10, 465, 200, 50);

    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    if (this.multiplayerSlot != null) {
      const youLabel = this.multiplayerSlot === 0 ? 'P1' : 'P2';
      const youColor = this.multiplayerSlot === 0 ? '#e74c3c' : '#3498db';
      ctx.fillStyle = youColor;
      ctx.fillText(`\u25CF ${youLabel} (YOU)`, 20, 473);
      ctx.fillStyle = numColor(0x7f8c8d);
      ctx.fillText('Move: A/D  Confirm: J', 20, 490);
      ctx.fillText('Jump: W  Block: S', 20, 505);

      ctx.textAlign = 'right';
      const oppLabel = this.multiplayerSlot === 0 ? 'P2' : 'P1';
      const oppColor = this.multiplayerSlot === 0 ? '#3498db' : '#e74c3c';
      ctx.fillStyle = oppColor;
      ctx.fillText(`\u25CF ${oppLabel} (Opponent)`, 940, 473);
    } else {
      ctx.fillStyle = numColor(0xe74c3c);
      ctx.fillText('\u25BC Player 1 (WASD)', 20, 473);
      ctx.fillStyle = numColor(0x7f8c8d);
      ctx.fillText('Move: A/D  Confirm: J', 20, 490);
      ctx.fillText('Jump: W  Block: S', 20, 505);

      ctx.textAlign = 'right';
      ctx.fillStyle = numColor(0x3498db);
      ctx.fillText('Player 2 (Numpad) \u25B2', 940, 473);
      ctx.fillStyle = numColor(0x7f8c8d);
      ctx.fillText('Move: 4/6  Confirm: 1', 940, 490);
      ctx.fillText('Jump: 8  Block: 5', 940, 505);
    }
  }
}
