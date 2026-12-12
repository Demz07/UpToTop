/* Up to Top - racer entity, physics, animation state machine and rendering.
 * Used for both the player and AI opponents.
 */
(function (U) {
  'use strict';

  const CFG = U.CFG;

  function Racer(charName, x) {
    this.char = charName;
    this.x = x;
    this.y = 0;
    this.prevY = 0;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;
    this.groundPlat = null;
    this.canDouble = true;
    this.stun = 0;
    this.invuln = 0;
    this.bounceTimer = 0;
    this.pendingBounceV = 0;
    this.anim = 'Idle';
    this.animT = 0;
    this.animLock = 0;
    this.facing = 1;
    this.effects = {};
    this.lastSafe = { x: x, y: 0 };
    this.maxClimb = 0;
    this.finished = false;
    this.finishTime = 0;
    this.rank = 0;
    this.coins = 0;
    this.stars = 0;
    this.isPlayer = false;
    this.defeated = false;
  }

  Racer.prototype.setAnim = function (name) {
    if (this.anim !== name) {
      this.anim = name;
      this.animT = 0;
    }
  };

  Racer.prototype.frame = function () {
    const m = U.CLIPS[this.anim] || U.CLIPS.Idle;
    let f = Math.floor(this.animT * m.fps);
    if (m.loop) f = f % m.count; else f = Math.min(m.count - 1, f);
    return { f: f, m: m };
  };

  Racer.prototype.tickEffects = function (dt) {
    U.Power.update(this, dt);
    if (this.stun > 0) this.stun -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.animLock > 0) this.animLock -= dt;
    this.animT += dt;
  };

  Racer.prototype.land = function (p) {
    this.y = p.y;
    this.vy = 0;
    this.onGround = true;
    this.groundPlat = p;
    this.canDouble = true;
    this.lastSafe = { x: this.x, y: p.y };

    const springy = p.spring || (this.effects.SuperSpring || 0) > 0;
    let bv = CFG.bounce;
    if (springy) bv *= 1.65;
    this.pendingBounceV = bv;
    this.bounceTimer = springy ? 0.10 : 0.06;
    this.setAnim('Landing');
    U.VFX.spawn('LandingDust', this.x, p.y, { scale: 0.85 });
    U.Audio.sfx('land');

    if (p.type === 'crumbling' || p.type === 'breakable') {
      p.breaking = true;
      p.breakT = p.type === 'breakable' ? 0.55 : 0.7;
    }
  };

  Racer.prototype.update = function (dt, input) {
    input = input || {};
    if (this.finished) {
      this.animT += dt;
      if (this.anim !== 'Victory') this.setAnim('Victory');
      return;
    }
    this.tickEffects(dt);
    const stunned = this.stun > 0;

    // Rooted squash before the automatic launch.
    if (this.bounceTimer > 0) {
      this.bounceTimer -= dt;
      this.vy = 0;
      if (this.groundPlat) {
        this.y = this.groundPlat.y;
        if (this.groundPlat.dx) this.x += this.groundPlat.dx;
      }
      if (!stunned) {
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (dir) {
          this.vx += dir * CFG.moveAccel * 0.6 * dt;
          this.facing = dir;
        } else {
          const fr = CFG.friction * dt;
          if (Math.abs(this.vx) <= fr) this.vx = 0; else this.vx -= Math.sign(this.vx) * fr;
        }
        this.vx = U.clamp(this.vx, -CFG.maxRun, CFG.maxRun);
      }
      this.x = U.clamp(this.x + this.vx * dt, CFG.racerW / 2 + 2, CFG.W - CFG.racerW / 2 - 2);
      this.maxClimb = Math.max(this.maxClimb, -this.y);

      if (this.bounceTimer <= 0) {
        const bv = this.pendingBounceV;
        this.groundPlat = null;
        this.onGround = false;
        this.vy = -bv;
        this.setAnim('Takeoff');
        if (bv > CFG.bounce * 1.25) {
          U.VFX.spawn('JumpBurst', this.x, this.y - 18, { scale: 1.0 });
          if (U.Camera && U.Game && U.Game.camera) U.Game.camera.shake(1.4);
        }
        U.Audio.sfx('jump');
      }
      return;
    }

    this.prevY = this.y;

    const dir = stunned ? 0 : ((input.right ? 1 : 0) - (input.left ? 1 : 0));
    const accel = this.onGround ? CFG.moveAccel : CFG.moveAccel * 0.85;
    if (dir !== 0) {
      this.vx += dir * accel * dt;
      this.facing = dir;
    } else {
      const fr = (this.onGround ? CFG.friction : CFG.airDrag) * dt;
      if (Math.abs(this.vx) <= fr) this.vx = 0; else this.vx -= Math.sign(this.vx) * fr;
    }
    this.vx = U.clamp(this.vx, -CFG.maxRun, CFG.maxRun);

    let g = CFG.gravity;
    const floating = (this.effects.FeatherWings || 0) > 0;
    if (floating) g *= 0.5;
    this.vy += g * dt;
    const maxFall = CFG.maxFall * (floating ? 0.42 : 1);
    if (this.vy > maxFall) this.vy = maxFall;

    if (!stunned && input.jumpPressed && !this.onGround && this.canDouble && this.bounceTimer <= 0) {
      this.vy = -CFG.doubleJump;
      this.canDouble = false;
      this.animLock = 0.25;
      this.setAnim('DoubleJump');
      U.VFX.spawn('JumpBurst', this.x, this.y - 18, { scale: 0.9 });
      U.Audio.sfx('double');
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = U.clamp(this.x, CFG.racerW / 2 + 2, CFG.W - CFG.racerW / 2 - 2);

    // One-way landing.
    this.onGround = false;
    if (this.vy >= 0 && U.Game && U.Game.platforms) {
      const list = U.Game.platforms;
      const half = CFG.racerW * 0.5;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!U.Platforms.isSolid(p)) continue;
        if (this.x + half > p.x && this.x - half < p.x + p.w) {
          if (this.prevY <= p.y + 4 && this.y >= p.y) {
            this.land(p);
            break;
          }
        }
      }
    }

    if (!this.onGround && this.animLock <= 0) {
      if (this.anim !== 'DoubleJump' || this.animT > 0.32) {
        this.setAnim(this.vy < 0 ? 'Rising' : 'Falling');
      }
    }
    this.maxClimb = Math.max(this.maxClimb, -this.y);
  };

  Racer.prototype.applyStun = function (seconds) {
    if (this.finished || this.stun > seconds) return;
    this.stun = Math.max(this.stun || 0, seconds);
    this.invuln = Math.max(this.invuln || 0, 0.4);
    this.animLock = Math.max(this.animLock || 0, seconds);
    this.bounceTimer = 0;
    this.pendingBounceV = 0;
    this.vx *= 0.15;
    this.setAnim('Stunned');
    U.VFX.spawn('StunBurst', this.x, this.y - 24, { scale: 1.1 });
  };

  Racer.prototype.voiceBoost = function () {
    if (this.finished || this.stun > 0) return false;
    this.vy = -CFG.voiceJump;
    this.canDouble = true;
    this.animLock = 0.3;
    this.setAnim('PowerUp');
    this.effects.VoiceBoost = 0.9;
    U.VFX.spawn('SpeedTrail', this.x, this.y - 18, { follow: this, oy: -10, dur: 0.6, scale: 1.0, alpha: 0.9 });
    if (U.Game && U.Game.camera) U.Game.camera.shake(2.5);
    return true;
  };

  Racer.prototype.hit = function () {
    if (this.finished || this.invuln > 0) return;
    if ((this.effects.BubbleShield || 0) > 0) {
      delete this.effects.BubbleShield;
      this.invuln = 1.1;
      this.animLock = 0.3;
      this.setAnim('PowerUp');
      U.VFX.spawn('ShieldActivation', this.x, this.y - 22, { scale: 1.1 });
      U.Audio.sfx('shield');
      return;
    }
    this.stun = 0.7;
    this.invuln = 1.3;
    this.vy = -160;
    this.animLock = 0.5;
    this.setAnim('Collision');
    U.VFX.spawn('CollisionSparks', this.x, this.y - 22, { scale: 1.0 });
    U.Audio.sfx('hit');
    if (U.Game && U.Game.camera) U.Game.camera.shake(5);
  };

  Racer.prototype.resetForRace = function (x) {
    this.x = x;
    this.y = 0;
    this.prevY = 0;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;
    this.groundPlat = null;
    this.canDouble = true;
    this.stun = 0;
    this.invuln = 0;
    this.bounceTimer = 0;
    this.pendingBounceV = 0;
    this.effects = {};
    this.lastSafe = { x: x, y: 0 };
    this.maxClimb = 0;
    this.finished = false;
    this.finishTime = 0;
    this.rank = 0;
    this.coins = 0;
    this.stars = 0;
    this.defeated = false;
    this.anim = 'Idle';
    this.animT = 0;
    this.animLock = 0;
  };

  Racer.prototype.draw = function (ctx, camTop) {
    const m = this.frame();
    const key = 'Animations/' + this.char + '/' + this.anim;
    const img = U.Assets.images[key];
    const dx = Math.round(this.x);
    const dy = Math.round(this.y - camTop);
    const now = U.time || 0;

    if ((this.effects.BubbleShield || 0) > 0) {
      U.drawLoop(ctx, 'PowerUps/Loops/BubbleShield', now, dx - 32, dy - 52, 64, 64, 0.9);
    }

    if (img) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.scale(this.facing < 0 ? -1 : 1, 1);
      if (this.invuln > 0 && Math.floor(this.invuln * 20) % 2 === 0) ctx.globalAlpha *= 0.5;
      const info = U.stripInfo(key);
      const f = info ? (this.frame().f) : 0;
      ctx.drawImage(img, f * 64, 0, 64, 64, -32, -52, 64, 64);
      ctx.restore();
    } else {
      ctx.fillStyle = U.CHAR_TINT[this.char] || '#fff';
      ctx.fillRect(dx - 14, dy - 40, 28, 40);
    }

    if (this.stun > 0) {
      U.drawLoop(ctx, 'PowerUps/Loops/StunBurst', now + this.stun * 2, dx - 16, dy - 82, 32, 32, 0.95);
    }

    if ((this.effects.FeatherWings || 0) > 0) {
      U.drawLoop(ctx, 'PowerUps/Loops/FeatherWings', now, dx - 16, dy - 74, 32, 32, 0.85);
    }
  };

  U.drawRacerPreview = function (ctx, charName, cx, cy, size, time, animName) {
    const clip = animName || 'Idle';
    const key = 'Animations/' + charName + '/' + clip;
    const info = U.stripInfo(key);
    const img = U.Assets.images[key];
    if (!img) return;
    const f = info ? Math.floor(time * info.fps) % info.count : 0;
    const s = size / 64;
    ctx.drawImage(img, f * 64, 0, 64, 64, Math.round(cx - 32 * s), Math.round(cy - 46 * s), Math.round(64 * s), Math.round(64 * s));
  };

  U.Racer = Racer;

})(window.UTT = window.UTT || {});
