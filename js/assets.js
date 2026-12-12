/* Up to Top - asset manifest, loader and shared drawing helpers. */
(function (U) {
  'use strict';

  U.VFX_NAMES = ['JumpBurst', 'LandingDust', 'SpeedTrail', 'RocketFlame', 'ShieldActivation', 'CollisionSparks', 'CollectibleSparkles', 'Explosion', 'ScreenImpact', 'VictoryConfetti', 'StunBurst'];

  function buildKeys() {
    const keys = [];

    // Load the main-menu scenery first so it can also appear during loading.
    U.ENV_LAYERS.forEach(function (layer) { keys.push('Environments/CloudyHills/' + layer); });

    // UI
    keys.push('UI/Logo', 'UI/Font/Atlas');
    U.PART_NAMES.forEach(function (n) { keys.push('UI/Parts/' + n); });
    U.ICON_NAMES.forEach(function (n) { keys.push('UI/Icons/' + n); });
    U.BUTTON_VARIANTS.forEach(function (v) {
      keys.push('UI/Buttons/' + v + 'Normal', 'UI/Buttons/' + v + 'Pressed');
    });
    ['3', '2', '1', 'GO'].forEach(function (n) { keys.push('UI/Countdown/' + n); });
    U.LABEL_NAMES.forEach(function (n) { keys.push('UI/Labels/' + n); });

    // Characters
    U.CHARS.forEach(function (name) {
      keys.push('Characters/' + name);
      Object.keys(U.CLIPS).forEach(function (clip) {
        keys.push('Animations/' + name + '/' + clip);
      });
    });

    // Tilesets
    U.MATERIALS.forEach(function (m) {
      keys.push('Tilesets/Platforms/' + m);
      keys.push('Tilesets/Modular/' + m + '/Left');
      keys.push('Tilesets/Modular/' + m + '/Repeat');
      keys.push('Tilesets/Modular/' + m + '/Right');
    });
    ['Spring', 'RotatingSaw', 'Spikes', 'Fireball', 'Pendulum', 'Finish'].forEach(function (n) {
      keys.push('Tilesets/Objects/' + n);
    });
    U.PLATFORM_LOOPS.concat(['Spring', 'RotatingSaw', 'Fireball', 'Pendulum', 'Finish']).forEach(function (n) {
      keys.push('Tilesets/Loops/' + n);
    });

    // Collectibles
    ['Coin', 'Star'].forEach(function (n) {
      keys.push('Collectibles/' + n, 'Collectibles/Loops/' + n);
    });

    // Power-ups
    U.POWERUP_LIST.forEach(function (n) {
      const icon = (U.POWERUPS[n] && U.POWERUPS[n].icon) || n;
      keys.push('PowerUps/' + icon, 'PowerUps/Loops/' + icon);
    });

    // VFX
    U.VFX_NAMES.forEach(function (n) { keys.push('VFX/' + n); });

    // Environments
    U.BIOMES.forEach(function (b) {
      U.ENV_LAYERS.forEach(function (layer) { keys.push('Environments/' + b.name + '/' + layer); });
      const names = {};
      (U.SKY_DECOR[b.name] || []).forEach(function (d) { names[d.n] = true; });
      (U.GROUND_DECOR[b.name] || []).forEach(function (n) { names[n] = true; });
      Object.keys(names).forEach(function (n) { keys.push('Environments/' + b.name + '/Loops/' + n); });
    });

    // Additional solo game-mode art.
    ['lava_escape/lava_surface', 'lava_escape/lava_bubbles', 'lava_escape/heat_warning',
      'lava_escape/distant_volcanoes', 'lava_escape/smoky_clouds', 'lava_escape/glowing_rocks',
      'coin_hunt/special_coin', 'coin_hunt/bonus_chest', 'coin_hunt/collection_burst',
      'coin_hunt/timer', 'coin_hunt/timer_warning', 'survival_islands/stable_island',
      'survival_islands/cracking_island', 'survival_islands/disappearing_island',
      'survival_islands/falling_debris'].forEach(function (key) { keys.push(key); });

    // Deduplicate
    const seen = {};
    return keys.filter(function (k) { if (seen[k]) return false; seen[k] = true; return true; });
  }

  U.Assets = {
    images: {},
    keys: [],
    total: 0,
    loaded: 0,
    failed: [],
    ready: false,

    load: function (onProgress, onDone) {
      this.keys = buildKeys();
      this.total = this.keys.length;
      this.loaded = 0;
      this.failed = [];
      U.ENVSCALE = {};
      const self = this;
      let finished = false;

      if (this.total === 0) { this.ready = true; if (onDone) onDone(); return; }

      function tick() {
        self.loaded++;
        if (onProgress) onProgress(self.loaded / self.total);
        if (self.loaded >= self.total && !finished) {
          finished = true;
          self.ready = true;
          self.buildEnvScaled();
          if (self.failed.length) {
            console.warn('[Up to Top] Missing assets (' + self.failed.length + '):', self.failed);
          }
          if (onDone) onDone();
        }
      }

      this.keys.forEach(function (key) {
        const img = new Image();
        img.onload = function () {
          self.images[key] = img;
          // Cache these layers early rather than waiting for every asset.
          if (key.indexOf('Environments/CloudyHills/') === 0 && key.indexOf('/Loops/') === -1) {
            const layer = key.substring('Environments/CloudyHills/'.length);
            if (U.ENV_LAYERS.indexOf(layer) !== -1) self.cacheEnvLayer('CloudyHills', layer, img);
          }
          tick();
        };
        img.onerror = function () {
          self.failed.push(key);
          tick();
        };
        img.src = U.CFG.ASSET_ROOT + key + '.png';
      });
    },

    cacheEnvLayer: function (world, layer, img) {
      const cv = document.createElement('canvas');
      cv.width = U.CFG.W;
      cv.height = U.CFG.H;
      const c = cv.getContext('2d');
      c.imageSmoothingEnabled = false;
      c.drawImage(img, 0, 0, U.CFG.W, U.CFG.H);
      if (!U.ENVSCALE[world]) U.ENVSCALE[world] = {};
      U.ENVSCALE[world][layer] = cv;
    },

    buildEnvScaled: function () {
      const self = this;
      U.BIOMES.forEach(function (b) {
        U.ENV_LAYERS.forEach(function (layer) {
          const img = self.images['Environments/' + b.name + '/' + layer];
          if (img && !(U.ENVSCALE[b.name] && U.ENVSCALE[b.name][layer])) {
            self.cacheEnvLayer(b.name, layer, img);
          }
        });
      });
    }
  };

  U.ENVSCALE = {};

  // Draw a single frame from any animated strip.
  U.drawStrip = function (ctx, key, frame, dx, dy, dw, dh, alpha) {
    const img = U.Assets.images[key];
    if (!img) return;
    const info = U.stripInfo(key);
    if (!info) return;
    const f = ((frame % info.count) + info.count) % info.count;
    ctx.save();
    if (alpha != null) ctx.globalAlpha *= alpha;
    ctx.drawImage(img, f * info.fw, 0, info.fw, info.fh, Math.round(dx), Math.round(dy), dw, dh);
    ctx.restore();
  };

  // Draw a looping strip using a running clock.
  U.drawLoop = function (ctx, key, time, dx, dy, dw, dh, alpha) {
    const info = U.stripInfo(key);
    if (!info) return;
    const f = Math.floor(time * info.fps) % info.count;
    U.drawStrip(ctx, key, f, dx, dy, dw, dh, alpha);
  };

  U.Env = {
    draw: function (ctx, world, d, alpha) {
      const planes = U.ENVSCALE[world];
      if (!planes) return;
      ctx.save();
      if (alpha != null) ctx.globalAlpha = alpha;
      for (let i = 0; i < U.ENV_LAYERS.length; i++) {
        const cv = planes[U.ENV_LAYERS[i]];
        if (!cv) continue;
        const ratio = U.ENV_RATIOS[i];
        let y = (d * ratio) % U.CFG.H;
        if (y < 0) y += U.CFG.H;
        ctx.drawImage(cv, 0, Math.round(y) - U.CFG.H);
        ctx.drawImage(cv, 0, Math.round(y));
      }
      ctx.restore();
    },

    drawSkyDecor: function (ctx, world, d, t) {
      const items = U.SKY_DECOR[world];
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const key = 'Environments/' + world + '/Loops/' + it.n;
        const info = U.stripInfo(key);
        if (!info || !U.Assets.images[key]) continue;
        const f = Math.floor(t * info.fps + it.x * 0.05) % info.count;
        let y = (it.y + d * 0.30) % U.CFG.H;
        if (y < 0) y += U.CFG.H;
        const dx = Math.round(it.x - 40);
        U.drawStrip(ctx, key, f, dx, Math.round(y - 40) - U.CFG.H, 80, 80, 0.92);
        U.drawStrip(ctx, key, f, dx, Math.round(y - 40), 80, 80, 0.92);
      }
    },

    drawDecor: function (ctx, world, d, t) {
      this.drawSkyDecor(ctx, world, d, t);
    }
  };

})(window.UTT = window.UTT || {});
