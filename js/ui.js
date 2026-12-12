/* Up to Top - canvas UI toolkit and all screens, drawn from the provided UI kit. */
(function (U) {
  'use strict';

  const CFG = U.CFG;
  const C = U.COLORS;
  const FONT_ORDER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:/!+-. ';

  const UI = U.UI = {
    ctx: null,
    hits: [],
    pressedId: null,
    hoverId: null,
    sliderRect: null,
    playRects: null,
    toast: { msg: '', t: 0 },

    begin: function (ctx) {
      this.ctx = ctx;
      this.hits.length = 0;
      this.sliderRect = null;
    },

    hit: function (id, x, y, w, h, fn) {
      this.hits.push({ id: id, x: x, y: y, w: w, h: h, fn: fn });
    },

    hitAt: function (px, py) {
      for (let i = this.hits.length - 1; i >= 0; i--) {
        const h = this.hits[i];
        if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) return h;
      }
      return null;
    },

    showToast: function (msg) { this.toast = { msg: msg, t: 1.7 }; },
    updateToast: function (dt) { if (this.toast.t > 0) this.toast.t -= dt; },

    // ---- primitives --------------------------------------------------------
    img: function (key, x, y, w, h, alpha) {
      const im = U.Assets.images[key];
      if (!im) return;
      const ctx = this.ctx;
      ctx.save();
      if (alpha != null) ctx.globalAlpha *= alpha;
      const dw = w == null ? im.width : w;
      const dh = h == null ? im.height : h;
      ctx.drawImage(im, Math.round(x), Math.round(y), Math.round(dw), Math.round(dh));
      ctx.restore();
    },

    center: function (key, cx, cy, w, h, alpha) {
      const im = U.Assets.images[key];
      if (!im) return;
      const dw = w == null ? im.width : w;
      const dh = h == null ? im.height : h;
      this.img(key, cx - dw / 2, cy - dh / 2, dw, dh, alpha);
    },

    text: function (str, x, y, scale, align, alpha) {
      str = String(str).toUpperCase();
      scale = scale || 1;
      const atlas = U.Assets.images['UI/Font/Atlas'];
      const ctx = this.ctx;
      const adv = 6 * scale;
      const total = str.length * adv;
      let sx = x;
      if (align === 'center') sx = x - total / 2;
      else if (align === 'right') sx = x - total;

      if (!atlas) {
        ctx.save();
        ctx.fillStyle = C.white;
        ctx.font = (8 * scale) + 'px monospace';
        ctx.textAlign = align === 'center' ? 'center' : (align === 'right' ? 'right' : 'left');
        if (alpha != null) ctx.globalAlpha *= alpha;
        ctx.fillText(str, x, y + 8 * scale);
        ctx.restore();
        return;
      }
      ctx.save();
      if (alpha != null) ctx.globalAlpha *= alpha;
      for (let i = 0; i < str.length; i++) {
        let idx = FONT_ORDER.indexOf(str.charAt(i));
        if (idx < 0) idx = FONT_ORDER.length - 1;
        const gx = 1 + idx * 6;
        ctx.drawImage(atlas, gx, 0, 6, 11, Math.round(sx + i * adv), Math.round(y), Math.round(6 * scale), Math.round(11 * scale));
      }
      ctx.restore();
    },

    textWidth: function (str, scale) { return String(str).length * 6 * (scale || 1); },

    roundRect: function (x, y, w, h, r) {
      const ctx = this.ctx;
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    },

    dim: function (alpha, color) {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color || '#060510';
      ctx.fillRect(0, 0, CFG.W, CFG.H);
      ctx.restore();
    },

    backdrop: function (world, speed) {
      const ctx = this.ctx;
      const d = ((U.time || 0) * (speed || 12)) % CFG.H;
      U.Env.draw(ctx, world, d, 1);
      U.Env.drawSkyDecor(ctx, world, d, U.time || 0);
      this.dim(0.16);
    },

    panel: function (cx, cy) {
      this.center('UI/Parts/Panel', cx, cy, 238, 340);
    },

    coinPill: function (coins) {
      this.center('UI/Parts/Pill', 47, 24, 78, 28);
      this.center('Collectibles/Coin', 24, 24, 24, 24);
      this.text(coins, 38, 17, 1, 'left');
    },

    label: function (key, cx, cy) {
      const im = U.Assets.images['UI/Labels/' + key];
      if (im) this.center('UI/Labels/' + key, cx, cy, im.width, im.height);
      else this.text(key, cx, cy - 4, 2, 'center');
    },

    // Pixel-art bevel built from rectangles, so it stays crisp at any scale.
    pixelButton: function (x, y, w, h, variant, pressed, hovered) {
      const ctx = this.ctx;
      const colors = {
        Primary: ['#302656', '#3154a0', '#69b3ef', '#e0f9ff'],
        Secondary: ['#302656', '#694d9e', '#b093e0', '#f1e1ff'],
        Gold: ['#493047', '#bb6d35', '#ffc769', '#fff4bc'],
        Danger: ['#493047', '#b45874', '#f59db7', '#ffe5ef'],
        Mint: ['#253e51', '#328c83', '#7bdcca', '#ddfff3'],
        Pink: ['#493047', '#aa5797', '#f0a5d4', '#ffe8fa'],
        Disabled: ['#393249', '#756e84', '#aaa4b5', '#dfd9e3'],
        Card: ['#302656', '#647da5', '#94b5d7', '#ddf2ff'],
        Selected: ['#493047', '#a87260', '#edc396', '#fff1ce']
      };
      const c = colors[variant] || colors.Primary;
      const down = pressed ? 3 : 0;
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      ctx.save();
      // A stepped capsule silhouette: rounded pixel corners with a thick
      // dark outline, lower extrusion and a fixed highlight on the face.
      function capsule(px, py, pw, ph) {
        const r = Math.min(12, Math.floor(ph / 3), Math.floor(pw / 4));
        const step = Math.max(2, Math.floor(r / 3));
        ctx.fillRect(px + r, py, pw - r * 2, ph);
        ctx.fillRect(px + step * 2, py + step, pw - step * 4, ph - step * 2);
        ctx.fillRect(px + step, py + step * 2, pw - step * 2, ph - step * 4);
        ctx.fillRect(px, py + r, pw, ph - r * 2);
      }
      if (hovered || pressed) {
        ctx.save(); ctx.globalAlpha *= 0.55; ctx.fillStyle = '#fff8c7';
        capsule(x - 2, y - 1, w + 4, h + 3); ctx.restore();
      }
      ctx.fillStyle = c[0];
      capsule(x, y + 1, w, h - 1);
      ctx.fillStyle = c[1];
      capsule(x + 2, y + 3, w - 4, h - 5);
      ctx.fillStyle = c[2];
      capsule(x + 2, y + 2 + down, w - 4, h - 9);
      if (hovered || pressed) {
        ctx.save(); ctx.globalAlpha *= pressed ? 0.25 : 0.15; ctx.fillStyle = '#ffffff';
        capsule(x + 2, y + 2 + down, w - 4, h - 9); ctx.restore();
      }
      ctx.fillStyle = c[3];
      ctx.fillRect(x + 15, y + 5 + down, w - 30, 2);
      ctx.fillRect(x + 9, y + 7 + down, 7, 2);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffffff';
      if (w > 36) ctx.fillRect(x + 18, y + 7 + down, Math.min(22, w - 36), 2);
      ctx.restore();
      return down;
    },

    button: function (cx, cy, variant, labelKey, id, fn) {
      const pressed = this.pressedId === id;
      const down = this.pixelButton(cx - 83, cy - 23, 166, 46, variant, pressed, this.hoverId === id);
      this.label(labelKey, cx, cy - 2 + down);
      if (fn) this.hit(id, cx - 83, cy - 23, 166, 46, fn);
    },

    iconButton: function (id, cx, cy, name, size, fn, bgAlpha) {
      const ctx = this.ctx;
      if (name === 'Close') {
        const side = size + 8;
        const down = this.pixelButton(cx - side / 2, cy - side / 2, side, side, 'Danger', this.pressedId === id, this.hoverId === id);
        this.center('UI/Icons/' + name, cx, cy + down, size, size);
      } else {
        ctx.save();
        ctx.globalAlpha = bgAlpha == null ? 0.5 : bgAlpha;
        ctx.fillStyle = '#1a1338';
        this.roundRect(cx - size / 2 - 4, cy - size / 2 - 4, size + 8, size + 8, 8);
        ctx.fill(); ctx.restore();
        this.center('UI/Icons/' + name, cx, cy, size, size);
      }
      if (fn) this.hit(id, cx - size / 2 - 4, cy - size / 2 - 4, size + 8, size + 8, fn);
    },

    drawPlayerName: function (ctx, name, x, y) {
      if (y < -12 || y > CFG.H + 12) return;
      const text = String(name || 'RACER').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 12) || 'RACER';
      const width = this.textWidth(text, 0.75) + 8;
      const cx = U.clamp(Math.round(x), width / 2 + 2, CFG.W - width / 2 - 2);
      ctx.save(); ctx.globalAlpha = 0.78; ctx.fillStyle = '#17113c';
      ctx.fillRect(Math.round(cx - width / 2), Math.round(y - 1), width, 11);
      ctx.restore();
      const previous = this.ctx; this.ctx = ctx;
      this.text(text, cx, y, 0.75, 'center');
      this.ctx = previous;
    },

    toggle: function (on, cx, cy) {
      this.center('UI/Parts/' + (on ? 'ToggleOn' : 'ToggleOff'), cx, cy, 46, 24);
    },

    charCard: function (g, i, cx, cy) {
      const name = U.CHARS[i];
      const isSel = g.selectedIndex === i;
      this.center('UI/Parts/' + (isSel ? 'Selected' : 'Card'), cx, cy, 64, 74);

      if (isSel) {
        U.drawRacerPreview(this.ctx, name, cx, cy - 4, 54, U.time || 0, 'Idle');
      } else {
        const im = U.Assets.images['Characters/' + name];
        if (im) this.center('Characters/' + name, cx, cy - 6, 48, 48);
      }

      this.text(U.CHAR_LABEL[name], cx, cy + 24, 1, 'center');
      if (isSel) this.center('UI/Icons/Check', cx - 22, cy - 26, 16, 16);
    },

    powerupCard: function (g, i, x, y) {
      const name = U.POWERUP_LIST[i];
      const def = U.POWERUPS[name];
      const level = g.save.upgrades[name] || 0;
      const max = U.UPGRADES[name] ? U.UPGRADES[name].max : 0;
      const selected = g.shopIndex === i;
      const pressed = this.pressedId === 'shop_card' + i;
      const down = this.pixelButton(x, y, 98, 42, selected ? 'Selected' : 'Card', pressed, this.hoverId === 'shop_card' + i);
      // A one-pixel idle bob gives the selected item life without moving its hitbox.
      const bob = selected && !pressed ? Math.floor((Math.sin((U.time || 0) * 4) + 1) / 1.1) : 0;
      if (def) this.center('PowerUps/' + def.icon, x + 19, y + 20 + down - bob, 30, 30);
      this.text(U.POWERUP_LABEL[name] || name, x + 37, y + 9 + down, 0.75, 'left');
      const ctx = this.ctx;
      ctx.save();
      for (let p = 0; p < 3; p++) {
        ctx.fillStyle = p < level ? '#fff0a0' : '#596187';
        ctx.fillRect(x + 38 + p * 9, y + 25 + down, 7, 4);
        if (p < level) { ctx.fillStyle = '#fff7c2'; ctx.fillRect(x + 39 + p * 9, y + 25 + down, 5, 1); }
      }
      ctx.restore();
      if (max && level >= max) this.center('UI/Icons/Check', x + 86, y + 29 + down, 12, 12);
    },

    // ---- screens -----------------------------------------------------------
    drawMainMenu: function (g) {
      const ctx = this.ctx;
      this.backdrop('CloudyHills', 12);
      this.coinPill(g.save.coins);
      this.iconButton('m_settings', 238, 26, 'Settings', 28, function () { U.Audio.sfx('click'); g.openSettings('MENU'); });

      this.center('UI/Logo', 135, 112, 228, 44);

      const sel = U.CHARS[g.selectedIndex] || U.CHARS[0];
      U.drawRacerPreview(ctx, sel, 135, 196, 92, U.time || 0, 'Idle');

      this.button(135, 260, 'Primary', 'PLAY', 'm_play', function () { U.Audio.sfx('click'); g.openCharacterSelect('solo'); });
      this.button(135, 310, 'Mint', 'MULTIPLAYER', 'm_mp', function () { U.Audio.sfx('click'); g.openCharacterSelect('mp'); });
      this.button(135, 360, 'Gold', 'SHOP', 'm_shop', function () { U.Audio.sfx('click'); g.openShop(); });
      this.button(135, 410, 'Pink', 'RANKING', 'm_rank', function () { U.Audio.sfx('click'); g.openLeaderboard(); });
    },

    drawCharacterSelect: function (g) {
      const ctx = this.ctx;
      const isMP = g.charSelectMode === 'mp';
      this.backdrop('CloudyHills', 10);
      this.coinPill(g.save.coins);
      this.panel(135, 244);
      this.label('CHOOSE', 135, 116);
      this.iconButton('s_close', 236, 96, 'Close', 24, function () { U.Audio.sfx('click'); g.goMenu(); });

      for (let i = 0; i < U.CHARS.length; i++) {
        const cx = 65 + (i % 3) * 70;
        const cy = 190 + Math.floor(i / 3) * 84;
        this.charCard(g, i, cx, cy);
        const idx = i;
        this.hit('s_card' + i, cx - 32, cy - 37, 64, 74, function () { g.selectCharacter(idx); });
      }

      this.text(isMP ? 'MULTIPLAYER LOBBY' : 'ALL CHARACTERS FREE', 135, 330, 1, 'center', 0.75);
      this.button(135, 362, 'Primary', isMP ? 'NEXT' : 'SELECT', 's_select', function () {
        U.Audio.sfx('click');
        if (isMP) g.openMPHome(); else g.state = 'MODE_SELECT';
      });
    },

    drawModeSelect: function (g) {
      this.backdrop('CloudyHills', 10);
      this.panel(135, 244);
      this.text('CHOOSE A MODE', 135, 106, 1.4, 'center');
      this.iconButton('mode_close', 236, 96, 'Close', 24, function () { U.Audio.sfx('click'); g.openCharacterSelect('solo'); });
      const choices = [ ['race', 'Primary'], ['lava', 'Danger'], ['coins', 'Gold'], ['survival', 'Mint'] ];
      for (let i = 0; i < choices.length; i++) {
        const kind = choices[i][0], info = U.MiniModes.modes[kind], y = 165 + i * 70;
        this.button(135, y, g.soloVariant === kind ? 'Selected' : choices[i][1], info.title, 'mode_' + kind, function () {
          U.Audio.sfx('click'); g.soloVariant = kind; g.startRace();
        });
        this.text(info.description, 135, y + 26, 0.7, 'center');
      }
    },

    drawShop: function (g) {
      this.backdrop('CloudyHills', 10);
      this.coinPill(g.save.coins);
      this.panel(135, 244);
      this.label('SHOP', 135, 108);
      this.iconButton('shop_close', 236, 96, 'Close', 24, function () { U.Audio.sfx('click'); g.goMenu(); });

      // Four well-spaced rows. Labels, level pips and icons fit within each card.
      for (let i = 0; i < U.POWERUP_LIST.length; i++) {
        const x = i % 2 === 0 ? 33 : 139;
        const y = 130 + Math.floor(i / 2) * 48;
        this.powerupCard(g, i, x, y);
        const idx = i;
        this.hit('shop_card' + i, x, y, 98, 42, function () { g.selectShopCard(idx); });
      }

      const hi = g.shopIndex;
      const hiName = U.POWERUP_LIST[hi];
      const hiDef = U.UPGRADES[hiName];
      const level = g.save.upgrades[hiName] || 0;
      const maxed = !hiDef || level >= hiDef.max;
      const detail = maxed ? 'MAX LEVEL' : 'LEVEL ' + level + '   NEXT ' + hiDef.prices[level];
      this.text(detail, 135, 336, 1, 'center', 0.95);
      this.button(135, 384, maxed ? 'Disabled' : 'Gold', maxed ? 'MAX' : 'BUY', 'shop_buy', function () {
        g.buyUpgrade(hi);
      });
    },

    drawSettings: function (g) {
      const ctx = this.ctx;
      this.backdrop('CloudyHills', 8);
      this.dim(0.35);
      this.panel(135, 242);
      this.label('SETTINGS', 135, 110);
      this.iconButton('set_page', 226, 109, g.settingsPage ? 'Back' : 'Next', 18, function () {
        g.settingsPage = g.settingsPage ? 0 : 1;
        U.Audio.sfx('click');
      });
      this.text(g.settingsPage ? 'BACK' : 'MORE', 226, 122, 0.65, 'center', 0.85);
      if (g.settingsPage) {
        const extras = [
          { label: 'SCREEN SHAKE', y: 166, on: g.save.settings.screenShake !== false, fn: function () { g.toggleScreenShake(); } },
          { label: 'LEFT HAND', y: 212, on: !!g.save.settings.leftHanded, fn: function () { g.toggleLeftHanded(); } }
        ];
        for (let i = 0; i < extras.length; i++) {
          const r = extras[i];
          this.center('UI/Parts/Row', 135, r.y, 206, 36);
          this.text(r.label, 44, r.y - 5, 1, 'left');
          this.toggle(r.on, 212, r.y);
          this.hit('extra_' + i, 32, r.y - 18, 206, 36, r.fn);
        }
        this.text('LEFT HAND SWAPS', 135, 265, 1, 'center', 0.8);
        this.text('TOUCH CONTROLS', 135, 280, 1, 'center', 0.8);
        this.button(135, 380, 'Primary', 'BACK', 'set_back', function () { U.Audio.sfx('click'); g.closeSettings(); });
        return;
      }

      const rows = [
        { labelKey: 'MUSIC', y: 148, on: g.save.settings.music, id: 'set_music', fn: function () { g.toggleMusic(); } },
        { labelKey: 'SOUND', y: 186, on: g.save.settings.sfx, id: 'set_sound', fn: function () { g.toggleSfx(); } },
        { labelKey: 'VIBRATE', y: 224, on: g.save.settings.vibrate, id: 'set_vibrate', fn: function () { g.toggleVibrate(); } },
        { labelKey: 'MIC', y: 262, on: U.Mic.enabled, id: 'set_mic', fn: function () { g.toggleMic(); } }
      ];

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        this.center('UI/Parts/Row', 135, r.y, 206, 36);
        this.text(r.labelKey, 44, r.y - 5, 1, 'left');
        this.toggle(r.on, 212, r.y);
        const id = r.id, fn = r.fn;
        this.hit(id, 44, r.y - 18, 190, 36, fn);
      }

      // Mic sensitivity slider
      this.text('MIC LEVEL', 44, 292, 1, 'left');
      const sx = 44, sw = 182, sy = 308;
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = '#1a1338';
      this.roundRect(sx, sy - 4, sw, 10, 5); ctx.fill();
      ctx.fillStyle = C.green;
      const fillw = Math.max(6, sw * U.Mic.sensitivity);
      this.roundRect(sx, sy - 4, fillw, 10, 5); ctx.fill();
      ctx.restore();
      const knob = sx + sw * U.Mic.sensitivity;
      this.center('UI/Parts/Handle', knob, sy + 1, 18, 18);
      this.sliderRect = { x: sx - 10, y: sy - 14, w: sw + 20, h: 28 };

      const st = U.Mic.status === 'on' ? 'MIC ON' : (U.Mic.status === 'denied' ? 'MIC DENIED' : (U.Mic.status === 'unsupported' ? 'MIC UNSUPPORTED' : 'MIC OFF'));
      this.text(st, 135, 322, 1, 'center', 0.85);
      if (U.Mic.enabled) {
        // live meter
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#1a1338';
        this.roundRect(98, 334, 74, 6, 3); ctx.fill();
        ctx.fillStyle = C.cyan;
        this.roundRect(98, 334, 74 * Math.min(1, U.Mic.level / 0.35), 6, 3); ctx.fill();
        ctx.restore();
      }

      this.button(135, 380, 'Primary', 'BACK', 'set_back', function () { U.Audio.sfx('click'); g.closeSettings(); });
    },

    drawLeaderboard: function (g) {
      this.backdrop('CloudyHills', 8);
      this.dim(0.3);
      this.panel(135, 242);
      this.label('RANKING', 135, 110);
      this.iconButton('lb_close', 236, 96, 'Close', 24, function () { U.Audio.sfx('click'); g.goMenu(); });

      for (let i = 0; i < U.CHARS.length; i++) {
        const name = U.CHARS[i];
        const y = 146 + i * 37;
        this.center('UI/Parts/Row', 135, y, 206, 36);
        this.text(i + 1, 48, y - 5, 1, 'center');
        const im = U.Assets.images['Characters/' + name];
        if (im) this.center('Characters/' + name, 78, y, 32, 32);
        this.text(U.CHAR_LABEL[name], 100, y - 5, 1, 'left');
        const best = g.save.best[name];
        this.text(best ? U.fmtTime(best) : '--:--', 228, y - 5, 1, 'right');
      }

      this.button(135, 388, 'Primary', 'BACK', 'lb_back', function () { U.Audio.sfx('click'); g.goMenu(); });
    },

    voiceButton: function (g, cx, cy) {
      const ctx = this.ctx;
      const muted = !!(U.Voice && U.Voice.muted);
      const live = U.Mic.enabled && U.Mic.voice && !muted;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = live ? '#1c5b45' : '#1a1338';
      this.roundRect(cx - 18, cy - 18, 36, 36, 9);
      ctx.fill();
      ctx.strokeStyle = live ? C.green : C.white;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 2;
      this.roundRect(cx - 18, cy - 18, 36, 36, 9);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = live ? C.green : C.white;
      ctx.fillStyle = live ? C.green : C.white;
      this.roundRect(cx - 3, cy - 10, 6, 11, 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy + 7);
      ctx.lineTo(cx, cy + 10);
      ctx.stroke();
      if (muted) {
        ctx.strokeStyle = C.red;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy + 10);
        ctx.lineTo(cx + 10, cy - 10);
        ctx.stroke();
      }
      ctx.restore();
      this.hit('mp_voice', cx - 20, cy - 20, 40, 40, function () { g.toggleMPVoice(); });
    },

    drawMPHome: function (g) {
      this.backdrop('CloudyHills', 9);
      this.panel(135, 244);
      this.label('MULTIPLAYER', 135, 106);
      this.iconButton('mp_close', 236, 96, 'Close', 24, function () { U.Audio.sfx('click'); g.goMenu(); });

      const name = (U.Net && U.Net.playerName) || 'RACER';
      this.text('NAME', 42, 139, 1, 'left', 0.75);
      this.center('UI/Parts/Row', 135, 152, 206, 34);
      this.text(name, 52, 147, 1, 'left');
      this.text('EDIT', 220, 147, 1, 'right', 0.6);
      this.hit('mp_name', 32, 135, 206, 34, function () {
        U.TextInput.open({
          value: name,
          maxLength: 12,
          placeholder: 'NAME',
          onDone: function (v) { if (v) g.setMPName(v); },
          onCancel: function () {}
        });
      });

      this.button(135, 202, 'Primary', 'CREATE', 'mp_create', function () {
        U.Audio.sfx('click');
        g.createMPLobby();
      });
      this.button(135, 250, 'Gold', 'JOIN', 'mp_join', function () {
        U.Audio.sfx('click');
        g.joinMPLobby();
      });
      this.text('UP TO 6 PLAYERS', 135, 301, 1, 'center', 0.8);
      this.text('EXCHANGE CODES TO CONNECT', 135, 323, 1, 'center', 0.6);
      this.text('NO SERVER OR ACCOUNT NEEDED', 135, 344, 1, 'center', 0.55);
      this.text(g.mpStatus, 135, 392, 1, 'center', 0.5);
    },

    drawMPLobby: function (g) {
      const ctx = this.ctx;
      const lobby = U.Net ? U.Net.lobby : null;
      const selfId = U.Net ? U.Net.userId : '';
      const code = lobby ? lobby.code : '-----';
      const roster = g.mpRoster && g.mpRoster.length ? g.mpRoster : ((U.Net && U.Net.roster) || []);
      const isHost = !!(lobby && lobby.host_id === selfId);

      this.backdrop('CloudyHills', 9);
      this.panel(135, 244);
      this.label('LOBBY', 135, 106);
      this.iconButton('mp_leave', 236, 96, 'Close', 24, function () { U.Audio.sfx('click'); g.leaveMultiplayer(true); });

      this.text('DIRECT GAME', 111, 134, 1, 'center');
      this.voiceButton(g, 228, 134);

      for (let i = 0; i < roster.length && i < 6; i++) {
        const p = roster[i];
        const y = 176 + i * 31;
        this.center('UI/Parts/Row', 135, y, 206, 28);
        const im = U.Assets.images['Characters/' + (p.character || 'OrangeSlime')];
        if (im) this.center('Characters/' + (p.character || 'OrangeSlime'), 48, y, 24, 24);
        this.text(String(p.name || 'RACER').slice(0, 10), 66, y - 5, 1, 'left');
        if (p.is_host) this.text('HOST', 206, y - 5, 1, 'right', 0.65);
        const speaking = p.user_id === selfId
          ? (U.Mic.enabled && U.Mic.voice && U.Mic.level > 0.04 && !(U.Voice && U.Voice.muted))
          : !!(U.Voice && U.Voice.speaking(p.user_id));
        if (speaking) {
          ctx.save();
          ctx.fillStyle = C.green;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.arc(222, y, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (isHost) {
        this.center('UI/Buttons/PrimaryNormal', 78, 386, 104, 42);
        this.text(roster.length < 6 ? 'INVITE' : 'FULL', 78, 381, 1, 'center');
        this.hit('mp_invite', 26, 365, 104, 42, function () {
          U.Audio.sfx('click');
          if (roster.length < 6) U.Net.openSetup(true); else U.UI.showToast('LOBBY FULL');
        });
        this.center('UI/Buttons/GoldNormal', 192, 386, 104, 42);
        this.text('START', 192, 381, 1, 'center');
        this.hit('mp_start', 140, 365, 104, 42, function () {
          U.Audio.sfx('click');
          g.startMPLobby();
        });
      } else {
        this.text('WAITING FOR HOST', 135, 382, 1, 'center', 0.7);
      }
    },

    drawMPResults: function (g) {
      const ctx = this.ctx;
      const rows = (g.mp && g.mp.results) || [];
      const lobby = U.Net ? U.Net.lobby : null;
      const selfId = U.Net ? U.Net.userId : '';
      const isHost = !!(lobby && lobby.host_id === selfId);
      this.dim(0.62);
      this.panel(135, 242);
      this.label('RESULTS', 135, 108);
      this.iconButton('mr_close', 236, 96, 'Close', 24, function () { U.Audio.sfx('click'); g.leaveMultiplayer(true); });

      for (let i = 0; i < rows.length && i < 6; i++) {
        const r = rows[i];
        const y = 146 + i * 30;
        const local = r.id === selfId;
        this.center('UI/Parts/Row', 135, y, 206, 28);
        this.text(r.place, 42, y - 5, 1, 'center');
        const im = U.Assets.images['Characters/' + (r.character || 'OrangeSlime')];
        if (im) this.center('Characters/' + (r.character || 'OrangeSlime'), 64, y, 24, 24);
        this.text(String(r.name || 'RACER').slice(0, 9), 82, y - 5, 1, 'left', local ? 1 : 0.85);
        this.text(r.time != null ? U.fmtTime(r.time) : '--:--', 228, y - 5, 1, 'right', 0.85);
      }

      this.text('CODE ' + (g.mp ? g.mp.code : '-----'), 135, 336, 1, 'center', 0.6);
      if (isHost) {
        this.button(135, 378, 'Gold', 'RETRY', 'mr_retry', function () { U.Audio.sfx('click'); g.rematchMP(); });
      } else {
        this.button(135, 378, 'Primary', 'HOME', 'mr_home', function () { U.Audio.sfx('click'); g.leaveMultiplayer(true); });
      }
    },

    drawPause: function (g) {
      this.dim(0.55);
      this.panel(135, 242);
      this.label('PAUSED', 135, 116);
      this.iconButton('p_close', 236, 96, 'Close', 24, function () { U.Audio.sfx('click'); g.resumeGame(); });
      this.button(135, 180, 'Primary', 'RESUME', 'p_resume', function () { U.Audio.sfx('click'); g.resumeGame(); });
      this.button(135, 242, 'Gold', 'RETRY', 'p_retry', function () { U.Audio.sfx('click'); g.startRace(); });
      this.button(135, 304, 'Secondary', 'SETTINGS', 'p_settings', function () { U.Audio.sfx('click'); g.openSettings('PAUSED'); });
      this.button(135, 366, 'Danger', 'HOME', 'p_home', function () { U.Audio.sfx('click'); g.goMenu(); });
    },

    drawResults: function (g, victory) {
      this.dim(0.6);
      this.panel(135, 242);
      this.label(victory ? 'VICTORY' : 'DEFEAT', 135, 112);
      const sel = U.CHARS[g.selectedIndex] || U.CHARS[0];
      U.drawRacerPreview(this.ctx, sel, 135, 200, 110, U.time || 0, victory ? 'Victory' : 'Defeat');

      const place = g.result && g.result.place ? U.ordinal(g.result.place) + ' PLACE' : '';
      if (place) this.text(place, 135, 262, 2, 'center');
      if (g.result && g.result.time != null) this.text('TIME ' + U.fmtTime(g.result.time), 135, 286, 1, 'center', 0.9);

      this.center('Collectibles/Coin', 100, 316, 26, 26);
      this.text('+' + (g.result ? g.result.reward : 0), 156, 306, 2, 'center');

      if (victory) {
        this.button(135, 366, 'Primary', 'NEXT', 'v_next', function () { U.Audio.sfx('click'); g.openRewards(); });
      } else {
        this.button(135, 366, 'Primary', 'RETRY', 'd_retry', function () { U.Audio.sfx('click'); g.startRace(); });
        this.iconButton('d_home', 236, 96, 'Home', 24, function () { U.Audio.sfx('click'); g.goMenu(); });
      }
    },

    drawRewards: function (g) {
      this.dim(0.6);
      this.panel(135, 242);
      this.label('REWARDS', 135, 112);
      this.center('UI/Icons/Gift', 135, 196, 96, 96);
      this.center('Collectibles/Coin', 100, 280, 30, 30);
      this.text('+' + (g.result ? g.result.reward : 0), 158, 270, 2, 'center');
      this.text('COINS ' + g.save.coins, 135, 306, 1, 'center', 0.9);
      this.button(135, 366, 'Primary', 'CLAIM', 'r_claim', function () { U.Audio.sfx('click'); g.claimRewards(); });
    },

    drawCountdown: function (g) {
      let key = null;
      if (g.countdown > 2) key = '3';
      else if (g.countdown > 1) key = '2';
      else if (g.countdown > 0) key = '1';
      else key = 'GO';
      const im = U.Assets.images['UI/Countdown/' + key];
      if (im) this.center('UI/Countdown/' + key, 135, 220, im.width, im.height);
      else this.text(key, 135, 190, 6, 'center');
    },

    drawHUD: function (g) {
      const ctx = this.ctx;
      const p = g.player;

      // Coins
      this.center('UI/Parts/Pill', 47, 24, 78, 28);
      this.center('Collectibles/Coin', 24, 24, 24, 24);
      this.text(p.coins, 38, 17, 1, 'left');

      // Timer
      this.center('UI/Parts/Pill', 127, 24, 78, 28);
      this.text(U.fmtTime(g.raceTime), 127, 13, 2, 'center');

      // Mic button
      this._walkingDrawMic(180, 24);
      this.hit('h_mic', 164, 8, 32, 32, function () { g.toggleMic(); });

      // Pause / leave
      if (g.mode === 'mp') {
        this.iconButton('h_leave', 236, 24, 'Home', 26, function () { U.Audio.sfx('click'); g.leaveMultiplayer(true); });
      } else {
        this.iconButton('h_pause', 236, 24, 'Pause', 26, function () { U.Audio.sfx('click'); g.pauseGame(); });
      }

      // Rank
      if (!g.mini) {
      const rank = g.playerRank();
      const racerCount = g.mode === 'mp' && g.mp ? g.mp.roster.length : U.CHARS.length;
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = '#120d2b';
      this.roundRect(6, 46, 52, 26, 8);
      ctx.fill();
      ctx.restore();
      this.text(rank + '/' + racerCount, 11, 48, 2, 'left');
      if (g.mode === 'mp' && g.mp) this.text(g.mp.code, 135, 48, 1, 'center', 0.45);

      }

      // Height track
      const ratio = g.climbRatio();
      this.center('UI/Parts/Track', 252, 240, 12, 288);
      const fillH = Math.round(288 * ratio);
      if (fillH > 1) this.center('UI/Parts/ProgressFill', 252, 384 - fillH / 2, 6, fillH);
      this.center('UI/Parts/Handle', 252, 384 - fillH, 18, 18);
      this.center('UI/Icons/Flag', 252, 82, 24, 24);

      // Active power-up chips
      const act = U.Power.activeList(p).slice(0, 3);
      for (let i = 0; i < act.length; i++) {
        const y = 88 + i * 32;
        const def = U.POWERUPS[act[i].type];
        this.center('UI/Parts/Slot', 22, y, 28, 28);
        if (def) this.center('PowerUps/' + def.icon, 22, y, 22, 22);
        const dur = def ? def.dur : 1;
        const frac = dur > 0 ? U.clamp(act[i].t / dur, 0, 1) : 1;
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#1a1338';
        this.roundRect(9, y + 15, 26, 3, 1.5); ctx.fill();
        ctx.fillStyle = def ? def.color : C.white;
        this.roundRect(9, y + 15, 26 * frac, 3, 1.5); ctx.fill();
        ctx.restore();
      }

      // Mic level meter
      if (U.Mic.enabled) {
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#1a1338';
        this.roundRect(167, 40, 26, 4, 2); ctx.fill();
        ctx.fillStyle = g.mode === 'mp' ? (U.Voice.muted ? C.red : C.green) : (U.Mic.cooldown > 0 ? C.yellow : C.cyan);
        const mx = U.clamp(U.Mic.level / 0.4, 0, 1);
        this.roundRect(167, 40, 26 * mx, 4, 2); ctx.fill();
        if (g.mode !== 'mp') {
          ctx.fillStyle = C.white;
          const tx = 167 + 26 * U.clamp(U.Mic.threshold / 0.4, 0, 1);
          ctx.fillRect(tx, 39, 1, 6);
        }
        ctx.restore();
      }

      // Touch controls (only while racing)
      if (U.Game && U.Game.state === 'PLAYING') this._drawTouchControls();
      else this.playRects = null;
    },

    _walkingDrawMic: function (cx, cy) {
      const ctx = this.ctx;
      const isMP = U.Game && U.Game.mode === 'mp';
      const on = U.Mic.enabled && (!isMP || U.Mic.voice);
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = on ? '#1c5b45' : '#1a1338';
      this.roundRect(cx - 16, cy - 16, 32, 32, 8);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = on ? C.green : C.white;
      ctx.fillStyle = on ? C.green : C.white;
      ctx.lineWidth = 2;
      // capsule
      this.roundRect(cx - 3, cy - 9, 6, 11, 3);
      ctx.stroke();
      // stand
      ctx.beginPath();
      ctx.arc(cx, cy + 1, 7, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy + 8);
      ctx.lineTo(cx, cy + 11);
      ctx.stroke();
      ctx.restore();
      if (U.Mic.enabled && U.Mic.cooldown > 0 && !isMP) {
        ctx.save();
        ctx.globalAlpha = 0.8;
        ctx.strokeStyle = C.yellow;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 15, -Math.PI / 2, -Math.PI / 2 + (1 - U.Mic.cooldown / 1.1) * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (isMP && U.Voice.muted) {
        ctx.save();
        ctx.strokeStyle = C.red;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy + 9);
        ctx.lineTo(cx + 9, cy - 9);
        ctx.stroke();
        ctx.restore();
      }
    },

    _drawTouchControls: function () {
      const ctx = this.ctx;
      const mirrored = !!(U.Game && U.Game.save && U.Game.save.settings.leftHanded);
      const left = { x: mirrored ? 138 : 12, y: 414, w: 58, h: 56 };
      const right = { x: mirrored ? 200 : 74, y: 414, w: 58, h: 56 };
      const jump = { x: mirrored ? 6 : 200, y: 406, w: 64, h: 64 };
      this.playRects = { left: left, right: right, jump: jump };

      function pad(rect) {
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = '#120d2b';
        this.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
        ctx.fill();
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = '#fffdf1';
        ctx.lineWidth = 2;
        this.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
        ctx.stroke();
        ctx.restore();
      }
      pad.call(this, left);
      pad.call(this, right);
      this.center('UI/Icons/Back', left.x + left.w / 2, 442, 28, 28);
      this.center('UI/Icons/Next', right.x + right.w / 2, 442, 28, 28);

      // Jump button (up chevron)
      const jumpX = jump.x + jump.w / 2;
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#120d2b';
      ctx.beginPath();
      ctx.arc(jumpX, 438, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = '#fffdf1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(jumpX, 438, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = C.white;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(jumpX - 10, 444);
      ctx.lineTo(jumpX, 432);
      ctx.lineTo(jumpX + 10, 444);
      ctx.stroke();
      ctx.restore();
    },

    drawToast: function () {
      if (this.toast.t <= 0) return;
      const ctx = this.ctx;
      const a = Math.min(1, this.toast.t * 2);
      const w = Math.min(250, this.textWidth(this.toast.msg, 1) + 28);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = '#1a1338';
      this.roundRect(135 - w / 2, 448, w, 22, 8);
      ctx.fill();
      ctx.strokeStyle = '#fffdf1';
      ctx.globalAlpha = a * 0.5;
      this.roundRect(135 - w / 2, 448, w, 22, 8);
      ctx.stroke();
      ctx.restore();
      this.text(this.toast.msg, 135, 453, 1, 'center', a);
    }
  };

})(window.UTT = window.UTT || {});
