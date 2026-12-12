/* Solo mini-game rules and visuals. Multiplayer keeps the original race rules. */
(function (U) {
  'use strict';
  const CFG = U.CFG;
  const MODES = {
    race: { title: 'RACE TO TOP', description: 'RACE THE OTHER RACERS' },
    lava: { title: 'LAVA ESCAPE', description: 'CLIMB BEFORE LAVA RISES' },
    coins: { title: 'COIN HUNT', description: 'COLLECT 15 COINS IN 60S' },
    survival: { title: 'SURVIVAL', description: 'SURVIVE 45 SECONDS' }
  };
  U.MiniModes = {
    modes: MODES,
    start: function (g) {
      g.mini = { kind: g.soloVariant, lavaY: 180, effects: [], ended: false };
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
        mini.lavaY = 180 - g.raceTime * 26;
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
      ctx.fillStyle = '#472b55'; ctx.fillRect(0, 0, CFG.W, CFG.H);
      ['distant_volcanoes', 'smoky_clouds', 'glowing_rocks'].forEach(function (name, i) {
        const img = U.Assets.images['lava_escape/' + name];
        if (!img) return;
        const offset = Math.round(((-g.camera.y + 200) * [0.12, 0.3, 0.55][i]) % CFG.H);
        ctx.drawImage(img, 0, offset - CFG.H, CFG.W, CFG.H);
        ctx.drawImage(img, 0, offset, CFG.W, CFG.H);
      });
      return true;
    },
    drawWorld: function (ctx, g, camTop, time) {
      const mini = g.mini;
      if (!mini) return;
      if (mini.kind === 'lava') {
        const y = Math.round(mini.lavaY - camTop);
        if (y < CFG.H && y > -32) {
          ctx.fillStyle = '#ed5938'; ctx.fillRect(0, y + 16, CFG.W, CFG.H - y);
          for (let x = 0; x < CFG.W; x += 96) U.drawLoop(ctx, 'lava_escape/lava_surface', time, x, y, 96, 32, 1);
          U.drawStrip(ctx, 'lava_escape/lava_bubbles', Math.floor(time * 12) % 8, 120, y - 10, 32, 32, 1);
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
      if (kind === 'lava') ui.text('ESCAPE THE LAVA', 135, 52, 1, 'center');
      else if (kind === 'coins') {
        const remaining = Math.max(0, Math.ceil(60 - g.raceTime));
        U.drawLoop(ui.ctx, remaining <= 10 ? 'coin_hunt/timer_warning' : 'coin_hunt/timer', U.time || 0, 58, 43, 24, 24, 1);
        ui.text('COINS ' + g.player.coins + '/15 ' + remaining + 'S', 144, 52, 0.8, 'center');
      } else ui.text('SURVIVE ' + Math.max(0, Math.ceil(45 - g.raceTime)) + 'S', 135, 52, 1, 'center');
    }
  };
})(window.UTT = window.UTT || {});
