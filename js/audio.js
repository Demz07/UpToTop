/* Up to Top - procedural audio (no audio files ship with the kit).
 * Short synthesized SFX + a soft looping chiptune.
 */
(function (U) {
  'use strict';

  const A = U.Audio = {
    ctx: null,
    master: null,
    sfxGain: null,
    musicGain: null,
    musicOn: true,
    sfxOn: true,
    _timer: null,
    _nextNote: 0,
    _step: 0,

    init: function () {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch (e) { return; }
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? 0.26 : 0;
      this.musicGain.connect(this.master);
      this._startMusic();
    },

    resume: function () {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    },

    suspend: function () {
      if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
    },

    setMusic: function (on) {
      this.musicOn = !!on;
      if (this.musicGain) this.musicGain.gain.value = on ? 0.26 : 0;
    },

    setSfx: function (on) { this.sfxOn = !!on; },

    _beep: function (freq, dur, type, vol, slideTo, delay) {
      if (!this.ctx || !this.sfxOn) return;
      const t0 = this.ctx.currentTime + (delay || 0);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      const v = vol == null ? 0.28 : vol;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(v, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t0);
      o.stop(t0 + dur + 0.03);
    },

    _noise: function (dur, vol, cutoff, delay) {
      if (!this.ctx || !this.sfxOn) return;
      const t0 = this.ctx.currentTime + (delay || 0);
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cutoff || 1200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol == null ? 0.2 : vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(this.sfxGain);
      src.start(t0);
    },

    sfx: function (name) {
      if (!this.ctx || !this.sfxOn) return;
      switch (name) {
        case 'click':
          this._beep(680, 0.05, 'square', 0.16, 900);
          break;
        case 'jump':
          this._beep(360, 0.12, 'square', 0.2, 720);
          break;
        case 'double':
          this._beep(520, 0.12, 'triangle', 0.2, 980);
          break;
        case 'land':
          this._beep(180, 0.07, 'triangle', 0.22, 90);
          this._noise(0.06, 0.1, 700);
          break;
        case 'lavaWarning':
          this._beep(220, 0.15, 'triangle', 0.12, 145);
          this._beep(220, 0.15, 'triangle', 0.12, 145, 0.2);
          break;
        case 'coin':
          this._beep(900, 0.07, 'square', 0.16, 1250);
          this._beep(1320, 0.09, 'square', 0.14, 1600, 0.06);
          break;
        case 'star':
          [784, 988, 1175, 1568].forEach((f, i) => this._beep(f, 0.1, 'triangle', 0.16, f, i * 0.06));
          break;
        case 'power':
          [523, 659, 784, 1046].forEach((f, i) => this._beep(f, 0.12, 'square', 0.16, f * 1.02, i * 0.07));
          break;
        case 'shield':
          this._beep(300, 0.28, 'sine', 0.24, 900);
          break;
        case 'stun':
          this._beep(880, 0.18, 'sawtooth', 0.2, 140);
          this._beep(1200, 0.12, 'square', 0.14, 220, 0.08);
          this._noise(0.2, 0.18, 2400);
          break;
        case 'hit':
          this._beep(150, 0.2, 'sawtooth', 0.24, 60);
          this._noise(0.18, 0.24, 900);
          break;
        case 'rocket':
          this._noise(0.4, 0.28, 1600);
          this._beep(200, 0.4, 'sawtooth', 0.18, 520);
          break;
        case 'count':
          this._beep(440, 0.12, 'square', 0.22, 440);
          break;
        case 'go':
          this._beep(880, 0.24, 'square', 0.24, 880);
          this._beep(1320, 0.24, 'triangle', 0.16, 1320, 0.02);
          break;
        case 'win':
          [523, 659, 784, 1046, 1318].forEach((f, i) => this._beep(f, 0.18, 'square', 0.18, f, i * 0.12));
          break;
        case 'lose':
          [392, 330, 262, 196].forEach((f, i) => this._beep(f, 0.24, 'triangle', 0.2, f * 0.98, i * 0.14));
          break;
        case 'buy':
          [660, 880, 1100].forEach((f, i) => this._beep(f, 0.1, 'square', 0.16, f, i * 0.06));
          break;
        case 'deny':
          this._beep(200, 0.18, 'square', 0.2, 120);
          break;
        default:
          this._beep(600, 0.05, 'square', 0.14, 600);
      }
    },

    _musicNote: function (freq, t, dur, type, vol) {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.musicGain);
      o.start(t);
      o.stop(t + dur + 0.05);
    },

    _startMusic: function () {
      if (this._timer || !this.ctx) return;
      const scale = [0, 3, 5, 7, 10];
      this._nextNote = this.ctx.currentTime + 0.2;
      this._step = 0;
      const self = this;
      this._timer = setInterval(function () {
        if (!self.ctx) return;
        if (!self.musicOn) { self._nextNote = self.ctx.currentTime + 0.2; return; }
        if (self.ctx.state === 'suspended') return;
        while (self._nextNote < self.ctx.currentTime + 0.4) {
          const t = self._nextNote;
          const s = self._step;
          const octave = (Math.floor(s / scale.length) % 2 === 0) ? 0 : 12;
          const semi = scale[s % scale.length] + octave;
          const freq = 220 * Math.pow(2, semi / 12);
          self._musicNote(freq, t, 0.34, 'triangle', 0.05);
          if (s % 4 === 0) self._musicNote(freq / 2, t, 0.7, 'sine', 0.05);
          self._nextNote += 0.32;
          self._step++;
        }
      }, 60);
    }
  };

})(window.UTT = window.UTT || {});
