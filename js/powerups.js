/* Up to Top - power-up application and timers. */
(function (U) {
  'use strict';

  U.Power = {
    level: function (type) {
      const s = U.Game && U.Game.save && U.Game.save.upgrades;
      return s && s[type] ? s[type] : 0;
    },

    duration: function (type) {
      const def = U.POWERUPS[type];
      if (!def) return 0;
      return def.dur > 0 ? def.dur + this.level(type) * 1.5 : 0.7;
    },

    magnetRadius: function () {
      return 90 + this.level('CoinMagnet') * 18;
    },

    apply: function (racer, type) {
      const def = U.POWERUPS[type];
      if (!def) return;
      const level = this.level(type);
      racer.effects[type] = def.dur > 0 ? this.duration(type) : 0.7;
      racer.animLock = 0.35;
      racer.setAnim('PowerUp');

      if (type === 'LightningBoost') {
        racer.vy = -U.CFG.bounce * (1.9 + level * 0.12);
        racer.canDouble = true;
        racer.onGround = false;
        racer.groundPlat = null;
        U.VFX.spawn('SpeedTrail', racer.x, racer.y - 18, { follow: racer, oy: -10, dur: 0.75, scale: 1.05, alpha: 0.9 });
        if (U.Game && U.Game.camera) U.Game.camera.shake(3);
      } else if (type === 'RocketJump') {
        racer.vy = -U.CFG.bounce * (2.1 + level * 0.12);
        racer.canDouble = true;
        racer.onGround = false;
        racer.groundPlat = null;
        U.VFX.spawn('RocketFlame', racer.x, racer.y - 4, { follow: racer, oy: 12, dur: 1.3, scale: 0.9, alpha: 0.95 });
        if (U.Game && U.Game.camera) U.Game.camera.shake(4);
      } else if (type === 'BubbleShield') {
        U.VFX.spawn('ShieldActivation', racer.x, racer.y - 20, { scale: 1.1 });
      } else if (type === 'StunBurst') {
        this.stunOpponents(racer, (def.stun || 2) + level * 0.5);
        U.VFX.spawn('StunBurst', racer.x, racer.y - 24, { scale: 1.25 });
        if (U.Game && U.Game.camera) U.Game.camera.shake(6);
        U.Audio.sfx('stun');
        U.UI.showToast('OPPONENTS STUNNED');
      } else {
        U.VFX.spawn('CollectibleSparkles', racer.x, racer.y - 24, { scale: 1.0 });
      }
    },

    stunOpponents: function (racer, seconds) {
      if (U.Game && U.Game.stunOpponents) {
        U.Game.stunOpponents(racer, seconds);
        return;
      }
      const list = (U.Game && U.Game.racers) || [];
      for (let i = 0; i < list.length; i++) {
        const r = list[i];
        if (r === racer || r.finished || r.isRemote) continue;
        r.applyStun(seconds);
        U.VFX.spawn('StunBurst', r.x, r.y - 24, { scale: 1.1 });
      }
    },

    // Returns true while FeatherWings float is active.
    has: function (racer, type) {
      return (racer.effects[type] || 0) > 0;
    },

    activeList: function (racer) {
      const out = [];
      for (const k in racer.effects) {
        if (racer.effects[k] > 0) out.push({ type: k, t: racer.effects[k] });
      }
      out.sort(function (a, b) { return b.t - a.t; });
      return out;
    },

    update: function (racer, dt) {
      for (const k in racer.effects) {
        racer.effects[k] -= dt;
        if (racer.effects[k] <= 0) delete racer.effects[k];
      }
    }
  };

})(window.UTT = window.UTT || {});
