/* Up to Top - visual effects driven by the provided VFX strips. */
(function (U) {
  'use strict';

  U.VFX = {
    list: [],

    spawn: function (name, x, y, opts) {
      opts = opts || {};
      const key = 'VFX/' + name;
      const info = U.stripInfo(key);
      if (!info && !U.VFX_NAMES) return;
      this.list.push({
        name: name,
        key: key,
        x: x,
        y: y,
        t: 0,
        scale: opts.scale == null ? 1 : opts.scale,
        alpha: opts.alpha == null ? 1 : opts.alpha,
        follow: opts.follow || null,
        ox: opts.ox || 0,
        oy: opts.oy || 0,
        dur: opts.dur == null ? 0 : opts.dur
      });
      if (this.list.length > 90) this.list.shift();
    },

    clear: function () { this.list.length = 0; },

    update: function (dt) {
      for (let i = this.list.length - 1; i >= 0; i--) {
        const v = this.list[i];
        v.t += dt;
        const info = U.stripInfo(v.key);
        const life = v.dur > 0 ? v.dur : (info ? info.count / info.fps : 0.6);
        if (v.t >= life) this.list.splice(i, 1);
      }
    },

    draw: function (ctx, camTop) {
      for (let i = 0; i < this.list.length; i++) {
        const v = this.list[i];
        const img = U.Assets.images[v.key];
        if (!img) continue;
        const info = U.stripInfo(v.key);
        if (!info) continue;
        let px = v.x, py = v.y;
        if (v.follow) { px = v.follow.x + v.ox; py = v.follow.y + v.oy; }
        let frame = Math.floor(v.t * info.fps);
        if (info.loop) frame = frame % info.count;
        else frame = Math.min(info.count - 1, frame);
        const size = 96 * v.scale;
        const dx = Math.round(px - size / 2);
        const dy = Math.round(py - size / 2 - camTop);
        ctx.save();
        ctx.globalAlpha *= v.alpha;
        ctx.drawImage(img, frame * info.fw, 0, info.fw, info.fh, dx, dy, Math.round(size), Math.round(size));
        ctx.restore();
      }
    }
  };

})(window.UTT = window.UTT || {});
