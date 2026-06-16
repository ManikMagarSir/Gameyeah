function generateWav(samples, sampleRate) {
  const len = samples.length;
  const buffer = new ArrayBuffer(44 + len * 2);
  const v = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) v.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  v.setUint32(4, 36 + len * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  writeStr(36, 'data');
  v.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s * 0x7FFF, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function synthTone(freq, duration, type, volume, sr) {
  const n = Math.floor(sr * duration);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let v = 0;
    switch (type) {
      case 'sine': v = Math.sin(2 * Math.PI * freq * t); break;
      case 'square': v = Math.sin(2 * Math.PI * freq * t) >= 0 ? 1 : -1; break;
      case 'saw': v = 2 * (freq * t - Math.floor(freq * t + 0.5)); break;
      case 'noise': v = Math.random() * 2 - 1; break;
    }
    const env = Math.min(1, (n - i) / (sr * 0.02));
    s[i] = v * volume * env;
  }
  return s;
}

function synthSweep(freqStart, freqEnd, duration, type, volume, sr) {
  const n = Math.floor(sr * duration);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const f = freqStart + (freqEnd - freqStart) * (i / n);
    let v = 0;
    switch (type) {
      case 'sine': v = Math.sin(2 * Math.PI * f * t); break;
      case 'square': v = Math.sin(2 * Math.PI * f * t) >= 0 ? 1 : -1; break;
      case 'saw': v = 2 * (f * t - Math.floor(f * t + 0.5)); break;
    }
    const env = Math.min(1, (n - i) / (sr * 0.03));
    s[i] = v * volume * env;
  }
  return s;
}

function mix(...args) {
  const maxLen = Math.max(...args.map(a => a.length));
  const r = new Float32Array(maxLen);
  for (const a of args) {
    for (let i = 0; i < a.length; i++) r[i] += a[i];
  }
  return r;
}

function noise(duration, volume, sr) {
  const n = Math.floor(sr * duration);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const env = Math.min(1, (n - i) / (sr * 0.04));
    s[i] = (Math.random() * 2 - 1) * volume * env;
  }
  return s;
}

function filterLow(samples, freq, sr) {
  const rc = 1 / (2 * Math.PI * freq);
  const dt = 1 / sr;
  const alpha = dt / (rc + dt);
  const r = new Float32Array(samples.length);
  r[0] = samples[0];
  for (let i = 1; i < samples.length; i++) {
    r[i] = r[i - 1] + alpha * (samples[i] - r[i - 1]);
  }
  return r;
}

const SR = 22050;

const SOUNDS = {
  hit: () => {
    const n = noise(0.08, 0.8, SR);
    const filtered = filterLow(n, 600, SR);
    const t = synthTone(180, 0.06, 'square', 0.3, SR);
    return generateWav(mix(filtered, t), SR);
  },
  block: () => {
    const n = noise(0.05, 0.5, SR);
    const filtered = filterLow(n, 200, SR);
    return generateWav(filtered, SR);
  },
  special: () => {
    const sw = synthSweep(400, 1500, 0.15, 'saw', 0.25, SR);
    const n = noise(0.12, 0.3, SR);
    const filtered = filterLow(n, 3000, SR);
    return generateWav(mix(sw, filtered), SR);
  },
  super: () => {
    const layers = [];
    for (let i = 0; i < 3; i++) {
      layers.push(synthSweep(300 + i * 200, 600 + i * 300, 0.3, 'sine', 0.3 / (i + 1), SR));
    }
    const n = noise(0.25, 0.5, SR);
    const filtered = filterLow(n, 500, SR);
    let m = mix(...layers, filtered);
    const pad = new Float32Array(Math.floor(SR * 0.1));
    const r = new Float32Array(m.length + pad.length);
    r.set(m);
    return generateWav(r, SR);
  },
  ko: () => {
    const t1 = synthSweep(300, 40, 0.5, 'sine', 0.5, SR);
    const n = noise(0.15, 0.4, SR);
    const filtered = filterLow(n, 400, SR);
    const r = new Float32Array(t1.length);
    r.set(t1);
    for (let i = 0; i < filtered.length && i < r.length; i++) r[i] += filtered[i];
    return generateWav(r, SR);
  },
  select: () => {
    return generateWav(synthTone(600, 0.08, 'sine', 0.2, SR), SR);
  },
  confirm: () => {
    const t1 = synthTone(500, 0.12, 'sine', 0.25, SR);
    const t2 = synthTone(700, 0.12, 'sine', 0.25, SR);
    const gap = new Float32Array(Math.floor(SR * 0.05));
    const r = new Float32Array(t1.length + gap.length + t2.length);
    r.set(t1);
    r.set(t2, t1.length + gap.length);
    return generateWav(r, SR);
  },
  dash: () => {
    const n = noise(0.08, 0.5, SR);
    const filtered = filterLow(n, 2000, SR);
    const sw = synthSweep(400, 800, 0.08, 'sine', 0.15, SR);
    return generateWav(mix(filtered, sw), SR);
  },
  jump: () => {
    return generateWav(synthSweep(200, 400, 0.08, 'sine', 0.15, SR), SR);
  },
  land: () => {
    return generateWav(synthSweep(100, 30, 0.06, 'sine', 0.25, SR), SR);
  },
  projectile: () => {
    const n = noise(0.08, 0.4, SR);
    const filtered = filterLow(n, 3000, SR);
    const sw = synthSweep(600, 1200, 0.08, 'sine', 0.15, SR);
    return generateWav(mix(filtered, sw), SR);
  },
  pushblock: () => {
    const sw1 = synthSweep(800, 2000, 0.06, 'sine', 0.2, SR);
    const sw2 = synthSweep(2000, 500, 0.08, 'sine', 0.15, SR);
    const gap = new Float32Array(Math.floor(SR * 0.02));
    const r = new Float32Array(sw1.length + gap.length + sw2.length);
    r.set(sw1);
    r.set(sw2, sw1.length + gap.length);
    return generateWav(r, SR);
  },
  projectile_hit: () => {
    const n = noise(0.06, 0.6, SR);
    const filtered = filterLow(n, 1000, SR);
    const t = synthTone(300, 0.04, 'sine', 0.3, SR);
    return generateWav(mix(filtered, t), SR);
  },
  charge: () => {
    return generateWav(synthSweep(400, 800, 0.2, 'sine', 0.2, SR), SR);
  },
  rise: () => {
    return generateWav(synthSweep(200, 600, 0.1, 'sine', 0.2, SR), SR);
  },
  round_start: () => {
    const t1 = synthTone(440, 0.5, 'sine', 0.3, SR);
    const t2 = synthTone(660, 0.3, 'sine', 0.15, SR);
    const r = new Float32Array(t1.length);
    r.set(t1);
    for (let i = 0; i < t2.length; i++) r[i] += t2[i];
    return generateWav(r, SR);
  },
  timer_warning: () => {
    return generateWav(synthTone(800, 0.03, 'square', 0.15, SR), SR);
  },
};

function generateBGM() {
  const bpm = 145;
  const beatLen = 60 / bpm;
  const beats = 32;
  const totalTime = beats * beatLen;
  const totalSamples = Math.floor(SR * totalTime);
  const bgm = new Float32Array(totalSamples);

  for (let beat = 0; beat < beats; beat++) {
    const tStart = beat * beatLen;
    const sampleStart = Math.floor(tStart * SR);

    const kick = (beat % 4 === 0);
    const snare = (beat % 4 === 2) || (beat === 11) || (beat === 15);
    const bassNotes = [110, 110, 110, 110, 130.8, 130.8, 130.8, 130.8,
                       110, 110, 110, 110, 146.8, 146.8, 146.8, 110];

    if (kick) {
      const k = synthSweep(200, 30, 0.12, 'sine', 0.5, SR);
      for (let i = 0; i < k.length && sampleStart + i < totalSamples; i++) {
        bgm[sampleStart + i] += k[i];
      }
    }
    if (snare) {
      const n = noise(0.08, 0.35, SR);
      for (let i = 0; i < n.length && sampleStart + i < totalSamples; i++) {
        bgm[sampleStart + i] += n[i];
      }
    }

    const note = bassNotes[beat % bassNotes.length];
    if (note) {
      const b = synthTone(note, beatLen * 0.8, 'triangle', 0.2, SR);
      for (let i = 0; i < b.length && sampleStart + i < totalSamples; i++) {
        bgm[sampleStart + i] += b[i];
      }
    }

    for (let sub = 0; sub < 2; sub++) {
      const ht = synthTone(800 + Math.random() * 200, 0.025, 'noise', 0.08, SR);
      const hs = sampleStart + Math.floor(sub * beatLen / 2 * SR);
      for (let i = 0; i < ht.length && hs + i < totalSamples; i++) {
        bgm[hs + i] += ht[i];
      }
    }
  }

  for (let i = 0; i < totalSamples; i++) {
    bgm[i] = Math.max(-1, Math.min(1, bgm[i]));
  }

  // Loop twice
  const r = new Float32Array(totalSamples * 2);
  r.set(bgm);
  r.set(bgm, totalSamples);
  return generateWav(r, SR);
}

export class SoundManager {
  constructor() {
    this.howlerInitialized = false;
    this.sfx = {};
    this.bgmHowl = null;
    this.bgmPlaying = false;
    this.enabled = true;
  }

  async init() {
    if (this.howlerInitialized) return;
    if (typeof Howl === 'undefined') {
      console.warn('Howler.js not loaded');
      this.enabled = false;
      return;
    }
    this.howlerInitialized = true;

    try {
      const entries = Object.entries(SOUNDS);
      for (const [name, gen] of entries) {
        const blob = gen();
        const url = URL.createObjectURL(blob);
        this.sfx[name] = new Howl({
          src: [url],
          format: ['wav'],
          volume: name === 'hit' ? 0.6 : name === 'ko' ? 0.8 : name === 'super' ? 0.5 : 0.4,
        });
      }

      if (!this._bgmUrl) {
        const bgmBlob = generateBGM();
        this._bgmUrl = URL.createObjectURL(bgmBlob);
      }
      this.bgmHowl = new Howl({
        src: [this._bgmUrl],
        format: ['wav'],
        volume: 0.2,
        loop: true,
      });
    } catch (e) {
      console.warn('Sound init failed:', e);
      this.enabled = false;
    }
  }

  resume() {
    if (!this.enabled) return;
    this.init();
    if (Howler && Howler.ctx && Howler.ctx.state === 'suspended') {
      Howler.ctx.resume();
    }
  }

  _play(name) {
    if (!this.enabled || !this.sfx[name]) return;
    this.resume();
    try { this.sfx[name].play(); } catch (e) {}
  }

  playHit() { this._play('hit'); }
  playBlock() { this._play('block'); }
  playSpecial() { this._play('special'); }
  playSuper() { this._play('super'); }
  playKO() { this._play('ko'); }
  playSelect() { this._play('select'); }
  playConfirm() { this._play('confirm'); }
  playDash() { this._play('dash'); }
  playJump() { this._play('jump'); }
  playLand() { this._play('land'); }
  playProjectile() { this._play('projectile'); }
  playPushblock() { this._play('pushblock'); }
  playProjectileHit() { this._play('projectile_hit'); }
  playCharge() { this._play('charge'); }
  playRise() { this._play('rise'); }
  playRoundStart() { this._play('round_start'); }
  playTimerWarning() { this._play('timer_warning'); }

  startBGM() {
    if (!this.enabled || !this.bgmHowl || this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.resume();
    this.bgmHowl.play();
  }

  stopBGM() {
    this.bgmPlaying = false;
    if (this.bgmHowl) {
      this.bgmHowl.stop();
    }
  }
}
