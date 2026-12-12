/* Up to Top - game state machine, race orchestration, persistence and rendering. */
(function (U) {
  'use strict';

  const CFG = U.CFG;

  function defaultUpgrades() {
    const out = {};
    for (let i = 0; i < U.POWERUP_LIST.length; i++) out[U.POWERUP_LIST[i]] = 0;
    return out;
  }

  const DEFAULT_SAVE = {
    coins: 250,
    selected: 'OrangeSlime',
    upgrades: defaultUpgrades(),
    best: {},
    settings: { music: true, sfx: true, vibrate: true, micSensitivity: 0.5, screenShake: true, leftHanded: false }
  };

  U.Game = {
    state: 'LOADING',
    prevState: 'MENU',
    loadingProgress: 0,

    camera: null,
    platforms: [],
    pickups: [],
    player: null,
    opponents: [],
    racers: [],

    raceTime: 0,
    countdown: 0,
    _lastCount: 4,
    endTimer: 0,
    defeatTimer: null,
    result: null,
    rewardApplied: false,
    fade: 0,

    selectedIndex: 0,
    shopIndex: 0,
    settingsPage: 0,
    coinCombo: 0,
    comboUntil: 0,
    save: null,

    mode: 'solo',
    charSelectMode: 'solo',
    soloVariant: 'race',
    mini: null,
    mp: null,
    mpRoster: [],
    mpLobbies: [],
    mpBusy: false,
    mpStatus: '',
    _mpListTimer: 0,

    input: { left: false, right: false, jump: false },

    // ---- lifecycle ---------------------------------------------------------
    init: function () {
      const self = this;
      this.loadSave();
      this.camera = new U.Camera();
      this.selectedIndex = Math.max(0, U.CHARS.indexOf(this.save.selected));
      if (U.Net) {
        U.Net.onRoster = function (roster) { self.onMPRoster(roster); };
        U.Net.onMessage = function (type, data, from) { self.onMPMessage(type, data, from); };
        U.Net.onClosed = function () { self.onMPClosed(); };
        U.Net.onStatus = function (msg, error) { self.onMPStatus(msg, error); };
      }
      if (U.RTC) {
        U.RTC.onState = function (id, msg) { self.onRemoteState(id, msg); };
        U.RTC.onControl = function (id, msg) { self.onRemoteControl(id, msg); };
        U.RTC.onPeer = function (id, state) {
          if (state === 'failed') U.UI.showToast('PLAYER CONNECTION FAILED');
        };
      }
      this.state = 'LOADING';
    },

    onLoaded: function () {
      this.applySettings();
      this.state = 'MENU';
      this.fade = 0.6;
    },

    loadSave: function () {
      let s = null;
      try { s = JSON.parse(localStorage.getItem('uptotop.save.v2')); } catch (e) { s = null; }
      if (!s) {
        try { s = JSON.parse(localStorage.getItem('uptotop.save.v1')); } catch (e) { s = null; }
      }
      if (!s || typeof s !== 'object') s = {};
      const def = JSON.parse(JSON.stringify(DEFAULT_SAVE));
      const upgrades = defaultUpgrades();
      const src = s.upgrades && typeof s.upgrades === 'object' ? s.upgrades : {};
      for (let i = 0; i < U.POWERUP_LIST.length; i++) {
        const n = U.POWERUP_LIST[i];
        const max = U.UPGRADES[n] ? U.UPGRADES[n].max : 0;
        upgrades[n] = U.clamp(Math.floor(Number(src[n]) || 0), 0, max);
      }
      this.save = {
        coins: typeof s.coins === 'number' ? s.coins : def.coins,
        selected: U.CHARS.indexOf(s.selected) !== -1 ? s.selected : def.selected,
        upgrades: upgrades,
        best: s.best && typeof s.best === 'object' ? s.best : {},
        settings: Object.assign({}, def.settings, s.settings || {})
      };
    },

    persist: function () {
      try { localStorage.setItem('uptotop.save.v2', JSON.stringify(this.save)); } catch (e) {}
    },

    applySettings: function () {
      U.Audio.setMusic(this.save.settings.music);
      U.Audio.setSfx(this.save.settings.sfx);
      U.Mic.setSensitivity(this.save.settings.micSensitivity);
    },

    // ---- navigation --------------------------------------------------------
    goMenu: function () {
      if (this.mode === 'mp' || this.state.indexOf('MP_') === 0) this.leaveMultiplayer(false);
      this.mode = 'solo';
      this.state = 'MENU';
      this.fade = 0.4;
      U.UI.toast.t = 0;
    },

    openCharacterSelect: function (mode) {
      this.charSelectMode = mode === 'mp' ? 'mp' : 'solo';
      this.state = 'CHARACTER_SELECT';
      this.fade = 0.35;
    },

    openShop: function () {
      this.shopIndex = 0;
      this.state = 'SHOP';
      this.fade = 0.35;
    },

    openLeaderboard: function () {
      this.state = 'LEADERBOARD';
      this.fade = 0.35;
    },

    openSettings: function (returnState) {
      this.prevState = returnState || 'MENU';
      this.settingsPage = 0;
      this.state = 'SETTINGS';
      this.fade = 0.3;
    },

    closeSettings: function () {
      this.state = this.prevState === 'PAUSED' ? 'PAUSED' : 'MENU';
      this.fade = 0.3;
    },

    selectCharacter: function (i) {
      const name = U.CHARS[i];
      if (!name) return;
      this.selectedIndex = i;
      this.save.selected = name;
      this.persist();
      U.Audio.sfx('click');
    },

    selectShopCard: function (i) {
      this.shopIndex = U.clamp(i, 0, U.POWERUP_LIST.length - 1);
      U.Audio.sfx('click');
    },

    buyUpgrade: function (i) {
      const name = U.POWERUP_LIST[i];
      if (!name) return;
      const def = U.UPGRADES[name];
      if (!def) return;
      const level = this.save.upgrades[name] || 0;
      if (level >= def.max) {
        U.Audio.sfx('deny');
        U.UI.showToast('MAX LEVEL');
        return;
      }
      const price = def.prices[level];
      if (this.save.coins >= price) {
        this.save.coins -= price;
        this.save.upgrades[name] = level + 1;
        this.persist();
        U.Audio.sfx('buy');
        U.UI.showToast('UPGRADED ' + (U.POWERUP_LABEL[name] || name));
      } else {
        U.Audio.sfx('deny');
        U.UI.showToast('NEED ' + (price - this.save.coins) + ' COINS');
      }
    },

    toggleMusic: function () {
      this.save.settings.music = !this.save.settings.music;
      U.Audio.setMusic(this.save.settings.music);
      this.persist();
      U.Audio.sfx('click');
    },

    toggleSfx: function () {
      this.save.settings.sfx = !this.save.settings.sfx;
      U.Audio.setSfx(this.save.settings.sfx);
      this.persist();
      U.Audio.sfx('click');
    },

    toggleVibrate: function () {
      this.save.settings.vibrate = !this.save.settings.vibrate;
      this.persist();
      U.Audio.sfx('click');
      if (this.save.settings.vibrate && navigator.vibrate) navigator.vibrate(20);
    },

    toggleScreenShake: function () {
      this.save.settings.screenShake = this.save.settings.screenShake === false;
      if (!this.save.settings.screenShake && this.camera) {
        this.camera.shakeT = 0; this.camera.shakeMag = 0; this.camera.sx = 0; this.camera.sy = 0;
      }
      this.persist(); U.Audio.sfx('click');
    },

    toggleLeftHanded: function () {
      this.save.settings.leftHanded = !this.save.settings.leftHanded;
      this.persist(); U.Audio.sfx('click');
    },

    collectCoin: function () {
      this.coinCombo = this.raceTime <= this.comboUntil ? this.coinCombo + 1 : 1;
      this.comboUntil = this.raceTime + 3;
      if (this.coinCombo % 3 === 0) {
        U.UI.showToast('COIN COMBO +2');
        return 3;
      }
      return 1;
    },

    toggleMic: function () {
      if (this.mode === 'mp') {
        this.toggleMPVoice();
        return;
      }
      if (U.Mic.enabled) {
        U.Mic.disable();
        this.save.settings.micEnabled = false;
        this.persist();
        U.UI.showToast('MIC OFF');
        U.Audio.sfx('click');
      } else {
        U.Audio.sfx('click');
        U.Mic.enable().then(function (ok) {
          if (ok) {
            U.Mic.setSensitivity(U.Game.save.settings.micSensitivity);
            U.Game.save.settings.micEnabled = true;
            U.UI.showToast('MIC READY');
          } else {
            U.UI.showToast(U.Mic.status === 'denied' ? 'MIC DENIED' : 'MIC UNAVAILABLE');
          }
        });
      }
    },

    setMicSensitivity: function (v) {
      this.save.settings.micSensitivity = v;
      U.Mic.setSensitivity(v);
      this.persist();
    },

    // ---- multiplayer --------------------------------------------------------
    onMPStatus: function (msg, error) {
      this.mpStatus = msg || '';
      if (error) U.UI.showToast(String(msg || 'ONLINE ERROR').toUpperCase());
    },

    openMPHome: async function () {
      if (!U.Net) {
        U.UI.showToast('ONLINE MODULE MISSING');
        return;
      }
      this.mode = 'mp';
      this.charSelectMode = 'mp';
      this.state = 'MP_HOME';
      this.fade = 0.35;
      this._mpListTimer = 8;
      this.mpStatus = 'CONNECTING';
      this.mpLobbies = [];
      const ok = await U.Net.init();
      if (!ok) {
        this.mpStatus = 'WEBRTC UNAVAILABLE';
        return;
      }
      this.mpStatus = 'DIRECT CONNECTION';
    },

    refreshMPLobbies: async function () {
      if (!U.Net || !U.Net.configured() || this.mpBusy) return;
      this.mpBusy = true;
      try {
        this.mpLobbies = await U.Net.listLobbies();
      } catch (e) {
        this.mpLobbies = [];
        this.mpStatus = 'COULD NOT LOAD LOBBIES';
      } finally {
        this.mpBusy = false;
      }
    },

    setMPName: function (name) {
      U.Net.setName(name);
      U.UI.showToast('NAME SAVED');
    },

    createMPLobby: function () {
      if (!U.Net.createRoom()) return;
      this.mode = 'mp';
      this.state = 'MP_LOBBY';
      this.mpRoster = U.Net.roster.slice();
      this.fade = 0.35;
    },

    joinMPLobby: function () {
      U.Net.openSetup(false);
    },

    startMPLobby: async function () {
      if (this.state !== 'MP_LOBBY') return;
      if (!U.Net.lobby || U.Net.lobby.host_id !== U.Net.userId) {
        U.UI.showToast('ONLY THE HOST CAN START');
        return;
      }
      if (this.mpRoster.length < 2) {
        U.UI.showToast('NEED AT LEAST 2 PLAYERS');
        return;
      }
      try {
        const seed = (Math.random() * 0x7fffffff) | 0;
        const payload = await U.Net.startLobby(seed);
        this.startMultiplayerRace(payload);
      } catch (e) {
        U.UI.showToast(String(e.message || 'START FAILED').toUpperCase());
      }
    },

    onMPRoster: function (roster) {
      this.mpRoster = roster || [];
      if (this.mp && this.state === 'PLAYING') {
        const ids = {};
        for (let i = 0; i < this.mpRoster.length; i++) ids[this.mpRoster[i].user_id] = true;
        this.mp.roster = this.mpRoster.slice();
        for (let i = this.racers.length - 1; i >= 0; i--) {
          const r = this.racers[i];
          if (r.isRemote && !ids[r.id]) this.racers.splice(i, 1);
        }
      }
      if (U.RTC) U.RTC.ensureMesh(this.mpRoster);
      if (this.state === 'MP_LOBBY' && U.UI.toast.t <= 0) {
        this.mpStatus = 'IN LOBBY';
      }
    },

    onMPMessage: function (type, data, from) {
      if ((type === 'start' || type === 'results') &&
          (!U.Net.lobby || from !== U.Net.lobby.host_id)) return;
      if (type === 'start') {
        if (this.state !== 'MP_LOBBY' && this.state !== 'MP_RESULTS') return;
        this.startMultiplayerRace(data);
      } else if (type === 'stun') {
        const seconds = Number(data && data.seconds) || 2;
        if (from !== U.Net.userId && this.player) {
          this.player.applyStun(seconds);
          U.UI.showToast('STUNNED');
        }
        for (let i = 0; i < this.racers.length; i++) {
          const r = this.racers[i];
          if (r.isRemote && r.id !== from) r.applyStun(seconds);
        }
        U.Audio.sfx('stun');
      } else if (type === 'finish') {
        if (this.mp && U.Net.lobby && U.Net.lobby.host_id === U.Net.userId) {
          this.mp.finishes[from] = { time: Number(data && data.time) || this.raceTime, at: Date.now() };
          if (!this.mp.firstFinishAt) this.mp.firstFinishAt = Date.now();
        }
      } else if (type === 'results') {
        this.showMPResults(data && data.results);
      } else if (type === 'leave') {
        if (U.Net.lobby && U.Net.lobby.host_id === U.Net.userId) U.Net.refreshRoster(true).catch(function () {});
      }
    },

    onMPClosed: function () {
      this.leaveMultiplayer(false);
      this.state = 'MENU';
      U.UI.showToast('PLAYER DISCONNECTED');
    },

    onRemoteState: function (id, msg) {
      for (let i = 0; i < this.racers.length; i++) {
        const r = this.racers[i];
        if (r.isRemote && r.id === id) { r.applySnapshot(msg); return; }
      }
    },

    onRemoteControl: function (id, msg) {
      if (msg && msg.type === 'stun' && this.player) this.player.applyStun(Number(msg.seconds) || 2);
    },

    toggleMPVoice: function () {
      if (!U.Mic || !U.Mic.supported) {
        U.UI.showToast('MIC UNAVAILABLE');
        return;
      }
      if (U.Mic.enabled && U.Mic.voice) {
        U.Voice.setMuted(!U.Voice.muted);
        U.UI.showToast(U.Voice.muted ? 'MIC MUTED' : 'MIC ON');
        U.Audio.sfx('click');
        return;
      }
      U.Audio.sfx('click');
      U.Mic.enable({ voice: true }).then(function (ok) {
        if (ok) {
          U.Voice.ensureContext();
          U.Voice.setMuted(false);
          U.RTC.setMicStream(U.Mic.getStream());
          U.UI.showToast('MIC ON');
        } else {
          U.UI.showToast(U.Mic.status === 'denied' ? 'MIC DENIED' : 'MIC UNAVAILABLE');
        }
      });
    },

    leaveMultiplayer: function (goMenu) {
      if (U.Net) U.Net.leaveLobby();
      if (U.RTC) U.RTC.close();
      if (U.Voice) U.Voice.detachAll();
      if (U.Mic && U.Mic.voice) U.Mic.disable();
      this.mode = 'solo';
      this.mp = null;
      this.mpRoster = [];
      this.mpLobbies = [];
      this.mpStatus = '';
      if (goMenu) {
        this.state = 'MENU';
        this.fade = 0.4;
      }
    },

    // ---- race --------------------------------------------------------------
    startRace: function () {
      this.mode = 'solo';
      this.mp = null;
      const seed = (Math.random() * 0x7fffffff) | 0;
      this._beginRace({ seed: seed, startAt: 0 });
    },

    startMultiplayerRace: function (payload) {
      if (!payload || !Number.isFinite(payload.seed)) return;
      this.mode = 'mp';
      this.mp = {
        code: U.Net.lobby ? U.Net.lobby.code : '',
        hostId: payload.hostId || (U.Net.lobby ? U.Net.lobby.host_id : ''),
        selfId: U.Net.userId,
        roster: (payload.roster || []).slice(),
        seed: payload.seed,
        startAt: payload.startAt || (Date.now() + 3200),
        finishes: {},
        firstFinishAt: 0,
        resultsSent: false,
        results: null,
        snapshotT: 0
      };
      this._beginRace({ seed: payload.seed, startAt: this.mp.startAt, roster: this.mp.roster });
    },

    _beginRace: function (opts) {
      const roster = opts.roster && opts.roster.length ? opts.roster : null;
      const isMP = this.mode === 'mp' && !!roster;
      const lanes = [50, 95, 135, 175, 220, 250];
      let chosen = U.CHARS[this.selectedIndex] || 'OrangeSlime';
      let selfIdx = 0;

      U.Platforms.generate(opts.seed);
      this.platforms = U.Platforms.list;

      if (isMP) {
        for (let i = 0; i < roster.length; i++) {
          if (roster[i].user_id === U.Net.userId) { selfIdx = i; chosen = roster[i].character || chosen; break; }
        }
      }

      const player = new U.Racer(chosen, lanes[selfIdx] || 135);
      player.isPlayer = true;
      if (isMP) {
        const own = roster.find(function (p) { return p.user_id === U.Net.userId; });
        player.name = own ? own.name : U.Net.playerName;
      }
      this.player = player;
      this.opponents = [];
      this.racers = [player];
      player.resetForRace(lanes[selfIdx] || 135);

      if (isMP) {
        for (let i = 0; i < roster.length; i++) {
          if (roster[i].user_id === U.Net.userId) continue;
          const remote = new U.RemoteRacer(roster[i].character || 'OrangeSlime', lanes[i] || 135, roster[i].user_id);
          remote.name = roster[i].name || 'RACER';
          remote.resetForRace(lanes[i] || 135);
          this.racers.push(remote);
        }
        this.mpRoster = roster;
        U.RTC.ensureMesh(roster);
        U.RTC.setMicStream(U.Mic.voice && U.Mic.enabled ? U.Mic.getStream() : null);
      } else if (this.soloVariant === 'race' || !this.soloVariant) {
        const others = U.CHARS.filter(function (c) { return c !== chosen; });
        const aiLanes = [50, 95, 180, 222, 250];
        const baseSkills = [0.6, 0.55, 0.68, 0.73, 0.5];
        const rng = U.mulberry32((opts.seed ^ 0x9e3779b9) >>> 0);
        for (let i = 0; i < others.length; i++) {
          const skill = baseSkills[i % baseSkills.length] + rng() * 0.06;
          const o = new U.Opponent(others[i], aiLanes[i], { skill: skill, seed: (opts.seed + i * 7919) >>> 0 });
          o.reset(aiLanes[i]);
          this.opponents.push(o);
          this.racers.push(o.racer);
        }
      }

      this.mini = null;
      if (!isMP && this.soloVariant && this.soloVariant !== 'race') U.MiniModes.start(this);
      this.camera.reset();
      this.raceTime = 0;
      this.coinCombo = 0;
      this.comboUntil = 0;
      this.countdown = isMP ? Math.max(0.05, ((opts.startAt || Date.now()) - Date.now()) / 1000) : 3.0;
      this._lastCount = 4;
      this.endTimer = 0;
      this.defeatTimer = null;
      this.result = null;
      this.rewardApplied = false;
      this._pauseFrom = null;
      this.input.left = false;
      this.input.right = false;
      this.input.jump = false;
      U.VFX.clear();
      U.UI.toast.t = 0;
      this.updateRanks();
      this.state = 'COUNTDOWN';
      this.fade = 0.5;
    },

    pauseGame: function () {
      if (this.mode === 'mp') return;
      if (this.state === 'PLAYING' || this.state === 'COUNTDOWN') {
        this._pauseFrom = this.state;
        this.state = 'PAUSED';
      }
    },

    resumeGame: function () {
      if (this.state === 'PAUSED') {
        this.state = this._pauseFrom === 'COUNTDOWN' ? 'COUNTDOWN' : 'PLAYING';
        this._pauseFrom = null;
      }
    },

    onPlayerFinish: function () {
      const me = this.player;
      if (this.mode === 'mp' && this.mp) {
        const id = U.Net.userId;
        this.mp.finishes[id] = { time: this.raceTime, at: Date.now() };
        if (!this.mp.firstFinishAt) this.mp.firstFinishAt = Date.now();
        this.player.rank = 1 + this.racers.filter(function (r) { return r !== me && r.finished; }).length;
        U.Net.broadcast('finish', { time: this.raceTime });
        U.UI.showToast('FINISHED');
        U.Audio.sfx('win');
        U.VFX.spawn('VictoryConfetti', this.player.x, this.player.y - 40, { scale: 1.6 });
        if (this.camera) this.camera.shake(3);
        return;
      }
      const place = 1 + this.racers.filter(function (r) { return r !== me && r.finished; }).length;
      this.player.rank = place;
      const reward = 50 + this.player.coins * 4 + (place === 1 ? 200 : place === 2 ? 150 : place === 3 ? 100 : 60);
      this.result = { place: place, time: this.raceTime, coins: this.player.coins, win: place === 1, reward: reward };
      this.endTimer = 1.4;
      U.Audio.sfx('win');
      U.VFX.spawn('VictoryConfetti', this.player.x, this.player.y - 40, { scale: 1.6 });
      if (this.camera) this.camera.shake(3);
      if (this.save.settings.vibrate && navigator.vibrate) navigator.vibrate([30, 40, 30]);
    },

    hostMPTick: function () {
      if (this.mode !== 'mp' || !this.mp || !U.Net.lobby) return;
      if (U.Net.lobby.host_id !== U.Net.userId || this.mp.resultsSent) return;
      const total = this.mp.roster.length;
      const finished = Object.keys(this.mp.finishes).length;
      const grace = this.mp.firstFinishAt && (Date.now() - this.mp.firstFinishAt > 15000);
      if (finished >= total || grace || this.raceTime > 240) this.finishMP();
    },

    finishMP: function () {
      if (!this.mp || this.mp.resultsSent) return;
      this.mp.resultsSent = true;
      const rows = [];
      for (let i = 0; i < this.mp.roster.length; i++) {
        const p = this.mp.roster[i];
        const f = this.mp.finishes[p.user_id];
        let racer = null;
        for (let j = 0; j < this.racers.length; j++) {
          if (this.racers[j].isPlayer && p.user_id === U.Net.userId) racer = this.racers[j];
          else if (this.racers[j].isRemote && this.racers[j].id === p.user_id) racer = this.racers[j];
        }
        rows.push({
          id: p.user_id,
          name: p.name || 'RACER',
          character: p.character || 'OrangeSlime',
          time: f ? f.time : null,
          finished: !!f,
          maxClimb: racer ? racer.maxClimb : 0
        });
      }
      rows.sort(function (a, b) {
        if (a.finished && b.finished) return a.time - b.time;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.maxClimb - a.maxClimb;
      });
      for (let i = 0; i < rows.length; i++) rows[i].place = i + 1;
      this.mp.results = rows;
      U.Net.broadcast('results', { results: rows });
      this.showMPResults(rows);
    },

    showMPResults: function (results) {
      if (!results || !results.length) return;
      if (this.mp) this.mp.results = results;
      let mine = null;
      for (let i = 0; i < results.length; i++) {
        if (results[i].id === U.Net.userId) { mine = results[i]; break; }
      }
      if (!mine) mine = results[results.length - 1];
      const place = mine.place || results.length;
      const reward = 60 + this.player.coins * 3 + (place === 1 ? 200 : place === 2 ? 150 : place === 3 ? 100 : 60);
      this.result = { place: place, time: mine.time || this.raceTime, coins: this.player.coins, win: place === 1, reward: reward };
      this.player.rank = place;
      this.grantReward();
      this.state = 'MP_RESULTS';
      this.fade = 0.5;
      U.UI.toast.t = 0;
      if (place === 1) {
        U.Audio.sfx('win');
        this.player.setAnim('Victory');
      } else {
        U.Audio.sfx('lose');
        this.player.setAnim('Defeat');
      }
    },

    rematchMP: async function () {
      if (!U.Net.lobby || U.Net.lobby.host_id !== U.Net.userId) {
        U.UI.showToast('ONLY THE HOST CAN REMATCH');
        return;
      }
      if (this.mpRoster.length < 2) {
        U.UI.showToast('NEED AT LEAST 2 PLAYERS');
        return;
      }
      try {
        const seed = (Math.random() * 0x7fffffff) | 0;
        const payload = await U.Net.startLobby(seed);
        this.startMultiplayerRace(payload);
      } catch (e) {
        U.UI.showToast(String(e.message || 'REMATCH FAILED').toUpperCase());
      }
    },

    toVictory: function () {
      const name = U.CHARS[this.selectedIndex];
      const t = this.player.finishTime || this.raceTime;
      if (!this.mini && (!this.save.best[name] || t < this.save.best[name])) this.save.best[name] = t;
      this.grantReward();
      this.state = 'VICTORY';
      this.fade = 0.5;
      U.UI.toast.t = 0;
    },

    toDefeat: function () {
      if (!this.result) {
        const place = this.player.rank || 6;
        this.result = {
          place: place, time: this.raceTime, coins: this.player.coins, win: false,
          reward: 40 + this.player.coins * 3
        };
      }
      this.grantReward();
      this.state = 'DEFEAT';
      this.fade = 0.5;
      if (this.player) this.player.setAnim('Defeat');
      U.Audio.sfx('lose');
      U.UI.toast.t = 0;
    },

    grantReward: function () {
      if (this.rewardApplied || !this.result) return;
      this.rewardApplied = true;
      this.save.coins += this.result.reward;
      this.persist();
    },

    openRewards: function () {
      this.state = 'REWARDS';
      this.fade = 0.4;
    },

    claimRewards: function () {
      this.goMenu();
    },

    updateRanks: function () {
      const arr = this.racers.slice();
      arr.sort(function (a, b) {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.maxClimb - a.maxClimb;
      });
      for (let i = 0; i < arr.length; i++) arr[i].rank = i + 1;
    },

    playerRank: function () {
      return this.player ? (this.player.rank || 1) : 1;
    },

    climbRatio: function () {
      if (!this.player) return 0;
      return U.clamp(this.player.maxClimb / (-CFG.finishY), 0, 1);
    },

    // ---- update ------------------------------------------------------------
    update: function (dt) {
      if (this.fade > 0) this.fade = Math.max(0, this.fade - dt * 1.6);
      U.UI.updateToast(dt);
      const micHit = U.Mic.update(dt);
      if (U.Voice) U.Voice.update(dt);
      if (this.state === 'MP_HOME') {
        this._mpListTimer -= dt;
        if (this._mpListTimer <= 0) {
          this._mpListTimer = 8;
          this.refreshMPLobbies();
        }
      }

      switch (this.state) {
        case 'COUNTDOWN': this.updateCountdown(dt); break;
        case 'PLAYING': this.updateRace(dt, micHit); break;
        case 'VICTORY':
        case 'DEFEAT':
        case 'MP_RESULTS':
        case 'REWARDS':
        case 'PAUSED':
          U.VFX.update(dt);
          if (this.camera) this.camera.update(0, this.player || { y: 0, maxClimb: 0 });
          break;
        default:
          break;
      }
    },

    updateCountdown: function (dt) {
      if (this.mode === 'mp' && this.mp) this.countdown = Math.max(0, (this.mp.startAt - Date.now()) / 1000);
      else this.countdown -= dt;
      for (let i = 0; i < this.racers.length; i++) this.racers[i].animT += dt;

      const c = Math.ceil(this.countdown);
      if (c > 0 && c < this._lastCount) {
        this._lastCount = c;
        U.Audio.sfx('count');
        if (this.save.settings.vibrate && navigator.vibrate) navigator.vibrate(8);
      }
      if (this.countdown <= 0) {
        this.state = 'PLAYING';
        this.raceTime = 0;
        U.Audio.sfx('go');
      }
    },

    updateRace: function (dt, micHit) {
      this.raceTime += dt;
      U.Platforms.update(dt);
      this.camera.update(dt, this.player);

      if (this.mini) { U.MiniModes.update(this, dt, micHit); return; }

      if (this.mode === 'mp') {
        for (let i = 0; i < this.racers.length; i++) {
          if (this.racers[i].isRemote) this.racers[i].update(dt);
        }
        if (!this.player.finished) {
          const inp = { left: this.input.left, right: this.input.right, jumpPressed: this.input.jump };
          this.input.jump = false;
          this.player.update(dt, inp);
          this.checkHazards();
          this.updatePickups();
          this.checkFalls();
          this.checkFinish();
        } else {
          this.input.jump = false;
        }
        this.updateRanks();
        U.VFX.update(dt);
        this.mp.snapshotT -= dt;
        if (this.mp.snapshotT <= 0) {
          this.mp.snapshotT = 0.08;
          this.sendMPSnapshot();
        }
        this.hostMPTick();
        return;
      }

      if (this.player.finished) {
        this.endTimer -= dt;
        U.VFX.update(dt);
        if (this.endTimer <= 0) this.toVictory();
        return;
      }

      const inp = { left: this.input.left, right: this.input.right, jumpPressed: this.input.jump };
      this.input.jump = false;
      this.player.update(dt, inp);

      for (let i = 0; i < this.opponents.length; i++) this.opponents[i].update(dt);

      if (micHit) {
        if (this.player.voiceBoost()) U.Audio.sfx('power');
      }

      this.checkHazards();
      this.updatePickups();
      this.checkFalls();
      this.checkFinish();
      this.updateRanks();

      U.VFX.update(dt);

      if (!this.player.finished) {
        let allAi = this.opponents.length > 0;
        for (let i = 0; i < this.opponents.length; i++) {
          if (!this.opponents[i].racer.finished) { allAi = false; break; }
        }
        if (allAi) {
          if (this.defeatTimer == null) this.defeatTimer = 6;
          this.defeatTimer -= dt;
          if (this.defeatTimer <= 0) this.toDefeat();
        }
        if (this.raceTime > 240) this.toDefeat();
      }
    },

    sendMPSnapshot: function () {
      if (!U.RTC || !this.player) return;
      U.RTC.sendState({
        x: this.player.x,
        y: this.player.y,
        anim: this.player.anim,
        facing: this.player.facing,
        maxClimb: this.player.maxClimb,
        finished: this.player.finished,
        finishTime: this.player.finishTime
      });
    },

    stunOpponents: function (racer, seconds) {
      if (this.mode !== 'mp') {
        for (let i = 0; i < this.racers.length; i++) {
          const r = this.racers[i];
          if (r !== racer && !r.finished) r.applyStun(seconds);
        }
        return;
      }
      for (let i = 0; i < this.racers.length; i++) {
        const r = this.racers[i];
        if (r !== racer && r.isRemote && !r.finished) r.applyStun(seconds);
      }
      U.Net.broadcast('stun', { seconds: seconds });
    },

    checkHazards: function () {
      for (let i = 0; i < this.racers.length; i++) {
        const r = this.racers[i];
        if (r.finished || r.isRemote) continue;
        const h = U.Platforms.hazardHit(r);
        if (h) r.hit();
      }
    },

    updatePickups: function () {
      const list = U.Platforms.pickups;
      for (let i = 0; i < list.length; i++) {
        const pk = list[i];
        if (pk.taken) continue;

        // Magnet attraction
        if (pk.kind === 'coin') {
          for (let j = 0; j < this.racers.length; j++) {
            const r = this.racers[j];
            if (r.isRemote) continue;
            if ((r.effects.CoinMagnet || 0) <= 0) continue;
            const dx = r.x - pk.x;
            const dy = (r.y - 22) - pk.y;
            const d2 = dx * dx + dy * dy;
            const rad = U.Power.magnetRadius();
            if (d2 < rad * rad && d2 > 1) {
              const d = Math.sqrt(d2);
              pk.x += (dx / d) * 140 * (1 / 60);
              pk.y += (dy / d) * 140 * (1 / 60);
            }
          }
        }

        for (let j = 0; j < this.racers.length; j++) {
          const r = this.racers[j];
          if (r.finished || r.isRemote) continue;
          const dx = pk.x - r.x;
          const dy = pk.y - (r.y - 22);
          const rad = pk.radius + 15;
          if (dx * dx + dy * dy < rad * rad) {
            pk.taken = true;
            if (pk.kind === 'special' || pk.kind === 'chest') {
              r.coins += pk.kind === 'chest' ? 3 : 1;
              pk.openedAt = this.raceTime;
              if (this.mini) this.mini.effects.push({ x: pk.x, y: pk.y, at: this.raceTime });
              U.Audio.sfx('coin');
            } else if (pk.kind === 'coin') {
              r.coins += r.isPlayer ? this.collectCoin() : 1;
              U.VFX.spawn('CollectibleSparkles', pk.x, pk.y, { scale: 0.7 });
              if (r.isPlayer) U.Audio.sfx('coin');
            } else if (pk.kind === 'star') {
              r.stars++;
              r.coins += 5;
              if (r.isPlayer && this.coinCombo > 0 && this.raceTime <= this.comboUntil) {
                this.comboUntil += 4;
                U.UI.showToast('COMBO TIME +4');
              }
              U.VFX.spawn('CollectibleSparkles', pk.x, pk.y, { scale: 1.0 });
              if (r.isPlayer) U.Audio.sfx('star');
            } else if (pk.kind === 'power') {
              U.Power.apply(r, pk.power);
              if (r.isPlayer) U.Audio.sfx('power');
            }
            break;
          }
        }
      }
    },

    checkFalls: function () {
      const bottom = this.camera.y + CFG.H + 70;
      for (let i = 0; i < this.racers.length; i++) {
        const r = this.racers[i];
        if (r.finished || r.isRemote) continue;
        if (r.y > bottom) {
          if (r.isPlayer) this.respawnPlayer();
          else this.respawnAI(r);
        }
      }
    },

    respawnPlayer: function () {
      this.coinCombo = 0;
      this.comboUntil = 0;
      const p = this.player;
      const ls = p.lastSafe || { x: 135, y: 0 };
      p.x = U.clamp(ls.x, 20, CFG.W - 20);
      p.y = ls.y - 2;
      p.vx = 0;
      p.vy = 0;
      p.stun = 0.35;
      p.invuln = 1.3;
      p.bounceTimer = 0;
      p.groundPlat = null;
      p.onGround = true;
      p.setAnim('Collision');
      U.VFX.spawn('LandingDust', p.x, p.y, { scale: 0.9 });
      if (p.y > this.camera.y + CFG.H * 0.8) {
        this.camera.y = Math.min(this.camera.y, p.y - CFG.H * 0.72);
      }
      U.UI.showToast('CAUGHT UP');
    },

    respawnAI: function (r) {
      const baseY = U.clamp(this.player.y + 140, CFG.finishY, 0);
      let best = null;
      let bd = 1e9;
      for (let i = 0; i < this.platforms.length; i++) {
        const p = this.platforms[i];
        if (!U.Platforms.isSolid(p)) continue;
        if (p.y < baseY - 30 || p.y > baseY + 320) continue;
        const d = Math.abs(p.y - baseY);
        if (d < bd) { bd = d; best = p; }
      }
      if (best) {
        r.x = best.x + best.w / 2;
        r.y = best.y;
        r.groundPlat = best;
      } else {
        r.x = U.rand(30, CFG.W - 30);
        r.y = baseY;
      }
      r.vx = 0;
      r.vy = 0;
      r.stun = 0.3;
      r.invuln = 1.3;
      r.bounceTimer = 0;
      r.onGround = true;
      for (let i = 0; i < this.opponents.length; i++) {
        if (this.opponents[i].racer === r) { this.opponents[i].target = null; this.opponents[i].think = 0; }
      }
    },

    checkFinish: function () {
      for (let i = 0; i < this.racers.length; i++) {
        const r = this.racers[i];
        if (r.finished || r.isRemote) continue;
        if (r.y <= CFG.finishY + 4) {
          r.finished = true;
          r.finishTime = this.raceTime;
          r.vx = 0;
          r.vy = 0;
          r.onGround = true;
          r.setAnim('Victory');
          if (r.isPlayer) this.onPlayerFinish();
        }
      }
    },

    // ---- render ------------------------------------------------------------
    renderLoading: function (ctx) {
      const time = U.time || 0;
      ctx.save();
      ctx.fillStyle = '#91d5e4';
      ctx.fillRect(0, 0, CFG.W, CFG.H);

      // Use exactly the same parallax renderer and speed as the main menu.
      // Until its sky has decoded, retain a simple animated fallback.
      if (U.ENVSCALE && U.ENVSCALE.CloudyHills && U.ENVSCALE.CloudyHills.Sky && U.UI) {
        const previous = U.UI.ctx;
        U.UI.ctx = ctx;
        U.UI.backdrop('CloudyHills', 12);
        U.UI.ctx = previous;
      } else {
        ctx.fillStyle = '#c9eef0';
        for (let i = 0; i < 6; i++) {
          const x = Math.floor(((i * 83 + time * (8 + (i % 2) * 4)) % 360) - 45);
          const y = 35 + (i % 3) * 92;
          ctx.fillRect(x, y + 8, 40, 8);
          ctx.fillRect(x + 8, y + 3, 24, 11);
          ctx.fillRect(x + 14, y, 12, 6);
        }
      }
      // The title floats while loading, even if the logo image is still loading.
      const bob = Math.round(Math.sin(time * 3) * 4);
      const earlyLogo = typeof document !== 'undefined' && document.getElementById('loading-logo');
      const logo = earlyLogo && earlyLogo.complete && earlyLogo.naturalWidth ? earlyLogo : (U.Assets && U.Assets.images['UI/Logo']);
      if (logo) ctx.drawImage(logo, 21, 125 + bob, 228, 44);
      else {
        ctx.fillStyle = '#302656';
        ctx.font = 'bold 26px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('UP TO TOP', 135, 158 + bob);
      }
      ctx.fillStyle = '#302656';
      ctx.fillRect(36, 273, 198, 45);
      ctx.fillStyle = '#8d80b4';
      ctx.fillRect(39, 276, 192, 39);
      ctx.fillStyle = '#302656';
      ctx.fillRect(48, 286, 174, 12);
      ctx.fillStyle = '#a7e3bd';
      ctx.fillRect(50, 288, Math.round(170 * U.clamp(this.loadingProgress, 0, 1)), 8);
      ctx.fillStyle = '#fffdf1';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('LOADING ' + Math.round(this.loadingProgress * 100) + '%', 135, 310);
      ctx.restore();
    },

    renderWorld: function (ctx) {
      const cam = this.camera;
      ctx.fillStyle = '#10102a';
      ctx.fillRect(0, 0, CFG.W, CFG.H);

      const f = this.climbRatio();
      let idx = 0;
      for (let i = 0; i < U.BIOMES.length; i++) if (f >= U.BIOMES[i].at) idx = i;
      const d = -(cam.y) + 200;

      let a = 1;
      if (idx < U.BIOMES.length - 1) {
        const nb = U.BIOMES[idx + 1];
        const band = 0.05;
        if (f > nb.at - band) {
          const t = (f - (nb.at - band)) / band;
          U.Env.draw(ctx, nb.name, d, t);
          a = 1 - t;
        }
      }
      if (!this.mini || !U.MiniModes.drawBackground(ctx, this)) {
        U.Env.draw(ctx, U.BIOMES[idx].name, d, a);
        U.Env.drawSkyDecor(ctx, U.BIOMES[idx].name, d, U.time || 0);
      }

      ctx.save();
      ctx.translate(Math.round(cam.sx), Math.round(cam.sy));
      U.Platforms.draw(ctx, cam.y, U.time || 0);

      const arr = this.racers.slice().sort(function (a, b) { return a.y - b.y; });
      for (let i = 0; i < arr.length; i++) arr[i].draw(ctx, cam.y);
      if (this.mode === 'mp') {
        for (let i = 0; i < arr.length; i++) {
          const r = arr[i];
          if (r.name) U.UI.drawPlayerName(ctx, r.name, r.x, r.y - cam.y - 64);
        }
      }

      U.VFX.draw(ctx, cam.y);
      if (this.mini) U.MiniModes.drawWorld(ctx, this, cam.y, U.time || 0);
      ctx.restore();
    },

    render: function (ctx) {
      if (this.state === 'LOADING') { this.renderLoading(ctx); return; }

      const worldStates = { PLAYING: 1, COUNTDOWN: 1, PAUSED: 1, VICTORY: 1, DEFEAT: 1, MP_RESULTS: 1, REWARDS: 1 };
      if (worldStates[this.state]) this.renderWorld(ctx);

      U.UI.begin(ctx);

      switch (this.state) {
        case 'MENU': U.UI.drawMainMenu(this); break;
        case 'CHARACTER_SELECT': U.UI.drawCharacterSelect(this); break;
        case 'MODE_SELECT': U.UI.drawModeSelect(this); break;
        case 'SHOP': U.UI.drawShop(this); break;
        case 'SETTINGS': U.UI.drawSettings(this); break;
        case 'LEADERBOARD': U.UI.drawLeaderboard(this); break;
        case 'MP_HOME': U.UI.drawMPHome(this); break;
        case 'MP_LOBBY': U.UI.drawMPLobby(this); break;
        case 'MP_RESULTS': U.UI.drawMPResults(this); break;
        case 'COUNTDOWN':
          U.UI.drawHUD(this);
          U.UI.drawCountdown(this);
          break;
        case 'PLAYING': U.UI.drawHUD(this); break;
        case 'PAUSED':
          U.UI.drawHUD(this);
          U.UI.drawPause(this);
          break;
        case 'VICTORY': U.UI.drawResults(this, true); break;
        case 'DEFEAT': U.UI.drawResults(this, false); break;
        case 'REWARDS': U.UI.drawRewards(this); break;
        default: break;
      }

      if (this.mini && (this.state === 'PLAYING' || this.state === 'COUNTDOWN')) U.MiniModes.drawHUD(U.UI, this);
      U.UI.drawToast();

      if (this.fade > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.fade);
        ctx.fillStyle = '#060510';
        ctx.fillRect(0, 0, CFG.W, CFG.H);
        ctx.restore();
      }
    }
  };

})(window.UTT = window.UTT || {});
