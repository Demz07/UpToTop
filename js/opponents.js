/* Up to Top - AI opponents. They share the player's physics and platform course. */
(function (U) {
  'use strict';

  function Opponent(charName, x, opts) {
    opts = opts || {};
    this.racer = new U.Racer(charName, x);
    this.racer.isPlayer = false;
    this.skill = opts.skill == null ? 0.6 : opts.skill;
    this.rng = U.mulberry32(opts.seed == null ? 12345 : opts.seed);
    this.target = null;
    this.think = 0;
  }

  Opponent.prototype.reset = function (x) {
    this.racer.resetForRace(x);
    this.target = null;
    this.think = 0;
  };

  Opponent.prototype.placeAt = function (platform) {
    const r = this.racer;
    r.x = platform.x + platform.w / 2;
    r.y = platform.y;
    r.vx = 0;
    r.vy = 0;
    r.stun = 0.3;
    r.invuln = 1.2;
    r.onGround = true;
    r.groundPlat = platform;
    r.bounceTimer = 0;
    this.target = null;
    this.think = 0;
    r.setAnim('Collision');
  };

  Opponent.prototype.chooseTarget = function () {
    const r = this.racer;
    const list = U.Game.platforms;
    let best = null;
    let bestScore = 1e9;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!U.Platforms.isSolid(p)) continue;
      if (p.breaking) continue;
      const dy = r.y - p.y; // >0 => platform is above
      if (dy < 8 || dy > 108) continue;
      const cx = p.x + p.w / 2;
      const dx = Math.abs(cx - r.x);
      if (dx > 118) continue;
      let score = dy * 0.85 + dx * 0.7;
      if (p.type === 'disappearing') score += 40;
      if (p.type === 'crumbling' || p.type === 'breakable') score += 34;
      if (p.spring) score -= 8;
      if (score < bestScore) { bestScore = score; best = p; }
    }
    this.target = best;
  };

  Opponent.prototype.update = function (dt) {
    const r = this.racer;
    if (r.finished) { r.update(dt, {}); return; }

    let skill = this.skill;
    if (U.Game && U.Game.player) {
      const diff = r.maxClimb - U.Game.player.maxClimb;
      if (diff > 480) skill *= 0.86;
      else if (diff < -480) skill *= 1.08;
    }

    this.think -= dt;
    if (this.think <= 0 || !this.target || !U.Platforms.isSolid(this.target) || (this.target.y >= r.y - 4)) {
      this.chooseTarget();
      this.think = 0.28 + this.rng() * 0.22;
    }

    const inp = { left: false, right: false, jumpPressed: false };
    const t = this.target;
    if (t) {
      const cx = t.x + t.w / 2;
      const dx = cx - r.x;
      const dead = 4 + (1 - skill) * 8;
      if (dx < -dead) inp.left = true;
      else if (dx > dead) inp.right = true;

      if (!r.onGround && r.canDouble && r.vy > 40 && (r.y - t.y) > 30 && this.rng() < skill * 0.35) {
        inp.jumpPressed = true;
      }
      if (!r.onGround && r.canDouble && r.vy > -40 && this.rng() < skill * 0.006) {
        inp.jumpPressed = true;
      }
    } else {
      if (r.x < 130) inp.right = true;
      else if (r.x > 140) inp.left = true;
    }

    if (this.rng() < 0.015) {
      if (inp.left) { inp.left = false; inp.right = true; }
      else if (inp.right) { inp.right = false; inp.left = true; }
    }

    r.update(dt, inp);
  };

  U.Opponent = Opponent;

})(window.UTT = window.UTT || {});
