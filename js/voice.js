(function (U) {
  'use strict';

  U.Voice = {
    ctx: null,
    master: null,
    muted: false,
    volume: 0.9,
    streams: {},
    nodes: {},
    levels: {},

    ensureContext: function () {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
        return this.ctx;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
      } catch (e) {
        this.ctx = null;
        this.master = null;
      }
      return this.ctx;
    },

    attach: function (id, stream) {
      if (!id || !stream) return;
      this.detach(id);
      this.streams[id] = stream;
      const ctx = this.ensureContext();
      if (ctx && this.master) {
        try {
          const src = ctx.createMediaStreamSource(stream);
          const gain = ctx.createGain();
          const analyser = ctx.createAnalyser();
          gain.gain.value = 1;
          analyser.fftSize = 512;
          analyser.smoothingTimeConstant = 0.6;
          src.connect(analyser);
          analyser.connect(gain);
          gain.connect(this.master);
          this.nodes[id] = { src: src, gain: gain, analyser: analyser, buf: new Uint8Array(analyser.fftSize) };
          this.levels[id] = 0;
          return;
        } catch (e) {
          this.nodes[id] = null;
        }
      }
      const el = document.createElement('audio');
      el.autoplay = true;
      el.playsInline = true;
      el.srcObject = stream;
      el.style.display = 'none';
      document.body.appendChild(el);
      el.play().catch(function () {});
      this.nodes[id] = { el: el };
    },

    detach: function (id) {
      const n = this.nodes[id];
      if (n) {
        try { if (n.src) n.src.disconnect(); } catch (e) {}
        try { if (n.analyser) n.analyser.disconnect(); } catch (e) {}
        try { if (n.gain) n.gain.disconnect(); } catch (e) {}
        try { if (n.el) { n.el.pause(); n.el.srcObject = null; n.el.remove(); } } catch (e) {}
        delete this.nodes[id];
      }
      delete this.streams[id];
      delete this.levels[id];
    },

    detachAll: function () {
      const ids = Object.keys(this.nodes);
      for (let i = 0; i < ids.length; i++) this.detach(ids[i]);
    },

    setMuted: function (muted) {
      this.muted = !!muted;
      const stream = U.Mic.getStream();
      if (stream) {
        stream.getAudioTracks().forEach(function (t) { t.enabled = !muted; });
      }
    },

    toggleMute: function () {
      this.setMuted(!this.muted);
      return this.muted;
    },

    setVolume: function (v) {
      this.volume = U.clamp(v, 0, 1);
      if (this.master) this.master.gain.value = this.volume;
    },

    update: function (dt) {
      for (const id in this.nodes) {
        const n = this.nodes[id];
        if (!n || !n.analyser) continue;
        n.analyser.getByteTimeDomainData(n.buf);
        let sum = 0;
        for (let i = 0; i < n.buf.length; i++) {
          const v = (n.buf[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / n.buf.length);
        const prev = this.levels[id] || 0;
        this.levels[id] = prev + (rms - prev) * Math.min(1, dt * 12);
      }
    },

    speaking: function (id) {
      return (this.levels[id] || 0) > 0.04;
    },

    localSpeaking: function () {
      return !!U.Mic.enabled && U.Mic.level > 0.04;
    }
  };

})(window.UTT = window.UTT || {});
