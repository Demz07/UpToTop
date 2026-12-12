/* Up to Top - optional microphone voice boost.
 * Solo boost is analysed locally; multiplayer voice sends audio to lobby peers.
 * getUserMedia requires a secure context (https:// or localhost).
 */
(function (U) {
  'use strict';

  U.Mic = {
    supported: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    enabled: false,
    status: 'off',        // off | requesting | on | denied | unsupported | error
    sensitivity: 0.5,
    threshold: 0.115,
    level: 0,
    peak: 0,
    cooldown: 0,

    stream: null,
    ctx: null,
    analyser: null,
    buf: null,
    source: null,
    voice: false,
    _requestId: 0,

    setSensitivity: function (s) {
      this.sensitivity = U.clamp(s, 0, 1);
      this.threshold = 0.18 - 0.13 * this.sensitivity;
    },

    enable: function (opts) {
      const self = this;
      const voice = !!(opts && opts.voice);
      if (!this.supported) {
        this.status = 'unsupported';
        return Promise.resolve(false);
      }
      if (this.enabled && this.voice === voice) { this.status = 'on'; return Promise.resolve(true); }
      if (this.enabled && this.voice !== voice) this.disable();
      if (this.status === 'requesting') return Promise.resolve(false);

      this.status = 'requesting';
      this.voice = voice;
      const requestId = ++this._requestId;

      // Create the AudioContext synchronously inside the user gesture so the
      // browser allows it to start. getUserMedia is requested afterwards.
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.status = 'unsupported'; return Promise.resolve(false); }
      try {
        this.ctx = new AC();
      } catch (e) {
        this.status = 'error';
        return Promise.resolve(false);
      }
      const unlocked = this.ctx.resume ? this.ctx.resume().catch(function () {}) : Promise.resolve();

      return unlocked.then(function () {
        if (requestId !== self._requestId) return null;
        return navigator.mediaDevices.getUserMedia({
          audio: voice
            ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
            : { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
        });
      }).then(function (stream) {
        if (!stream) return false;
        if (requestId !== self._requestId || !self.ctx) {
          stream.getTracks().forEach(function (t) { t.stop(); });
          return false;
        }
        self.stream = stream;
        self.source = self.ctx.createMediaStreamSource(self.stream);
        self.analyser = self.ctx.createAnalyser();
        self.analyser.fftSize = 1024;
        self.analyser.smoothingTimeConstant = 0.6;
        self.source.connect(self.analyser);
        self.buf = new Uint8Array(self.analyser.fftSize);
        self.enabled = true;
        self.status = 'on';
        return true;
      }).catch(function (err) {
        if (requestId !== self._requestId) return false;
        if (err && err.name === 'NotAllowedError') self.status = 'denied';
        else if (err && err.name === 'NotFoundError') self.status = 'error';
        else self.status = 'error';
        self.voice = false;
        self._release();
        return false;
      });
    },

    getStream: function () {
      return this.stream;
    },

    disable: function () {
      this._requestId++;
      this._release();
      this.enabled = false;
      this.voice = false;
      this.status = 'off';
      this.level = 0;
      this.peak = 0;
      this.cooldown = 0;
    },

    _release: function () {
      try { if (this.source) this.source.disconnect(); } catch (e) {}
      try { if (this.analyser) this.analyser.disconnect(); } catch (e) {}
      try {
        if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); });
      } catch (e) {}
      try { if (this.ctx && this.ctx.close) this.ctx.close(); } catch (e) {}
      this.stream = null;
      this.ctx = null;
      this.analyser = null;
      this.source = null;
      this.buf = null;
    },

    update: function (dt) {
      if (this.cooldown > 0) this.cooldown -= dt;
      if (!this.enabled || !this.analyser) {
        this.level += (0 - this.level) * Math.min(1, dt * 10);
        return false;
      }
      this.analyser.getByteTimeDomainData(this.buf);
      let sum = 0;
      for (let i = 0; i < this.buf.length; i++) {
        const v = (this.buf[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / this.buf.length);
      this.level += (rms - this.level) * Math.min(1, dt * 14);
      this.peak = Math.max(this.peak - dt * 1.6, rms);

      if (this.level > this.threshold && this.cooldown <= 0) {
        this.cooldown = 1.1;
        return true;
      }
      return false;
    }
  };

})(window.UTT = window.UTT || {});
