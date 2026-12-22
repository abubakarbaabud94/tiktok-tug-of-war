(function (global) {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.volume = 0.75;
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

    _noiseBurst(ctx, startTime, duration, level, filterFreq = 800) {
      const sampleRate = ctx.sampleRate;
      const frameCount = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = ctx.createBuffer(1, frameCount, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frameCount; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp((-i / frameCount) * 3.5);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, startTime);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(level, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(startTime);
    }

    playPull(tier = 'small', combo = 1, side = 'left') {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const v = this.volume;
      const comboPitch = Math.min(140, (combo - 1) * 14);
      const basePitch = side === 'left' ? 165 : 192;

      // TIER 1 (Small — Mawar / TikTok / Chat / Like): Crisp snappy tug + upbeat pop
      if (tier === 'small') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(basePitch + comboPitch, now);
        osc.frequency.exponentialRampToValueAtTime(68, now + 0.09);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(v * 0.18, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
        return;
      }

      // TIER 2 (Medium — Finger Heart / GG / Follow): Power-up surge + electric spark chime
      if (tier === 'medium') {
        const bass = ctx.createOscillator();
        const bGain = ctx.createGain();
        bass.type = 'sawtooth';
        bass.frequency.setValueAtTime(basePitch + 40, now);
        bass.frequency.exponentialRampToValueAtTime(55, now + 0.18);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(v * 0.24, now + 0.012);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        bass.connect(bGain);
        bGain.connect(ctx.destination);
        bass.start(now);
        bass.stop(now + 0.22);

        [392, 523.25, 659.25].forEach((freq, idx) => {
          const c = ctx.createOscillator();
          const cg = ctx.createGain();
          const t = now + idx * 0.05;
          c.type = 'triangle';
          c.frequency.setValueAtTime(freq, t);
          cg.gain.setValueAtTime(0.001, t);
          cg.gain.linearRampToValueAtTime(v * 0.18, t + 0.012);
          cg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
          c.connect(cg);
          cg.connect(ctx.destination);
          c.start(t);
          c.stop(t + 0.24);
        });
        return;
      }

      // TIER 3 (Big — Donat / Topi): SUPER MODE impact boom + lightning crack + comic bonk + brass triad!
      if (tier === 'big') {
        // Thunder impact noise
        this._noiseBurst(ctx, now, 0.28, v * 0.34, 1400);

        // Sub bass slam
        const sub = ctx.createOscillator();
        const sg = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(145, now);
        sub.frequency.exponentialRampToValueAtTime(36, now + 0.32);
        sg.gain.setValueAtTime(v * 0.42, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        sub.connect(sg);
        sg.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 0.38);

        // Comic stun bonk on enemy
        const bonk = ctx.createOscillator();
        const bg = ctx.createGain();
        bonk.type = 'sine';
        bonk.frequency.setValueAtTime(480, now + 0.14);
        bonk.frequency.exponentialRampToValueAtTime(190, now + 0.28);
        bg.gain.setValueAtTime(0.001, now + 0.14);
        bg.gain.linearRampToValueAtTime(v * 0.22, now + 0.155);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        bonk.connect(bg);
        bg.connect(ctx.destination);
        bonk.start(now + 0.14);
        bonk.stop(now + 0.32);

        // Heroic Super Mode brass chord
        [440, 554.37, 659.25, 880].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const og = ctx.createGain();
          const t = now + 0.05 + idx * 0.055;
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, t);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(2200, t);
          og.gain.setValueAtTime(0.001, t);
          og.gain.linearRampToValueAtTime(v * 0.16, t + 0.02);
          og.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
          osc.connect(lp);
          lp.connect(og);
          og.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.45);
        });
        return;
      }

      // TIER 4 (Mega — Singa / Galaxy): SULTAN ULTIMATE TAKEOVER!!
      // 1. Massive seismic thunder + roaring sub drop
      this._noiseBurst(ctx, now, 0.65, v * 0.46, 950);
      this._noiseBurst(ctx, now + 0.22, 0.45, v * 0.28, 2600);

      const drop = ctx.createOscillator();
      const dg = ctx.createGain();
      drop.type = 'sawtooth';
      drop.frequency.setValueAtTime(160, now);
      drop.frequency.exponentialRampToValueAtTime(28, now + 0.65);
      const dlp = ctx.createBiquadFilter();
      dlp.type = 'lowpass';
      dlp.frequency.setValueAtTime(520, now);
      dg.gain.setValueAtTime(v * 0.44, now);
      dg.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      drop.connect(dlp);
      dlp.connect(dg);
      dg.connect(ctx.destination);
      drop.start(now);
      drop.stop(now + 0.72);

      // 2. Epic Stadium Horn Fanfare (double-detuned sawtooth)
      const hornNotes = [
        { f: 261.63, t: 0.06, d: 0.26 },
        { f: 329.63, t: 0.18, d: 0.26 },
        { f: 392.0, t: 0.3, d: 0.28 },
        { f: 523.25, t: 0.44, d: 0.75 }
      ];
      hornNotes.forEach(({ f, t, d }) => {
        [-4, 4].forEach((detune) => {
          const h = ctx.createOscillator();
          const hg = ctx.createGain();
          const lp = ctx.createBiquadFilter();
          h.type = 'sawtooth';
          h.frequency.setValueAtTime(f, now + t);
          h.detune.setValueAtTime(detune, now + t);
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1900, now + t);
          hg.gain.setValueAtTime(0.001, now + t);
          hg.gain.linearRampToValueAtTime(v * 0.15, now + t + 0.03);
          hg.gain.exponentialRampToValueAtTime(0.001, now + t + d);
          h.connect(lp);
          lp.connect(hg);
          hg.connect(ctx.destination);
          h.start(now + t);
          h.stop(now + t + d + 0.04);
        });
      });

      // 3. Sparkling Sultan Gold Coin Cascade
      [1046.5, 1318.5, 1567.98, 2093.0, 1567.98, 2093.0].forEach((freq, i) => {
        const coin = ctx.createOscillator();
        const cg = ctx.createGain();
        const t = now + 0.45 + i * 0.07;
        coin.type = 'sine';
        coin.frequency.setValueAtTime(freq, t);
        cg.gain.setValueAtTime(0.001, t);
        cg.gain.linearRampToValueAtTime(v * 0.14, t + 0.01);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        coin.connect(cg);
        cg.connect(ctx.destination);
        coin.start(t);
        coin.stop(t + 0.28);
      });
    }

    playSuddenDeath() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [330, 330, 440, 587.33].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.13;
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(this.volume * 0.16, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.14);
      });
    }

    playVictory() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      this._noiseBurst(ctx, now, 0.25, this.volume * 0.2, 2200);
      const fanfare = [
        { f: 523.25, t: 0.0, d: 0.16 },
        { f: 659.25, t: 0.14, d: 0.16 },
        { f: 783.99, t: 0.28, d: 0.16 },
        { f: 1046.5, t: 0.44, d: 0.65 }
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
