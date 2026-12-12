/* Up to Top - bootstrap, responsive canvas, input handling and the game loop. */
(function (U) {
  'use strict';

  const CFG = U.CFG;
  const canvas = document.getElementById('game');
  const stage = document.getElementById('stage');
  const ctx = canvas.getContext('2d');

  U.time = 0;

  const connectDialog = document.getElementById('connect-dialog');
  connectDialog.addEventListener('keydown', function (event) { event.stopPropagation(); });

  const game = U.Game;
  game.init();

  const STEP = 1 / 60;

  let scaleX = 1;
  let scaleY = 1;
  let last = 0;
  let acc = 0;
  let audioStarted = false;

  let keyLeft = false;
  let keyRight = false;

  const pointers = new Map();

  // ---- responsive canvas ---------------------------------------------------
  function resize() {
    const r = stage.getBoundingClientRect();
    const cs = getComputedStyle(stage);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);

    let availW = r.width - padX;
    let availH = r.height - padY;
    if (!(availW > 0) || !(availH > 0)) {
      availW = window.innerWidth || CFG.W;
      availH = window.innerHeight || CFG.H;
    }

    const aspect = CFG.W / CFG.H;
    let w = availW;
    let h = w / aspect;
    if (h > availH) { h = availH; w = h * aspect; }
    if (w < 120) w = 120;
    if (h < 213) h = 213;

    w = Math.floor(w);
    h = Math.round(w / aspect);
    if (h > availH && availH > 213) {
      h = Math.floor(availH);
      w = Math.round(h * aspect);
    }

    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';

    const dpr = Math.min(window.devicePixelRatio || 1, CFG.DPR_CAP);
    const bw = Math.max(CFG.W, Math.round(w * dpr));
    const bh = Math.max(CFG.H, Math.round(h * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }

    scaleX = bw / CFG.W;
    scaleY = bh / CFG.H;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

  // ---- helpers -------------------------------------------------------------
  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width * CFG.W,
      y: (e.clientY - r.top) / r.height * CFG.H
    };
  }

  function inRect(p, r) {
    return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  function zoneAt(p) {
    const r = U.UI.playRects;
    if (!r) return null;
    if (inRect(p, r.left)) return 'left';
    if (inRect(p, r.right)) return 'right';
    if (inRect(p, r.jump)) return 'jump';
    return null;
  }

  function refreshMovement() {
    let left = false;
    let right = false;
    pointers.forEach(function (rec) {
      if (rec.kind !== 'play') return;
      if (rec.zone === 'left') left = true;
      else if (rec.zone === 'right') right = true;
    });
    game.input.left = keyLeft || left;
    game.input.right = keyRight || right;
  }

  function initAudio() {
    // A later gesture can unlock a voice context suspended by the browser.
    if (U.Voice) U.Voice.ensureContext();
    if (audioStarted) return;
    audioStarted = true;
    U.Audio.init();
    U.Audio.resume();
  }

  function confirm() {
    switch (game.state) {
      case 'MENU': U.Audio.sfx('click'); game.openCharacterSelect('solo'); break;
      case 'CHARACTER_SELECT':
        U.Audio.sfx('click');
        if (game.charSelectMode === 'mp') game.openMPHome(); else game.state = 'MODE_SELECT';
        break;
      case 'MODE_SELECT': game.startRace(); break;
      case 'MP_HOME': U.Audio.sfx('click'); game.createMPLobby(); break;
      case 'MP_LOBBY':
        if (U.Net.lobby && U.Net.lobby.host_id === U.Net.userId) { U.Audio.sfx('click'); game.startMPLobby(); }
        break;
      case 'MP_RESULTS':
        if (U.Net.lobby && U.Net.lobby.host_id === U.Net.userId) { U.Audio.sfx('click'); game.rematchMP(); }
        else { U.Audio.sfx('click'); game.leaveMultiplayer(true); }
        break;
      case 'SHOP': game.buyUpgrade(game.shopIndex); break;
      case 'LEADERBOARD': U.Audio.sfx('click'); game.goMenu(); break;
      case 'SETTINGS': U.Audio.sfx('click'); game.closeSettings(); break;
      case 'PAUSED': U.Audio.sfx('click'); game.resumeGame(); break;
      case 'VICTORY': U.Audio.sfx('click'); game.openRewards(); break;
      case 'DEFEAT': U.Audio.sfx('click'); game.startRace(); break;
      case 'REWARDS': U.Audio.sfx('click'); game.claimRewards(); break;
      default: break;
    }
  }

  function handlePauseKey() {
    switch (game.state) {
      case 'PLAYING':
      case 'COUNTDOWN': U.Audio.sfx('click'); game.pauseGame(); break;
      case 'PAUSED': U.Audio.sfx('click'); game.resumeGame(); break;
      case 'SETTINGS': U.Audio.sfx('click'); game.closeSettings(); break;
      case 'MP_HOME':
      case 'MP_LOBBY':
      case 'MP_RESULTS':
      case 'CHARACTER_SELECT':
      case 'MODE_SELECT':
      case 'SHOP':
      case 'LEADERBOARD':
        U.Audio.sfx('click');
        game.goMenu();
        break;
      default: break;
    }
  }

  function setSliderFromX(x) {
    const r = U.UI.sliderRect;
    if (!r) return;
    const x0 = r.x + 10;
    const w = r.w - 20;
    const v = U.clamp((x - x0) / w, 0, 1);
    game.save.settings.micSensitivity = v;
    U.Mic.setSensitivity(v);
  }

  // ---- pointer input -------------------------------------------------------
  function onPointerDown(e) {
    if (U.TextInput && U.TextInput.active) return;
    e.preventDefault();
    initAudio();
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    }
    const p = toLogical(e);
    const id = e.pointerId;

    if (game.state === 'PLAYING') {
      const uiHit = U.UI.hitAt(p.x, p.y);
      if (uiHit) {
        pointers.set(id, { kind: 'ui', id: uiHit.id, state: game.state });
        U.UI.pressedId = uiHit.id;
        return;
      }
      const zone = zoneAt(p);
      if (zone) {
        pointers.set(id, { kind: 'play', zone: zone, fired: zone === 'jump' });
        if (zone === 'jump') game.input.jump = true;
        refreshMovement();
        return;
      }
      return;
    }

    if (game.state === 'COUNTDOWN') {
      const uiHit = U.UI.hitAt(p.x, p.y);
      if (uiHit) {
        pointers.set(id, { kind: 'ui', id: uiHit.id, state: game.state });
        U.UI.pressedId = uiHit.id;
      }
      return;
    }

    if (game.state === 'SETTINGS' && inRect(p, U.UI.sliderRect)) {
      pointers.set(id, { kind: 'slider' });
      setSliderFromX(p.x);
      return;
    }

    const hit = U.UI.hitAt(p.x, p.y);
    pointers.set(id, { kind: 'ui', id: hit ? hit.id : null, state: game.state });
    U.UI.pressedId = hit ? hit.id : null;
  }

  function onPointerMove(e) {
    const rec = pointers.get(e.pointerId);
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
      const pos = toLogical(e);
      const hit = U.UI.hitAt(pos.x, pos.y);
      U.UI.hoverId = hit ? hit.id : null;
      canvas.style.cursor = hit ? 'pointer' : 'default';
    }
    if (!rec) return;

    if (rec.kind === 'slider') {
      setSliderFromX(toLogical(e).x);
      return;
    }

    if (rec.kind === 'play' && game.state === 'PLAYING') {
      const p = toLogical(e);
      const zone = zoneAt(p);
      if (zone === 'jump') {
        if (!rec.fired) {
          rec.fired = true;
          rec.zone = 'jump';
          game.input.jump = true;
        }
      } else {
        rec.zone = zone;
        rec.fired = false;
      }
      refreshMovement();
    }
  }

  function onPointerUp(e) {
    const rec = pointers.get(e.pointerId);
    if (!rec) return;
    pointers.delete(e.pointerId);

    if (rec.kind === 'slider') {
      let still = false;
      pointers.forEach(function (r) { if (r.kind === 'slider') still = true; });
      if (!still) {
        game.persist();
      }
      return;
    }

    if (rec.kind === 'ui') {
      if (U.UI.pressedId === rec.id) U.UI.pressedId = null;
      if (rec.id && game.state === rec.state) {
        const hit = U.UI.hitAt(toLogical(e).x, toLogical(e).y);
        if (hit && hit.id === rec.id) hit.fn();
      }
      return;
    }

    refreshMovement();
  }

  function onPointerCancel(e) {
    const rec = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (rec && rec.kind === 'slider') {
      game.persist();
    }
    U.UI.pressedId = null;
    refreshMovement();
  }

  canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
  canvas.addEventListener('pointermove', onPointerMove, { passive: false });
  canvas.addEventListener('pointerup', onPointerUp, { passive: false });
  canvas.addEventListener('pointercancel', onPointerCancel, { passive: false });
  canvas.addEventListener('pointerleave', function () { U.UI.hoverId = null; canvas.style.cursor = 'default'; });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  // ---- keyboard input ------------------------------------------------------
  function isMoveLeft(k) { return k === 'ArrowLeft' || k === 'a' || k === 'A'; }
  function isMoveRight(k) { return k === 'ArrowRight' || k === 'd' || k === 'D'; }

  function onKeyDown(e) {
    if (U.TextInput && U.TextInput.active) return;
    initAudio();
    const k = e.key;

    if (game.state === 'MODE_SELECT' && (isMoveLeft(k) || isMoveRight(k) || k === 'ArrowDown')) {
      const modes = ['race', 'lava', 'coins', 'survival'];
      const delta = isMoveLeft(k) ? -1 : 1;
      game.soloVariant = modes[(modes.indexOf(game.soloVariant) + delta + modes.length) % modes.length];
      e.preventDefault(); return;
    }
    if (isMoveLeft(k)) { keyLeft = true; refreshMovement(); e.preventDefault(); return; }
    if (isMoveRight(k)) { keyRight = true; refreshMovement(); e.preventDefault(); return; }

    if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') {
      e.preventDefault();
      if (game.state === 'PLAYING') {
        if (!e.repeat) game.input.jump = true;
      } else if (!e.repeat) {
        confirm();
      }
      return;
    }

    if (k === 'Enter') { e.preventDefault(); if (!e.repeat) confirm(); return; }
    if (k === 'Escape' || k === 'p' || k === 'P') { e.preventDefault(); if (!e.repeat) handlePauseKey(); return; }
    if (k === 'm' || k === 'M') { if (!e.repeat) game.toggleMusic(); return; }
  }

  function onKeyUp(e) {
    if (U.TextInput && U.TextInput.active) return;
    const k = e.key;
    if (isMoveLeft(k)) { keyLeft = false; refreshMovement(); }
    else if (isMoveRight(k)) { keyRight = false; refreshMovement(); }
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp, { passive: false });

  function clearInput() {
    keyLeft = false;
    keyRight = false;
    pointers.clear();
    game.input.left = false;
    game.input.right = false;
    game.input.jump = false;
    U.UI.pressedId = null;
    U.UI.hoverId = null;
  }

  window.addEventListener('blur', clearInput);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      clearInput();
      if (game.mode === 'solo' && (game.state === 'PLAYING' || game.state === 'COUNTDOWN')) game.pauseGame();
      if (game.mode === 'solo') U.Audio.suspend();
    } else {
      if (audioStarted) U.Audio.resume();
      last = performance.now();
      acc = 0;
    }
  });

  window.addEventListener('pagehide', function () {
    if (U.Net && U.Net.lobby) U.Net.leaveLobby();
    if (U.RTC) U.RTC.close();
    if (U.Voice) U.Voice.detachAll();
    U.Mic.disable();
    U.Audio.suspend();
  });

  // ---- loop ----------------------------------------------------------------
  function frame(now) {
    if (!last) last = now;
    let elapsed = (now - last) / 1000;
    last = now;
    if (!(elapsed > 0)) elapsed = 0;
    if (elapsed > 0.1) elapsed = 0.1;

    acc += elapsed;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      U.time += STEP;
      game.update(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps >= 5) acc = 0;

    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.imageSmoothingEnabled = false;
    game.render(ctx);

    requestAnimationFrame(frame);
  }

  // ---- boot ----------------------------------------------------------------
  resize();
  U.Assets.load(
    function (progress) { game.loadingProgress = progress; },
    function () { game.onLoaded(); }
  );
  last = performance.now();
  requestAnimationFrame(frame);

})(window.UTT = window.UTT || {});
