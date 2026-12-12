/* Up to Top - seeded level generation, platforms, hazards and pickups. */
(function (U) {
  'use strict';

  const CFG = U.CFG;

  U.Platforms = {
    list: [],
    objects: [],
    pickups: [],
    finishTop: 0,
    seed: 0,
    time: 0,
    _tileCache: {},

    reset: function () {
      this.list = [];
      this.objects = [];
      this.pickups = [];
      this.finishTop = 0;
      this.time = 0;
    },

    _typeMat: function (type) {
      return type === 'moving' ? 'Moving' : type === 'crumbling' ? 'Crumbling' : type === 'breakable' ? 'Breakable' : 'Disappearing';
    },

    _biomeFor: function (prog) {
      let b = U.BIOMES[0];
      for (let i = 0; i < U.BIOMES.length; i++) if (prog >= U.BIOMES[i].at) b = U.BIOMES[i];
      return b;
    },

    generate: function (seed) {
      const rng = U.mulberry32(seed >>> 0);
      const R = function (a, b) { return a + rng() * (b - a); };
      const RI = function (a, b) { return Math.floor(a + rng() * (b - a + 1)); };
      const pick = function (arr) { return arr[Math.floor(rng() * arr.length)]; };

      const list = [];
      const objects = [];
      const pickups = [];
      const FIN = CFG.finishY;

      // Ground
      list.push({
        x: 7, y: 0, w: 256, tiles: 8, mat: 'Grass', type: 'normal', spring: false,
        idx: 0, phase: 0, dx: 0, biome: 'CloudyHills',
        decor: [
          { n: 'Tree', ox: 25, scale: 0.92, phase: 0.4 },
          { n: 'Flower', ox: 228, scale: 0.9, phase: 2.1 }
        ]
      });

      let y = 0;
      let prevCx = 135;
      let idx = 0;
      let guard = 0;

      while (y > FIN + 58 && guard++ < 200) {
        const prog = U.clamp((-y) / (-FIN), 0, 1);
        const gap = R(46 + prog * 14, 60 + prog * 12);
        y = y - gap;
        if (y < FIN + 58) y = FIN + 58;

        const tiles = RI(2, 4);
        const w = tiles * 32;
        const margin = 8;
        const reach = 98 - prog * 12;
        let cx = U.clamp(prevCx + R(-reach, reach), w / 2 + margin, CFG.W - w / 2 - margin);
        let x = Math.round(cx - w / 2);
        x = U.clamp(x, margin, CFG.W - margin - w);
        cx = x + w / 2;

        const biome = this._biomeFor(prog);
        const useAlt = rng() < 0.3;
        const mat = useAlt ? pick(biome.alts) : biome.base;

        let type = 'normal';
        if (prog > 0.10 && y < -120) {
          if (rng() < 0.08 + prog * 0.15) type = pick(['moving', 'crumbling', 'breakable', 'disappearing']);
        }
        let spring = false;
        if (type === 'normal' && rng() < 0.09) spring = true;

        const p = {
          x: x, y: Math.round(y), w: w, tiles: tiles,
          mat: type === 'normal' ? mat : this._typeMat(type),
          type: type, spring: spring, idx: idx, phase: rng() * 6.283,
          dx: 0, disabled: false, breaking: false, breakT: 0, alpha: 1,
          biome: biome.name, decor: []
        };

        if (type === 'moving') {
          p.dir = rng() < 0.5 ? -1 : 1;
          p.moveSpeed = 20 + prog * 24;
          p.minX = margin;
          p.maxX = CFG.W - margin - w;
          p.x = U.clamp(p.x, p.minX, p.maxX);
          p.baseX = p.x;
        }

        if (type !== 'disappearing') {
          const props = U.GROUND_DECOR[biome.name] || [];
          if (props.length) {
            let count = 0;
            if (w >= 96 && rng() < 0.72) count = 2;
            else if (w >= 64 && rng() < 0.52) count = 1;
            else if (rng() < 0.34) count = 1;
            const spots = spring ? [0.16, 0.84] : [0.22, 0.78];
            for (let d = 0; d < count; d++) {
              const n = pick(props);
              const frac = count === 2 ? spots[d] : (spring ? (rng() < 0.5 ? 0.16 : 0.84) : (rng() < 0.5 ? 0.22 : 0.78));
              const ox = w * frac + (rng() - 0.5) * 10;
              const scale = 0.78 + rng() * 0.24;
              const phase = rng() * 6.283;
              const size = (U.DECOR_SIZE[n] || 44) * scale;
              const width = ((U.DECOR_WIDTH[n] || 80) / 80) * size;
              const minOx = width / 2 + 2;
              const maxOx = w - width / 2 - 2;
              if (minOx > maxOx) continue;
              p.decor.push({
                n: n,
                ox: Math.round(U.clamp(ox, minOx, maxOx)),
                scale: scale,
                phase: phase
              });
            }
          }
        }

        list.push(p);

        // Collectibles
        if (type !== 'disappearing') {
          if (rng() < 0.62) {
            pickups.push({ kind: 'coin', x: cx, y: p.y - 36, taken: false, radius: 15, phase: rng() * 3 });
            if (rng() < 0.22) {
              pickups.push({ kind: 'coin', x: cx - 18, y: p.y - 54, taken: false, radius: 15, phase: rng() * 3 });
              pickups.push({ kind: 'coin', x: cx + 18, y: p.y - 54, taken: false, radius: 15, phase: rng() * 3 });
            }
          }
          if (rng() < 0.06) pickups.push({ kind: 'star', x: cx, y: p.y - 52, taken: false, radius: 17, phase: rng() * 3 });
        }

        if (idx > 1 && idx % 6 === 3) {
          pickups.push({ kind: 'power', power: pick(U.POWERUP_LIST), x: cx, y: p.y - 58, taken: false, radius: 17, phase: rng() * 3 });
        }

        // Hazards
        if (type !== 'disappearing' && prog > 0.06 && rng() < 0.11 + prog * 0.07) {
          const h = pick(['saw', 'fireball', 'pendulum', 'spikes']);
          if (h === 'spikes') {
            objects.push({ type: 'spikes', plat: p, x: cx, y: p.y, t: 0, phase: rng() * 6.283 });
          } else if (h === 'saw') {
            objects.push({ type: 'saw', plat: p, x: cx, y: p.y - 30, t: rng() * 6.283, phase: rng() * 6.283, range: Math.max(18, w / 2 - 6), speed: 1.1 + rng() * 0.7, radius: 19 });
          } else if (h === 'fireball') {
            objects.push({ type: 'fireball', plat: p, x: cx, y: p.y - 46, t: rng() * 6.283, phase: rng() * 6.283, bob: 14, radius: 17 });
          } else {
            objects.push({ type: 'pendulum', plat: p, x: cx, y: p.y - 54, t: rng() * 6.283, phase: rng() * 6.283, swing: Math.max(22, w / 2 + 8), radius: 16 });
          }
        }

        prevCx = cx;
        idx++;
        if (y <= FIN + 58) break;
      }

      // Finish platform + flag
      const finishW = 176;
      const finishPlat = {
        x: (CFG.W - finishW) / 2, y: FIN, w: finishW, tiles: 6,
        mat: 'Cosmic', type: 'normal', spring: false, idx: 999, phase: 0, dx: 0,
        disabled: false, alpha: 1, biome: 'CosmicHeights',
        decor: [
          { n: 'Crystal', ox: 18, scale: 0.9, phase: 1.2 },
          { n: 'Crystal', ox: finishW - 18, scale: 0.9, phase: 4.4 }
        ]
      };
      list.push(finishPlat);
      objects.push({ type: 'Finish', plat: finishPlat, x: CFG.W / 2, y: FIN, t: 0, phase: 0 });

      this.list = list;
      this.objects = objects;
      this.pickups = pickups;
      this.finishTop = FIN;
      this.seed = seed;
      this.time = 0;
    },

    isSolid: function (p) {
      if (p.disabled) return false;
      if (p.type === 'disappearing' && p.alpha < 0.3) return false;
      return true;
    },

    update: function (dt) {
      this.time += dt;
      const t = this.time;

      for (let i = 0; i < this.list.length; i++) {
        const p = this.list[i];
        if (p.type === 'moving') {
          const oldX = p.x;
          p.x += p.dir * p.moveSpeed * dt;
          if (p.x <= p.minX) { p.x = p.minX; p.dir = 1; }
          if (p.x >= p.maxX) { p.x = p.maxX; p.dir = -1; }
          p.dx = p.x - oldX;
        }
        if ((p.type === 'crumbling' || p.type === 'breakable') && p.breaking) {
          p.breakT -= dt;
          if (p.breakT <= 0) {
            p.disabled = true;
            p.breaking = false;
            U.VFX.spawn('LandingDust', p.x + p.w / 2, p.y, { scale: 0.9 });
          }
        }
        if (p.type === 'disappearing') {
          p.alpha = 0.5 + 0.5 * Math.cos(p.phase + t * 2.2);
        }
      }

      for (let j = 0; j < this.objects.length; j++) {
        const o = this.objects[j];
        o.t += dt;
        const cx = o.plat.x + o.plat.w / 2;
        if (o.type === 'saw') {
          o.x = cx + Math.sin(o.t * o.speed + o.phase) * o.range;
          o.y = o.plat.y - 30;
        } else if (o.type === 'fireball') {
          o.x = cx;
          o.y = o.plat.y - 46 + Math.sin(o.t * 2 + o.phase) * o.bob;
        } else if (o.type === 'pendulum') {
          o.x = cx + Math.sin(o.t * 1.8 + o.phase) * o.swing;
          o.y = o.plat.y - 54;
        }
      }
    },

    // Return a hazard object intersecting a racer, or null.
    hazardHit: function (racer) {
      const rx = racer.x;
      const ry = racer.y - 22;
      for (let j = 0; j < this.objects.length; j++) {
        const o = this.objects[j];
        if (o.type === 'Finish') continue;
        if (o.type === 'spikes') {
          const cx = o.plat.x + o.plat.w / 2;
          if (Math.abs(rx - cx) < 22 && Math.abs(ry - (o.plat.y - 12)) < 20) return o;
        } else {
          const dx = rx - o.x, dy = ry - o.y;
          const rad = (o.radius || 16) + 10;
          if (dx * dx + dy * dy < rad * rad) return o;
        }
      }
      return null;
    },

    draw: function (ctx, camTop, time) {
      for (let i = 0; i < this.list.length; i++) {
        const p = this.list[i];
        if (p.disabled) continue;
        const sy = Math.round(p.y - 7 - camTop);
        if (sy > CFG.H + 12 || sy < -58) continue;
        const shakeX = p.breaking ? Math.round((Math.random() * 2 - 1) * 1.5) : 0;
        const x = Math.round(p.x) + shakeX;
        this._drawPlatform(ctx, p, sy, time, x);
        this._drawDecor(ctx, p, sy, time, x);

        if (p.spring) {
          const cx = x + p.w / 2;
          const springY = sy + 8 - U.OBJECT_BOTTOM.Spring;
          U.drawLoop(ctx, 'Tilesets/Loops/Spring', time, cx - 32, springY, 64, 64, 1);
        }
      }

      for (let j = 0; j < this.objects.length; j++) {
        this._drawObject(ctx, this.objects[j], camTop, time);
      }

      for (let k = 0; k < this.pickups.length; k++) {
        this._drawPickup(ctx, this.pickups[k], camTop, time);
      }
    },

    _drawPlatform: function (ctx, p, sy, time, x) {
      if (p.island) {
        const age = p.collapseAt == null ? -1 : U.Game.raceTime - p.collapseAt;
        const key = age < 0 ? 'stable_island' : age < 0.8 ? 'cracking_island' : 'disappearing_island';
        const frame = age < 0 ? 0 : age < 0.8 ? Math.min(7, Math.floor(age * 10)) : Math.min(7, Math.floor((age - 0.8) * 10));
        U.drawStrip(ctx, 'survival_islands/' + key, frame, x - 6, sy + 5, 96, 48, 1);
        return;
      }
      const mat = p.mat;
      let alpha = p.type === 'disappearing' ? Math.max(0.15, p.alpha) : 1;
      if (p.breaking) alpha *= U.clamp(p.breakT / 0.5, 0, 1);

      // Animated strips are only valid at their native three-tile width.
      // Breaking animations start on impact; disappearing platforms use the
      // same opacity as their collision state rather than a second animation.
      const key = 'Tilesets/Loops/' + mat;
      const info = U.stripInfo(key);
      if (p.w === 96 && info && U.Assets.images[key] &&
          (mat === 'Moving' || ((mat === 'Crumbling' || mat === 'Breakable') && p.breaking))) {
        let frame = Math.floor(time * info.fps) % info.count;
        if (p.breaking) {
          const duration = mat === 'Breakable' ? 0.55 : 0.7;
          frame = Math.min(info.count - 1, Math.max(0, Math.floor((duration - p.breakT) / duration * info.count)));
        }
        U.drawStrip(ctx, key, frame, x, sy, p.w, 48, alpha);
        return;
      }

      // Compose at logical resolution and draw once. Scaling separate tiles
      // onto the screen can expose seams at fractional canvas scale factors.
      const cacheKey = mat + ':' + p.w;
      let surface = this._tileCache[cacheKey];
      if (!surface) {
        const L = U.Assets.images['Tilesets/Modular/' + mat + '/Left'];
        const R = U.Assets.images['Tilesets/Modular/' + mat + '/Right'];
        const repeat = U.Assets.images['Tilesets/Modular/' + mat + '/Repeat'];
        if (L && R && (p.w <= 64 || repeat)) {
          surface = document.createElement('canvas');
          surface.width = p.w;
          surface.height = 48;
          const tile = surface.getContext('2d');
          tile.imageSmoothingEnabled = false;
          tile.drawImage(L, 0, 0, 32, 48);
          const end = p.w - 32;
          for (let tx = 32; tx < end; tx += 32) {
            const width = Math.min(32, end - tx);
            tile.drawImage(repeat, 0, 0, width, 48, tx, 0, width, 48);
          }
          tile.drawImage(R, end, 0, 32, 48);
          this._tileCache[cacheKey] = surface;
        }
      }
      ctx.save();
      ctx.globalAlpha *= alpha;
      if (surface) {
        ctx.drawImage(surface, x, sy);
      } else {
        // If an asset fails to load, keep the collidable platform visible.
        const fallback = U.Assets.images['Tilesets/Platforms/' + mat];
        if (fallback) ctx.drawImage(fallback, x, sy, p.w, 48);
        else { ctx.fillStyle = '#7759a4'; ctx.fillRect(x, sy + 7, p.w, 18); }
      }
      ctx.restore();
    },

    _drawDecor: function (ctx, p, sy, time, x) {
      if (!p.decor || !p.decor.length) return;
      let alpha = p.type === 'disappearing' ? Math.max(0.15, p.alpha) : 1;
      if (p.breaking) alpha *= U.clamp(p.breakT / 0.5, 0, 1);
      const baseY = sy + 8;
      for (let i = 0; i < p.decor.length; i++) {
        const d = p.decor[i];
        const size = (U.DECOR_SIZE[d.n] || 44) * d.scale;
        const key = 'Environments/' + p.biome + '/Loops/' + d.n;
        if (!U.Assets.images[key]) continue;
        const dx = x + d.ox - size / 2;
        const anchor = U.DECOR_BOTTOM[d.n];
        const dy = anchor == null ? baseY - size + 3 : baseY - (anchor / 80) * size;
        U.drawLoop(ctx, key, time + d.phase, dx, dy, size, size, alpha);
      }
    },

    _drawObject: function (ctx, o, camTop, time) {
      const spikeY = o.type === 'spikes' ? Math.round(o.plat.y - camTop + 1 - U.OBJECT_BOTTOM.Spikes) : 0;
      const sy = o.type === 'spikes' ? spikeY : Math.round(o.y - 32 - camTop);
      if (sy > CFG.H + 40 || sy < -90) return;
      if (o.type === 'saw') {
        U.drawLoop(ctx, 'Tilesets/Loops/RotatingSaw', time, o.x - 32, sy, 64, 64, 1);
      } else if (o.type === 'fireball') {
        U.drawLoop(ctx, 'Tilesets/Loops/Fireball', time, o.x - 32, sy, 64, 64, 1);
      } else if (o.type === 'pendulum') {
        U.drawLoop(ctx, 'Tilesets/Loops/Pendulum', time, o.x - 32, sy, 64, 64, 1);
      } else if (o.type === 'spikes') {
        const img = U.Assets.images['Tilesets/Objects/Spikes'];
        if (img) ctx.drawImage(img, Math.round(o.x - 32), spikeY, 64, 64);
      } else if (o.type === 'Finish') {
        U.drawLoop(ctx, 'Tilesets/Loops/Finish', time, o.x - 32, Math.round(o.y - 60 - camTop), 64, 64, 1);
      }
    },

    _drawPickup: function (ctx, pk, camTop, time) {
      if (pk.taken) return;
      const sy = Math.round(pk.y - camTop);
      if (sy < -40 || sy > CFG.H + 40) return;
      const bob = Math.sin(time * 2.4 + pk.phase) * 3;
      let key, size;
      if (pk.kind === 'special') { key = 'coin_hunt/special_coin'; size = 32; }
      else if (pk.kind === 'chest') { U.drawStrip(ctx, 'coin_hunt/bonus_chest', 0, pk.x - 24, sy - 24, 48, 48, 1); return; }
      else if (pk.kind === 'coin') { key = 'Collectibles/Loops/Coin'; size = 28; }
      else if (pk.kind === 'star') { key = 'Collectibles/Loops/Star'; size = 30; }
      else {
        const def = U.POWERUPS[pk.power];
        key = 'PowerUps/Loops/' + ((def && def.icon) || pk.power);
        size = 36;
      }
      U.drawLoop(ctx, key, time + pk.phase, pk.x - size / 2, sy - size / 2 + bob, size, size, 1);
    }
  };

})(window.UTT = window.UTT || {});
