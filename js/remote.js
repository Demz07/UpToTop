(function (U) {
  'use strict';

  function nowMs() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  function RemoteRacer(charName, x, id) {
    U.Racer.call(this, charName, x);
    this.isRemote = true;
    this.id = id;
    this.buf = [];
    this.finished = false;
    this.finishTime = 0;
    this.maxClimb = 0;
  }

  RemoteRacer.prototype = Object.create(U.Racer.prototype);
  RemoteRacer.prototype.constructor = RemoteRacer;

  RemoteRacer.prototype.applySnapshot = function (s) {
    if (!s) return;
    const t = nowMs();
    this.buf.push({ t: t, x: Number(s.x) || 0, y: Number(s.y) || 0, anim: s.anim || 'Idle', facing: s.facing || 1, maxClimb: Number(s.maxClimb) || 0, finished: !!s.finished, finishTime: Number(s.finishTime) || 0 });
    if (this.buf.length > 20) this.buf.shift();
    if (this.buf.length === 1) {
      this.x = this.buf[0].x;
      this.y = this.buf[0].y;
      this.facing = this.buf[0].facing;
      this.maxClimb = this.buf[0].maxClimb;
    }
  };

  RemoteRacer.prototype.update = function (dt) {
    if (this.stun > 0) this.stun -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    this.animT += dt;

    const now = nowMs();
    while (this.buf.length > 2 && this.buf[0].t < now - 1000) this.buf.shift();
    if (!this.buf.length) return;

    const delay = 110;
    const renderT = now - delay;
    let a = this.buf[0];
    let b = this.buf[this.buf.length - 1];
    for (let i = 0; i < this.buf.length - 1; i++) {
      if (this.buf[i].t <= renderT && this.buf[i + 1].t >= renderT) {
        a = this.buf[i];
        b = this.buf[i + 1];
        break;
      }
    }
    const span = Math.max(1, b.t - a.t);
    const k = U.clamp((renderT - a.t) / span, 0, 1);
    this.x = U.lerp(a.x, b.x, k);
    this.y = U.lerp(a.y, b.y, k);
    this.facing = b.facing || 1;
    this.maxClimb = Math.max(this.maxClimb, b.maxClimb || 0);
    if (this.stun <= 0) {
      const anim = b.finished ? 'Victory' : (b.anim || 'Idle');
      if (this.anim !== anim) this.setAnim(anim);
    }
    if (b.finished) {
      this.finished = true;
      this.finishTime = b.finishTime || this.finishTime;
    }
  };

  U.RemoteRacer = RemoteRacer;

})(window.UTT = window.UTT || {});
