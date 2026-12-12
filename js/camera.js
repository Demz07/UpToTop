/* Up to Top - vertical follow camera with light screen shake. */
(function (U) {
  'use strict';

  function Camera() {
    this.y = U.CFG.startCam;
    this.shakeT = 0;
    this.shakeMag = 0;
    this.sx = 0;
    this.sy = 0;
    this.follow = 0;
  }

  Camera.prototype.reset = function () {
    this.y = U.CFG.startCam;
    this.shakeT = 0;
    this.shakeMag = 0;
    this.sx = 0;
    this.sy = 0;
  };

  Camera.prototype.update = function (dt, player) {
    const target = player.y - U.CFG.H * U.CFG.camAnchor;
    if (target < this.y) {
      this.y += (target - this.y) * Math.min(1, dt * U.CFG.camLerp);
    }

    if (this.shakeT > 0) {
      this.shakeT -= dt;
      if (this.shakeT <= 0) {
        this.shakeT = 0;
        this.shakeMag = 0;
        this.sx = 0;
        this.sy = 0;
      } else {
        const k = this.shakeT / 0.25;
        this.sx = (Math.random() * 2 - 1) * this.shakeMag * k;
        this.sy = (Math.random() * 2 - 1) * this.shakeMag * k;
      }
    }
  };

  Camera.prototype.shake = function (mag) {
    if (U.Game && U.Game.save && U.Game.save.settings.screenShake === false) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = 0.25;
  };

  U.Camera = Camera;

})(window.UTT = window.UTT || {});
