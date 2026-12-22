(function (global) {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.volume = 0.7;
    }

    _ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    unlock() {
      this._ensureContext();
    }

    setSettings({ enabled, volume }) {
      if (typeof enabled === 'boolean') this.enabled = enabled;
      if (typeof volume === 'number') this.volume = Math.max(0, Math.min(1, volume));
    }

    playPull(tier = 'small', combo = 1, side = 'left') {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const gainLevel = this.volume * (tier === 'mega' ? 0.42 : tier === 'big' ? 0.34 : tier === 'medium' ? 0.24 : 0.16);

      // Punchy bass thud for rope yank
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tier === 'mega' || tier === 'big' ? 'sawtooth' : 'triangle';

      const basePitch = side === 'left' ? 160 : 185;
      const comboBoost = Math.min(140, (combo - 1) * 14);
      osc.frequency.setValueAtTime(basePitch + comboBoost, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + (tier === 'small' ? 0.09 : 0.18));

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (tier === 'small' ? 0.12 : 0.22));

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);

      // Rising chime for medium/big/mega gifts
      if (tier === 'medium' || tier === 'big' || tier === 'mega') {
        const notes =
          tier === 'mega'
            ? [523.25, 659.25, 783.99, 1046.5]
            : tier === 'big'
              ? [440, 554.37, 659.25]
              : [392, 523.25];
        notes.forEach((freq, idx) => {
          const chime = ctx.createOscillator();
          const cGain = ctx.createGain();
          const t = now + idx * 0.065;
          chime.type = 'sine';
          chime.frequency.setValueAtTime(freq, t);
          cGain.gain.setValueAtTime(0.001, t);
          cGain.gain.linearRampToValueAtTime(this.volume * 0.18, t + 0.015);
          cGain.gain.exponentialRampToValueAtTime(0.001, t + (tier === 'mega' ? 0.45 : 0.22));
          chime.connect(cGain);
          cGain.connect(ctx.destination);
          chime.start(t);
          chime.stop(t + 0.48);
        });
      }
    }

    playSuddenDeath() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [330, 330, 440].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.14;
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(this.volume * 0.16, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.13);
      });
    }

    playVictory() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const fanfare = [
        { f: 523.25, t: 0.0, d: 0.16 },
        { f: 659.25, t: 0.14, d: 0.16 },
        { f: 783.99, t: 0.28, d: 0.16 },
        { f: 1046.5, t: 0.44, d: 0.55 }
      ];
      fanfare.forEach(({ f, t, d }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + t);
        gain.gain.setValueAtTime(0.001, now + t);
        gain.gain.linearRampToValueAtTime(this.volume * 0.28, now + t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + t);
        osc.stop(now + t + d + 0.05);
      });
    }
  }

  global.GameSFX = new SoundEngine();
})(window);
