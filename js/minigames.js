/* Solo mini-game rules and visuals. Multiplayer keeps the original race rules. */
(function (U) {
  'use strict';
  const CFG = U.CFG;
  // Keep pressure high without making the opening jump unavoidable.
  const LAVA_SPEED = 48; // world pixels per second (previously 26)
  const VENTS = [{ x: 203, y: 62 }, { x: 51, y: 193 }, { x: 176, y: 342 }];
  // Complete clouds only: the original layer also contains clouds cut off at
  // its edges, which made an obvious seam when the whole layer was scrolled.
  const CLOUDS = [
    { sx: 39, sy: 100, sw: 130, sh: 55, x: 24, y: 25, speed: 5 },
    { sx: 125, sy: 245, sw: 130, sh: 65, x: 170, y: 105, speed: 7 },
    { sx: 18, sy: 330, sw: 125, sh: 60, x: 70, y: 195, speed: 4 },
    { sx: 39, sy: 100, sw: 130, sh: 55, x: 190, y: 280, speed: 6 },
    { sx: 125, sy: 245, sw: 130, sh: 65, x: 10, y: 365, speed: 5 }
  ];
  function wrap(n, size) { return ((n % size) + size) % size; }

  // Overlay individual animated eruptions on each vent in the static art.
  function drawEruptions(ctx, top, time) {
    VENTS.forEach(function (vent, i) {
      const phase = i * 0.67;
      const flicker = 0.75 + 0.25 * Math.sin(time * 8 + phase);
      ctx.globalAlpha = flicker;
      ctx.fillStyle = '#ffd36b';
      ctx.fillRect(vent.x - 4, top + vent.y - 3, 8, 3);
      for (let j = 0; j < 5; j++) {
        const age = wrap(time * 0.7 + phase + j / 5, 1);
        const x = vent.x + Math.sin(j * 2.4 + phase) * age * 17;
        const y = top + vent.y - 5 - age * 38;
        ctx.fillStyle = j % 2 ? '#ff7839' : '#ffe17a';
        ctx.globalAlpha = (1 - age) * 0.9;
        ctx.fillRect(Math.round(x), Math.round(y), age < 0.5 ? 3 : 2, age < 0.5 ? 4 : 2);
      }
      // Smoke billows away from every crater, not just the central one.
      for (let j = 0; j < 3; j++) {
        const age = wrap(time * 0.24 + phase + j / 3, 1);
        ctx.globalAlpha = (1 - age) * 0.3;
        ctx.fillStyle = '#9b7893';
        const size = 3 + Math.floor(age * 7);
        ctx.fillRect(Math.round(vent.x + Math.sin(time + j + phase) * age * 8 - size / 2),
          Math.round(top + vent.y - 7 - age * 55), size, size);
      }
    });
    ctx.globalAlpha = 1;
  }
  const MODES = {
    race: { title: 'RACE TO TOP', description: 'RACE THE OTHER RACERS' },
    lava: { title: 'LAVA ESCAPE', description: 'CLIMB BEFORE LAVA RISES' },
    coins: { title: 'COIN HUNT', description: 'COLLECT 15 COINS IN 60S' },
    survival: { title: 'SURVIVAL', description: 'SURVIVE 45 SECONDS' }
  };
  U.MiniModes = {
    modes: MODES,
    start: function (g) {
      g.mini = { kind: g.soloVariant, lavaY: 180, effects: [], ended: false, nextHeight: 500, danger: false };
      if (g.soloVariant === 'coins') {
        U.Platforms.objects = [];
        U.Platforms.pickups = [];
        U.Platforms.list.forEach(function (p, i) {
          if (i === 0 || p.idx === 999) return;
          U.Platforms.pickups.push({ kind: i % 8 === 0 ? 'chest' : 'special', x: p.x + p.w / 2,
            y: p.y - 38, taken: false, radius: 16, phase: i * 0.35 });
        });
      } else if (g.soloVariant === 'survival') {
        U.Platforms.objects = [];
        U.Platforms.pickups = [];
        U.Platforms.list.forEach(function (p, i) {
          if (p.idx === 999) return;
          const center = p.x + p.w / 2;
          p.x = Math.max(0, Math.min(CFG.W - 84, center - 42)); p.w = 84;
          p.island = true; p.type = 'normal'; p.disabled = false; p.breaking = false;
          p.collapseAt = i === 0 ? 0 : null; p.decor = []; p.spring = false;
        });
      }
    },
    end: function (g, won) {
      if (!g.mini || g.mini.ended) return;
      g.mini.ended = true;
      g.result = { time: g.raceTime, coins: g.player.coins, win: won,
        reward: (won ? 180 : 40) + g.player.coins * 3 };
      g.player.finishTime = g.raceTime;
      if (won) { g.player.setAnim('Victory'); U.Audio.sfx('win'); g.toVictory(); }
      else g.toDefeat();
    },
    update: function (g, dt, micHit) {
      const player = g.player, mini = g.mini;
      if (!mini || mini.ended) return;
      if (mini.kind === 'survival') {
        U.Platforms.list.forEach(function (p) {
          if (!p.island || p.collapseAt == null) return;
          const age = g.raceTime - p.collapseAt;
          p.disabled = age >= 1.3 && age < 4.5;
          if (age >= 4.5) { p.disabled = false; p.collapseAt = null; }
        });
      }
      const input = { left: g.input.left, right: g.input.right, jumpPressed: g.input.jump };
      g.input.jump = false;
      player.update(dt, input);
      if (micHit && player.voiceBoost()) U.Audio.sfx('power');
      if (mini.kind === 'survival' && player.groundPlat && player.groundPlat.island && player.groundPlat.collapseAt == null) player.groundPlat.collapseAt = g.raceTime;
      g.checkHazards();
      g.updatePickups();
      U.VFX.update(dt);
      if (mini.kind === 'lava') {
        mini.lavaY = 180 - g.raceTime * LAVA_SPEED;
        const gap = mini.lavaY - player.y;
        if (gap < 150 && !mini.danger) {
          mini.danger = true;
          U.Audio.sfx('lavaWarning');
        } else if (gap > 200) mini.danger = false;
        if ((player.maxClimb || 0) >= mini.nextHeight) {
          U.VFX.spawn('CollectibleSparkles', player.x, player.y - 25, { scale: 0.8 });
          U.Audio.sfx('star');
          if (U.UI && U.UI.showToast) U.UI.showToast('HEIGHT ' + mini.nextHeight + '!');
          if (g.camera.shake) g.camera.shake(1.5);
          mini.nextHeight += 500;
        }
        if (player.y >= mini.lavaY || player.y > g.camera.y + CFG.H + 70) return this.end(g, false);
        if (player.y <= CFG.finishY + 4) return this.end(g, true);
      } else if (mini.kind === 'coins') {
        g.checkFalls();
        if (player.coins >= 15) return this.end(g, true);
        if (g.raceTime >= 60) return this.end(g, false);
      } else if (mini.kind === 'survival') {
        if (player.y > g.camera.y + CFG.H + 70) return this.end(g, false);
        if (g.raceTime >= 45) return this.end(g, true);
      }
    },
    drawBackground: function (ctx, g) {
      if (!g.mini || g.mini.kind !== 'lava') return false;
      const time = g.raceTime || 0;
      ctx.fillStyle = '#472b55'; ctx.fillRect(0, 0, CFG.W, CFG.H);
      ['distant_volcanoes', 'smoky_clouds', 'glowing_rocks'].forEach(function (name, i) {
        const img = U.Assets.images['lava_escape/' + name];
        if (!img) return;
        const offset = Math.round(wrap((-g.camera.y + 200) * [0.12, 0.3, 0.55][i], CFG.H));
        // Individual complete clouds drift through the screen, never across
        // the hard seam of the original 270px background image.
        ctx.save();
        if (i === 2) ctx.globalAlpha = 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(time * 2));
        if (i === 1) {
          CLOUDS.forEach(function (cloud) {
            // Wrap only after the entire cloud has left the viewport.
            const x = Math.round(wrap(cloud.x + time * cloud.speed + cloud.sw, CFG.W + cloud.sw) - cloud.sw);
            const y = Math.round(wrap(offset + cloud.y + cloud.sh, CFG.H + cloud.sh) - cloud.sh);
            ctx.drawImage(img, cloud.sx, cloud.sy, cloud.sw, cloud.sh, x, y, cloud.sw, cloud.sh);
          });
        } else {
          for (let row = -1; row <= 0; row++) {
            const top = offset + row * CFG.H;
            ctx.drawImage(img, 0, top, CFG.W, CFG.H);
            if (i === 0) drawEruptions(ctx, top, time);
          }
        }
        ctx.restore();
      });
      // Slowly rising embers make the scene feel alive even while stationary.
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const age = wrap(time * (12 + i % 4 * 3) + i * 43, CFG.H);
        ctx.globalAlpha = 0.3 + (i % 3) * 0.12;
        ctx.fillStyle = i % 2 ? '#ffb74d' : '#f87545';
        ctx.fillRect(Math.round(wrap(i * 71 + Math.sin(time + i) * 5, CFG.W)), Math.round(CFG.H - age), 2, 2);
      }
      ctx.restore();
      return true;
    },
    drawWorld: function (ctx, g, camTop, time) {
      const mini = g.mini;
      if (!mini) return;
      if (mini.kind === 'lava') {
        time = g.raceTime || 0;
        const y = Math.round(mini.lavaY - camTop);
        if (y < CFG.H && y > -32) {
          ctx.fillStyle = '#ed5938'; ctx.fillRect(0, y + 16, CFG.W, CFG.H - y);
          for (let x = 0; x < CFG.W; x += 96) U.drawLoop(ctx, 'lava_escape/lava_surface', time, x, y, 96, 32, 1);
          for (let i = 0; i < 4; i++) {
            const age = wrap(time - i * 0.43, 2.1);
            if (age < 8 / 12) U.drawStrip(ctx, 'lava_escape/lava_bubbles', Math.floor(age * 12), 12 + i * 65, y - 15, 32, 32, 1);
          }
        } else if (y <= -32) { ctx.fillStyle = '#ed5938'; ctx.fillRect(0, 0, CFG.W, CFG.H); }
        if (mini.lavaY - g.player.y < 180) U.drawLoop(ctx, 'lava_escape/heat_warning', time, 108, 54, 48, 48, 1);
      }
      if (mini.kind === 'coins') {
        U.Platforms.pickups.forEach(function (pk) {
          if (pk.kind !== 'chest' || !pk.taken || pk.openedAt == null) return;
          const age = g.raceTime - pk.openedAt;
          if (age < 0.8) U.drawStrip(ctx, 'coin_hunt/bonus_chest', Math.min(7, Math.floor(age * 10)), pk.x - 24, pk.y - camTop - 24, 48, 48, 1);
        });
        mini.effects = mini.effects.filter(function (e) { return g.raceTime - e.at < 0.5; });
        mini.effects.forEach(function (e) {
          U.drawStrip(ctx, 'coin_hunt/collection_burst', Math.min(7, Math.floor((g.raceTime - e.at) * 16)), e.x - 24, e.y - camTop - 24, 48, 48, 1);
        });
      }
    },
    drawHUD: function (ui, g) {
      if (!g.mini) return;
      const kind = g.mini.kind;
      ui.ctx.save(); ui.ctx.fillStyle = '#17113c'; ui.ctx.globalAlpha = 0.8; ui.ctx.fillRect(58, 47, 154, 20); ui.ctx.restore();
      if (kind === 'lava') ui.text(g.mini.danger ? 'LAVA IS CLOSE!' : 'ESCAPE THE LAVA', 135, 52, 1, 'center');
      else if (kind === 'coins') {
        const remaining = Math.max(0, Math.ceil(60 - g.raceTime));
        U.drawLoop(ui.ctx, remaining <= 10 ? 'coin_hunt/timer_warning' : 'coin_hunt/timer', U.time || 0, 58, 43, 24, 24, 1);
        ui.text('COINS ' + g.player.coins + '/15 ' + remaining + 'S', 144, 52, 0.8, 'center');
      } else ui.text('SURVIVE ' + Math.max(0, Math.ceil(45 - g.raceTime)) + 'S', 135, 52, 1, 'center');
    }
  };
})(window.UTT = window.UTT || {});
