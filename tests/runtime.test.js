const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

function load(file, context) {
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  return context.window.UTT;
}

test('late microphone permission is stopped after leaving', async () => {
  let resolveMic;
  let stopped = false;
  class AudioContext {
    resume() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
  }
  const context = {
    window: { AudioContext },
    navigator: { mediaDevices: { getUserMedia: () => new Promise(r => { resolveMic = r; }) } },
    Uint8Array, Promise
  };
  const U = load('js/microphone.js', context);
  const request = U.Mic.enable({ voice: true });
  await new Promise(resolve => setImmediate(resolve));
  U.Mic.disable();
  resolveMic({ getTracks: () => [{ stop() { stopped = true; } }] });
  assert.equal(await request, false);
  assert.equal(stopped, true);
  assert.equal(U.Mic.enabled, false);
  assert.equal(U.Mic.status, 'off');
});

test('all script and stylesheet paths in the Pages entry point exist', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const paths = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(m => m[1]);
  assert.ok(paths.length > 0);
  for (const path of paths) assert.ok(fs.existsSync(path), `missing ${path}`);
});

test('all game image paths exist with the exact case used on Pages', () => {
  const sources = [];
  class Image { set src(value) { sources.push(value); } }
  const context = { window: {}, Image, console, Math, Uint8Array };
  load('js/config.js', context);
  const U = load('js/assets.js', context);
  U.Assets.load();
  assert.ok(sources.length > 0);
  assert.deepEqual(sources.filter(path => !fs.existsSync(path)), []);
});

test('two simulated browsers exchange codes, connect, start, and leave', async () => {
  const pcs = [];
  class Channel {
    constructor(label) { this.label = label; this.readyState = 'connecting'; }
    send(value) { if (this.other && this.other.onmessage) this.other.onmessage({ data: value }); }
  }
  class PeerConnection {
    constructor() { this.iceGatheringState = 'complete'; this.channels = []; pcs.push(this); }
    addTransceiver() { return { sender: { replaceTrack: async () => {} } }; }
    createDataChannel(label) { const c = new Channel(label); this.channels.push(c); return c; }
    async createOffer() { return { type: 'offer', sdp: 'offer-sdp' }; }
    async createAnswer() { return { type: 'answer', sdp: 'answer-sdp' }; }
    async setLocalDescription(desc) { this.localDescription = desc; }
    async setRemoteDescription(desc) { this.remoteDescription = desc; }
    close() { this.closed = true; }
  }
  function browser(name) {
    const elements = {};
    for (const id of ['connect-dialog','connect-title','connect-instruction','connect-output','connect-input','connect-action','connect-copy','connect-status','connect-cancel']) {
      elements[id] = { hidden: false, value: '', textContent: '', focus() {}, select() {} };
    }
    const context = { window: { RTCPeerConnection: PeerConnection }, RTCPeerConnection: PeerConnection,
      document: { getElementById: id => elements[id] }, navigator: {},
      localStorage: { getItem: () => name, setItem() {} }, Promise, Math, Date, setTimeout, clearTimeout, console };
    const U = load('js/net.js', context);
    load('js/rtc.js', context);
    U.CHARS = ['Slime']; U.Game = { selectedIndex: 0, state: 'MP_HOME' };
    U.UI = { showToast() {} }; U.Voice = { detach() {} };
    return { U, elements };
  }
  const host = browser('HOST'); const guest = browser('GUEST');
  await host.U.Net.init(); await guest.U.Net.init();
  host.U.Net.openSetup(true);
  await new Promise(resolve => setImmediate(resolve));
  const offer = host.elements['connect-output'].value;
  assert.ok(offer.includes('offer-sdp'));
  guest.U.Net.openSetup(false);
  guest.elements['connect-input'].value = offer;
  await guest.elements['connect-action'].onclick();
  const answer = guest.elements['connect-output'].value;
  assert.ok(answer.includes('answer-sdp'));
  host.elements['connect-input'].value = answer;
  await host.elements['connect-action'].onclick();
  for (const local of pcs[0].channels) {
    const remote = new Channel(local.label);
    local.other = remote; remote.other = local;
    pcs[1].ondatachannel({ channel: remote });
    local.readyState = remote.readyState = 'open';
    // Both endpoints are opened before either sends game messages.
    if (remote.onopen) remote.onopen();
    if (local.onopen) local.onopen();
  }
  assert.equal(host.U.Game.state, 'MP_LOBBY');
  assert.equal(guest.U.Game.state, 'MP_LOBBY');
  assert.equal(host.U.Net.roster.length, 2);
  let started;
  guest.U.Net.onMessage = (type, data, from) => { if (type === 'start') started = { data, from }; };
  await host.U.Net.startLobby(42);
  assert.equal(started.data.seed, 42);
  assert.equal(started.from, 'host');
  let closed = false;
  guest.U.Net.onClosed = () => { closed = true; };
  await host.U.Net.leaveLobby();
  assert.equal(closed, true);
});

test('microphone track is attached only when explicitly supplied and can be muted', async () => {
  let sentTrack;
  const track = { enabled: true };
  const stream = { getAudioTracks: () => [track] };
  class PC {
    addTransceiver() { return { sender: { replaceTrack: async t => { sentTrack = t; } } }; }
    createDataChannel() { return {}; }
    close() {}
  }
  const context = { window: { RTCPeerConnection: PC }, RTCPeerConnection: PC, Promise, setTimeout, clearTimeout };
  const U = load('js/rtc.js', context);
  U.Net = { _iceServers: () => [], remoteId: () => 'guest' };
  U.RTC.create(true);
  assert.equal(sentTrack, undefined);
  U.RTC.setMicStream(stream);
  assert.equal(sentTrack, track);
  U.Mic = { getStream: () => stream };
  load('js/voice.js', context);
  U.Voice.setMuted(true);
  assert.equal(track.enabled, false);
  U.Voice.setMuted(false);
  assert.equal(track.enabled, true);
  U.RTC.setMicStream(null);
  assert.equal(sentTrack, null);
});

test('six simulated players join sequentially, form a mesh, and receive the race start', async () => {
  let next = 0;
  const sessions = new Map();
  class Channel {
    constructor(label) { this.label = label; this.readyState = 'connecting'; }
    send(value) { const other = this.other; queueMicrotask(() => { if (other && other.onmessage) other.onmessage({ data: value }); }); }
  }
  class PC {
    constructor() { this.id = String(++next); sessions.set(this.id, this); this.iceGatheringState = 'complete'; this.channels = []; }
    addTransceiver() { return { sender: { replaceTrack: async () => {} } }; }
    createDataChannel(label) { const ch = new Channel(label); this.channels.push(ch); return ch; }
    async createOffer() { return { type: 'offer', sdp: this.id }; }
    async createAnswer() { return { type: 'answer', sdp: this.id }; }
    async setLocalDescription(d) { this.localDescription = d; }
    async setRemoteDescription(d) {
      this.remoteDescription = d;
      if (d.type === 'answer') {
        const offerer = this, answerer = sessions.get(d.sdp);
        setImmediate(() => {
          for (const ch of offerer.channels) {
            const remote = new Channel(ch.label); remote.other = ch; ch.other = remote;
            answerer.ondatachannel({ channel: remote });
            ch.readyState = remote.readyState = 'open';
            if (remote.onopen) remote.onopen();
            if (ch.onopen) ch.onopen();
          }
        });
      }
    }
    async addIceCandidate() {}
    close() {}
  }
  function browser(name) {
    const elements = {};
    for (const id of ['connect-dialog','connect-title','connect-instruction','connect-output','connect-input','connect-action','connect-copy','connect-status','connect-cancel'])
      elements[id] = { value: '', textContent: '', focus() {}, select() {} };
    const context = { window: { RTCPeerConnection: PC }, RTCPeerConnection: PC,
      document: { getElementById: id => elements[id] }, navigator: {},
      localStorage: { getItem: () => name, setItem() {} }, Promise, Math, Date, setTimeout, clearTimeout, console };
    const U = load('js/net.js', context); load('js/rtc.js', context);
    U.CHARS = ['Slime']; U.Game = { selectedIndex: 0, state: 'MP_HOME' };
    U.UI = { showToast() {} }; U.Voice = { detach() {} };
    return { U, elements };
  }
  async function waitUntil(predicate) {
    for (let i = 0; i < 300; i++) {
      if (predicate()) return;
      await new Promise(resolve => setImmediate(resolve));
    }
    assert.fail('Timed out waiting for simulated peer connections');
  }
  const players = Array.from({ length: 6 }, (_, i) => browser('PLAYER' + i));
  for (const player of players) await player.U.Net.init();
  const host = players[0];
  for (let i = 1; i < players.length; i++) {
    const guest = players[i];
    host.U.Net.openSetup(true);
    await waitUntil(() => host.elements['connect-output'].value.length > 0);
    guest.U.Net.openSetup(false);
    guest.elements['connect-input'].value = host.elements['connect-output'].value;
    await guest.elements['connect-action'].onclick();
    host.elements['connect-input'].value = guest.elements['connect-output'].value;
    await host.elements['connect-action'].onclick();
    await waitUntil(() => host.U.Net.roster.length === i + 1 && players.slice(0, i + 1).every(p => p.U.Net.roster.length === i + 1));
    await waitUntil(() => players.slice(0, i + 1).every(p => Object.values(p.U.RTC.peers).filter(peer => peer.control && peer.control.readyState === 'open').length === i));
  }
  await waitUntil(() => host.U.Net.roster.slice(1).every(p => (host.U.Net.mesh[p.user_id] || []).length === 5));
  let starts = 0;
  for (const guest of players.slice(1)) guest.U.Net.onMessage = type => { if (type === 'start') starts++; };
  await host.U.Net.startLobby(13);
  await waitUntil(() => starts === 5);
  for (const player of players) assert.equal(Object.keys(player.U.RTC.peers).length, 5);
  for (const player of players) player.U.Net.leaveLobby();
});

test('host creates a lobby first and only the host can start from it', async () => {
  const context = { window: { RTCPeerConnection: function () {} }, Promise, Math, Date, setTimeout, clearTimeout,
    localStorage: { getItem: () => 'HOST', setItem() {} } };
  const U = load('js/config.js', context);
  load('js/net.js', context);
  U.RTC = { close() {}, send() { return false; }, ensureMesh() {} };
  U.UI = { showToast() {}, toast: { t: 0 } };
  load('js/game.js', context);
  await U.Net.init();
  U.Game.createMPLobby();
  assert.equal(U.Game.state, 'MP_LOBBY');
  assert.equal(U.Net.roster.length, 1);
  assert.equal(U.Net.userId, 'host');
  let starts = 0;
  U.Game.startMultiplayerRace = () => { starts++; };
  await U.Game.startMPLobby();
  assert.equal(starts, 0, 'one player cannot start a multiplayer race');
  U.Game.onMPMessage('start', { seed: 1 }, 'guest');
  assert.equal(starts, 0, 'a guest cannot start the race');
  U.Game.onMPMessage('start', { seed: 1 }, 'host');
  assert.equal(starts, 1, 'the host can start while guests are in the lobby');
  U.Game.state = 'PLAYING';
  U.Game.onMPMessage('start', { seed: 1 }, 'host');
  assert.equal(starts, 1, 'a repeated start must not restart a race in progress');
});

test('platform strips are included in the asset preload list', () => {
  const sources = [];
  class Image { set src(value) { sources.push(value); } }
  const context = { window: {}, Image, console, Math, Uint8Array };
  load('js/config.js', context);
  const U = load('js/assets.js', context);
  U.Assets.load();
  for (const material of U.PLATFORM_LOOPS) {
    assert.ok(sources.includes(`UpToTop/Tilesets/Loops/${material}.png`), material);
  }
});

test('platforms are composed without gaps, including partial tiles and missing assets', () => {
  const canvases = [];
  const context = { window: {}, console, Math, Uint8Array,
    document: { createElement: () => {
      const calls = [];
      const canvas = { calls, getContext: () => ({ drawImage: (...args) => calls.push(args) }) };
      canvases.push(canvas); return canvas;
    } } };
  const U = load('js/config.js', context);
  U.Assets = { images: {} };
  U.drawStrip = () => assert.fail('missing strips should use the static fallback');
  load('js/platforms.js', context);
  for (const name of ['Left', 'Repeat', 'Right']) U.Assets.images['Tilesets/Modular/Grass/' + name] = { name };
  const calls = [];
  const ctx = { globalAlpha: 1, save() {}, restore() {}, drawImage: (...args) => calls.push(args), fillRect: (...args) => calls.push(args) };
  U.Platforms._drawPlatform(ctx, { mat: 'Grass', type: 'normal', w: 176 }, 20, 0, 10);
  assert.equal(canvases.length, 1);
  assert.equal(canvases[0].width, 176);
  assert.deepEqual(canvases[0].calls.map(call => call[0].name), ['Left', 'Repeat', 'Repeat', 'Repeat', 'Repeat', 'Right']);
  const lastRepeat = canvases[0].calls[4];
  assert.equal(lastRepeat[3], 16); // crop the last repeat to the remaining width
  assert.equal(lastRepeat[5], 128);
  assert.equal(canvases[0].calls[5][1], 144); // right cap starts at the exact end
  assert.equal(calls.length, 1, 'the screen receives a single seamless image');
  U.Platforms._drawPlatform(ctx, { mat: 'Grass', type: 'normal', w: 176 }, 20, 1, 10);
  assert.equal(canvases.length, 1, 'composed platforms are cached');
  const before = calls.length;
  U.Platforms._drawPlatform(ctx, { mat: 'Moving', type: 'moving', tiles: 3, w: 96 }, 20, 1, 10);
  assert.equal(calls.length, before + 1, 'a missing strip and tiles produce a visible fallback');
  assert.equal(calls.at(-1)[2], 96);
});

test('loaded moving strips animate; unbroken crumbling platforms stay visible', () => {
  const context = { window: {}, console, Math, Uint8Array,
    document: { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) } };
  const U = load('js/config.js', context);
  U.Assets = { images: {} };
  const strips = [];
  U.drawStrip = (...args) => strips.push(args);
  load('js/platforms.js', context);
  const ctx = { globalAlpha: 1, save() {}, restore() {}, drawImage() {}, fillRect() {} };
  U.Assets.images['Tilesets/Loops/Moving'] = {};
  U.Platforms._drawPlatform(ctx, { mat: 'Moving', type: 'moving', w: 96 }, 0, 1, 0);
  assert.equal(strips.length, 1);
  U.Assets.images['Tilesets/Loops/Crumbling'] = {};
  U.Platforms._drawPlatform(ctx, { mat: 'Crumbling', type: 'crumbling', w: 96 }, 0, 1, 0);
  assert.equal(strips.length, 1);
  U.Platforms._drawPlatform(ctx, { mat: 'Crumbling', type: 'crumbling', w: 96, breaking: true, breakT: 0.35 }, 0, 1, 0);
  assert.equal(strips.length, 2);
  assert.equal(strips[1][2], 4);
});

test('shop cards and purchase button have separate hit areas and preserve actions', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context);
  U.Assets = { images: {} };
  load('js/ui.js', context);
  const UI = U.UI;
  UI.ctx = { globalAlpha: 1, save() {}, restore() {}, fillRect() {} };
  UI.backdrop = UI.coinPill = UI.panel = UI.label = UI.iconButton = UI.center = UI.text = function () {};
  const g = { save: { coins: 500, upgrades: {} }, shopIndex: 0,
    selectShopCard(i) { this.shopIndex = i; }, buyUpgrade(i) { this.bought = i; } };
  UI.drawShop(g);
  const cards = UI.hits.filter(hit => hit.id.startsWith('shop_card'));
  assert.equal(cards.length, 7);
  for (let i = 0; i < cards.length; i++) {
    const a = cards[i];
    for (const b of cards.slice(i + 1)) {
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'shop cards overlap');
    }
  }
  const buy = UI.hits.find(hit => hit.id === 'shop_buy');
  assert.ok(cards.every(card => card.y + card.h < buy.y));
  cards[3].fn(); assert.equal(g.shopIndex, 3);
  // Re-render after selecting, as the game loop does before another click.
  UI.hits.length = 0; UI.drawShop(g);
  UI.hits.find(hit => hit.id === 'shop_buy').fn();
  assert.equal(g.bought, 3);
});

test('procedural pixel buttons draw a raised face and depress when pressed', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context);
  load('js/ui.js', context);
  const draws = [];
  U.UI.ctx = { globalAlpha: 1, save() {}, restore() {}, fillRect: (...args) => draws.push(args) };
  assert.equal(U.UI.pixelButton(10, 20, 98, 42, 'Gold', false, true), 0);
  assert.ok(draws.length >= 6);
  assert.equal(U.UI.pixelButton(10, 20, 98, 42, 'Gold', true, true), 3);
});

test('button shine is static and logo and favicon are published assets', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context);
  load('js/ui.js', context);
  let draws = [];
  U.UI.ctx = { globalAlpha: 1, save() {}, restore() {}, fillRect: (...args) => draws.push(args) };
  U.time = 0;
  U.UI.pixelButton(10, 20, 166, 46, 'Gold', false);
  const first = JSON.stringify(draws);
  draws = []; U.time = 10;
  U.UI.pixelButton(10, 20, 166, 46, 'Gold', false);
  assert.equal(JSON.stringify(draws), first);
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /rel="icon"[^>]*href="assets\/favicon\.png"/);
  assert.match(html, /id="loading-logo"[^>]*src="UpToTop\/UI\/Logo\.png"/);
  assert.ok(fs.statSync('UpToTop/UI/Logo.png').size > 0);
  assert.ok(fs.statSync('assets/favicon.png').size > 0);
});

test('loading title animates while main menu uses scrolling scenery', () => {
  const logo = { complete: true, naturalWidth: 216 };
  const context = { window: {}, console, Math, Uint8Array, document: { getElementById: () => logo } };
  const U = load('js/config.js', context);
  U.Assets = { images: {} };
  load('js/game.js', context);
  const images = [];
  const ctx = { save() {}, restore() {}, fillRect() {}, fillText() {}, drawImage: (...args) => images.push(args) };
  U.Game.loadingProgress = 0.5;
  U.time = 0; U.Game.renderLoading(ctx);
  const initialY = images.at(-1)[2];
  U.time = Math.PI / 6; U.Game.renderLoading(ctx);
  assert.notEqual(images.at(-1)[2], initialY);
  load('js/ui.js', context);
  const UI = U.UI;
  let backdrop;
  UI.ctx = ctx;
  UI.backdrop = (name, speed) => { backdrop = { name, speed }; };
  UI.coinPill = UI.iconButton = UI.center = UI.button = () => {};
  U.drawRacerPreview = () => {};
  UI.drawMainMenu({ save: { coins: 0 }, selectedIndex: 0 });
  assert.equal(backdrop.name, 'CloudyHills');
  assert.equal(backdrop.speed, 12);
});

test('coin combos award bonuses for streaks and expire correctly', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context);
  U.UI = { showToast() {} };
  load('js/game.js', context);
  U.Game.raceTime = 1;
  assert.equal(U.Game.collectCoin(), 1);
  U.Game.raceTime = 2; assert.equal(U.Game.collectCoin(), 1);
  U.Game.raceTime = 4; assert.equal(U.Game.collectCoin(), 3);
  U.Game.raceTime = 8; assert.equal(U.Game.collectCoin(), 1);
  assert.equal(U.Game.coinCombo, 1);
});

test('accessibility options persist, disable shake, and mirror touch hitboxes', () => {
  let saved = '';
  const context = { window: {}, console, Math, Uint8Array,
    localStorage: { getItem: () => '{"settings":{"music":false}}', setItem: (key, value) => { saved = value; } } };
  const U = load('js/config.js', context);
  load('js/game.js', context); load('js/camera.js', context); load('js/ui.js', context);
  U.Audio = { sfx() {} };
  U.Game.loadSave();
  assert.equal(U.Game.save.settings.screenShake, true);
  assert.equal(U.Game.save.settings.leftHanded, false);
  U.Game.camera = new U.Camera();
  U.Game.toggleScreenShake();
  U.Game.camera.shake(10);
  assert.equal(U.Game.camera.shakeT, 0);
  U.Game.toggleLeftHanded();
  assert.equal(JSON.parse(saved).settings.leftHanded, true);
  const noop = () => {};
  U.UI.ctx = { save: noop, restore: noop, fill: noop, stroke: noop, beginPath: noop, arc: noop, moveTo: noop, lineTo: noop };
  U.UI.roundRect = noop; U.UI.center = noop;
  U.UI._drawTouchControls();
  assert.ok(U.UI.playRects.jump.x < U.UI.playRects.left.x);
  assert.ok(U.UI.playRects.left.x < U.UI.playRects.right.x);
  U.Game.toggleLeftHanded();
  U.UI._drawTouchControls();
  assert.ok(U.UI.playRects.jump.x > U.UI.playRects.right.x);
});

test('button hover and press add a visible highlight without animating idle buttons', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context); load('js/ui.js', context);
  let draws = [];
  U.UI.ctx = { globalAlpha: 1, save() {}, restore() {}, fillRect: (...args) => draws.push(args) };
  U.UI.pixelButton(10, 20, 98, 42, 'Pink', false, false);
  const idle = draws.length;
  draws = []; U.UI.pixelButton(10, 20, 98, 42, 'Pink', false, true);
  assert.ok(draws.length > idle);
  draws = []; U.UI.pixelButton(10, 20, 98, 42, 'Pink', true, false);
  assert.ok(draws.length > idle);
});

test('a star extends an active coin streak but does not revive an expired streak', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context); load('js/game.js', context);
  U.UI = { showToast() {} }; U.VFX = { spawn() {} }; U.Audio = { sfx() {} };
  const player = { x: 10, y: 22, effects: {}, coins: 0, stars: 0, isPlayer: true };
  U.Game.racers = [player]; U.Game.raceTime = 2; U.Game.coinCombo = 1; U.Game.comboUntil = 4;
  U.Platforms = { pickups: [{ kind: 'star', x: 10, y: 0, radius: 17 }] };
  U.Game.updatePickups();
  assert.equal(U.Game.comboUntil, 8);
  assert.equal(player.coins, 5);
  U.Game.raceTime = 9;
  U.Platforms.pickups = [{ kind: 'star', x: 10, y: 0, radius: 17 }];
  U.Game.updatePickups();
  assert.equal(U.Game.comboUntil, 8);
});

test('name dialog supports save, cancel, close and keyboard without trapping the player', () => {
  function element() { return { hidden: true, value: '', maxLength: 12, handlers: {}, addEventListener(type, fn) { this.handlers[type] = fn; }, focus() { this.focused = true; }, blur() {}, setSelectionRange() {} }; }
  const els = {};
  for (const id of ['text-input', 'name-dialog', 'name-form', 'name-cancel', 'name-close']) els[id] = element();
  const context = { window: {}, document: { getElementById: id => els[id] }, setTimeout };
  const U = load('js/textinput.js', context);
  let saved, cancelled = 0;
  U.TextInput.open({ value: 'racer', onDone: value => { saved = value; }, onCancel: () => { cancelled++; } });
  assert.equal(els['name-dialog'].hidden, false);
  assert.equal(els['text-input'].focused, true);
  els['text-input'].value = 'alice!'; els['text-input'].handlers.input();
  els['name-form'].handlers.submit({ preventDefault() {}, stopPropagation() {} });
  assert.equal(saved, 'ALICE');
  assert.equal(els['name-dialog'].hidden, true);
  U.TextInput.open({ onCancel: () => { cancelled++; } });
  els['name-close'].handlers.click();
  assert.equal(cancelled, 1);
  U.TextInput.open({ onCancel: () => { cancelled++; } });
  els['name-form'].handlers.keydown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(cancelled, 2);
  assert.equal(U.TextInput.active, false);
});

test('multiplayer nameplates clamp to screen and close buttons receive hover feedback', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context); load('js/ui.js', context);
  const draws = [];
  const ctx = { globalAlpha: 1, save() {}, restore() {}, fillRect: (...args) => draws.push(args) };
  U.UI.ctx = ctx;
  U.UI.text = (...args) => draws.push(args);
  U.UI.center = () => {};
  U.UI.drawPlayerName(ctx, 'PLAYER ONE', -20, 30);
  assert.ok(draws[0][0] >= 0);
  assert.equal(draws[1][0], 'PLAYER ONE');
  draws.length = 0;
  U.UI.hoverId = 'close';
  U.UI.iconButton('close', 100, 100, 'Close', 24, () => {});
  assert.ok(draws.length > 12, '3D highlight is drawn for hover');
  assert.ok(U.UI.hits.some(h => h.id === 'close'));
});

test('loading scenery is prioritized, cached early, and uses the same menu scroller', () => {
  const images = [];
  class Image {
    constructor() { images.push(this); }
    set src(value) { this.path = value; }
  }
  const context = { window: {}, Image, console, Math, Uint8Array,
    document: { createElement: () => ({ getContext: () => ({ drawImage() {} }) }), getElementById: () => null } };
  const U = load('js/config.js', context);
  load('js/assets.js', context);
  U.Assets.load();
  assert.equal(images[0].path, 'UpToTop/Environments/CloudyHills/Sky.png');
  images[0].onload();
  assert.ok(U.ENVSCALE.CloudyHills.Sky, 'sky is cached before the full asset load completes');
  load('js/game.js', context);
  let got;
  const previous = {};
  U.UI = { ctx: previous, backdrop: (world, speed) => { got = { world, speed }; } };
  const ctx = { save() {}, restore() {}, fillRect() {}, fillText() {}, drawImage() {} };
  U.Game.renderLoading(ctx);
  assert.equal(got.world, 'CloudyHills');
  assert.equal(got.speed, 12);
  assert.equal(U.UI.ctx, previous);
});

test('name editor buttons reuse the game pixel renderer and react to hover and press', () => {
  function element() { return { hidden: true, value: '', handlers: {}, addEventListener(type, fn) { this.handlers[type] = fn; }, focus() {}, blur() {}, setSelectionRange() {} }; }
  const els = {};
  for (const id of ['text-input', 'name-dialog', 'name-form', 'name-cancel', 'name-save', 'name-close']) els[id] = element();
  for (const id of ['name-close-art', 'name-save-art', 'name-cancel-art']) {
    const close = id === 'name-close-art';
    els[id] = { width: close ? 38 : 172, height: close ? 38 : 52, getContext: () => ({ clearRect() {} }) };
  }
  const context = { window: {}, document: { getElementById: id => els[id] }, setTimeout };
  const U = load('js/textinput.js', context);
  const draws = [];
  U.Assets = { images: {} };
  U.UI = { ctx: null, pixelButton: (...args) => { draws.push(args); return args[5] ? 3 : 0; }, center() {}, text() {} };
  U.TextInput.open({});
  assert.equal(draws.length, 3);
  assert.deepEqual(draws.map(args => args[4]), ['Danger', 'Gold', 'Secondary']);
  els['name-save'].handlers.pointerenter({ pointerType: 'mouse' });
  assert.equal(draws.at(-1)[6], true, 'modal uses the same hover state as the main menu');
  assert.equal(draws.at(-1)[0], 3, 'padding keeps the pixel glow inside the canvas');
  assert.equal(draws.at(-1)[2], 166, 'the button itself stays the same size as the menu');
  els['name-save'].handlers.pointerdown();
  assert.equal(draws.at(-1)[5], true);
  els['name-save'].handlers.pointerup();
  assert.equal(draws.at(-1)[5], false);
});

test('mini mode manifests match sprite metadata and all mode assets load', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context);
  for (const dir of ['lava_escape', 'coin_hunt', 'survival_islands']) {
    for (const name of fs.readdirSync('UpToTop/' + dir).filter(n => n.endsWith('.json'))) {
      const meta = JSON.parse(fs.readFileSync('UpToTop/' + dir + '/' + name));
      const key = dir + '/' + name.slice(0, -5);
      const info = U.stripInfo(key);
      if (meta.frame_count === 1 && dir === 'lava_escape') continue;
      assert.ok(info, key);
      assert.deepEqual([info.fw, info.fh, info.count, info.fps, info.loop],
        [meta.frame_width, meta.frame_height, meta.frame_count, meta.fps, meta.loop], key);
    }
  }
});

test('solo modes create distinct levels, detect outcomes, and restore island collision', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context);
  load('js/platforms.js', context);
  load('js/minigames.js', context);
  U.VFX = { update() {}, spawn() {} };
  U.Audio = { sfx() {} };
  function game(kind) {
    U.Platforms.generate(42);
    const g = { soloVariant: kind, raceTime: 0, input: {}, camera: { y: -300 },
      player: { x: 135, y: 0, coins: 0, update() {}, setAnim() {} },
      checkHazards() {}, updatePickups() {}, checkFalls() {}, toVictory() { this.state = 'VICTORY'; },
      toDefeat() { this.state = 'DEFEAT'; } };
    U.MiniModes.start(g);
    return g;
  }
  let g = game('coins');
  assert.ok(U.Platforms.pickups.some(p => p.kind === 'chest'));
  g.player.coins = 15; U.MiniModes.update(g, 0.1, false);
  assert.equal(g.state, 'VICTORY');
  g = game('lava'); g.raceTime = 8; U.MiniModes.update(g, 0.1, false);
  assert.equal(g.state, 'DEFEAT');
  g = game('survival');
  const island = U.Platforms.list[0];
  assert.equal(island.w, 84);
  g.raceTime = 1.2; U.MiniModes.update(g, 0.1, false); assert.equal(U.Platforms.isSolid(island), true);
  g.raceTime = 1.4; U.MiniModes.update(g, 0.1, false); assert.equal(U.Platforms.isSolid(island), false);
  g.raceTime = 4.6; U.MiniModes.update(g, 0.1, false); assert.equal(U.Platforms.isSolid(island), true);
  g.raceTime = 45; U.MiniModes.update(g, 0.1, false); assert.equal(g.state, 'VICTORY');
});

test('lava rises faster, warns once per close encounter, and rewards climb milestones', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context);
  load('js/minigames.js', context);
  const sounds = [], effects = [], toasts = [], shakes = [];
  U.Audio = { sfx: name => sounds.push(name) };
  U.UI = { showToast: text => toasts.push(text) };
  U.VFX = { update() {}, spawn: (...args) => effects.push(args) };
  const g = { soloVariant: 'lava', raceTime: 0, input: {},
    camera: { y: -432, shake: n => shakes.push(n) },
    player: { x: 135, y: 0, maxClimb: 0, coins: 0, update() {}, setAnim() {} },
    checkHazards() {}, updatePickups() {}, toDefeat() { this.state = 'DEFEAT'; },
    toVictory() { this.state = 'VICTORY'; } };
  U.MiniModes.start(g);
  g.raceTime = 1; U.MiniModes.update(g, 1, false);
  assert.equal(g.mini.lavaY, 132);
  assert.deepEqual(sounds, ['lavaWarning']);
  g.raceTime = 2; U.MiniModes.update(g, 1, false);
  assert.equal(sounds.filter(s => s === 'lavaWarning').length, 1);
  g.player.y = -500; g.player.maxClimb = 500;
  U.MiniModes.update(g, 0, false);
  assert.equal(g.mini.danger, false);
  assert.deepEqual(toasts, ['HEIGHT 500!']);
  assert.equal(effects[0][0], 'CollectibleSparkles');
  assert.equal(shakes.length, 1);
  U.MiniModes.update(g, 0, false);
  assert.equal(toasts.length, 1);
  g.player.y = 0; g.raceTime = 4; U.MiniModes.update(g, 0, false);
  assert.equal(g.state, 'DEFEAT');
  assert.equal(sounds.filter(s => s === 'lavaWarning').length, 2);
  U.MiniModes.start(g);
  assert.equal(g.mini.lavaY, 180);
  assert.equal(g.mini.nextHeight, 500);
});

test('lava scenery animates all three volcano vents and clouds at a fixed camera', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context);
  load('js/minigames.js', context);
  U.Assets = { images: {
    'lava_escape/distant_volcanoes': { id: 'volcanoes' },
    'lava_escape/smoky_clouds': { id: 'clouds' },
    'lava_escape/glowing_rocks': { id: 'rocks' }
  } };
  function render(time) {
    const rects = [], images = [];
    const ctx = { globalAlpha: 1, fillStyle: '', save() {}, restore() {},
      fillRect(x, y, w, h) { rects.push([this.fillStyle, x, y, w, h]); },
      drawImage(img, ...args) { images.push([img.id, ...args]); } };
    assert.equal(U.MiniModes.drawBackground(ctx, { mini: { kind: 'lava' }, camera: { y: -432 }, raceTime: time }), true);
    return { rects, images };
  }
  const first = render(0), later = render(1);
  // Crater highlights match every volcano in each vertically repeated tile.
  const vents = first.rects.filter(r => r[0] === '#ffd36b' && r[3] === 8 && r[4] === 3);
  assert.deepEqual([...new Set(vents.map(r => r[1]))].sort((a, b) => a - b), [47, 172, 199]);
  assert.notDeepEqual(first.rects, later.rects, 'sparks and smoke move');
  assert.notDeepEqual(first.images.filter(i => i[0] === 'clouds'), later.images.filter(i => i[0] === 'clouds'));
  assert.deepEqual(render(1), later, 'animation is deterministic and remains still while paused');
});

test('lava clouds use complete sprite regions and wrap only outside the screen', () => {
  const context = { window: {}, console, Math, Uint8Array };
  const U = load('js/config.js', context);
  load('js/minigames.js', context);
  U.Assets = { images: { 'lava_escape/smoky_clouds': {} } };
  function clouds(time) {
    const draws = [];
    const ctx = { globalAlpha: 1, save() {}, restore() {}, fillRect() {},
      drawImage(...args) { draws.push(args); } };
    U.MiniModes.drawBackground(ctx, { mini: { kind: 'lava' }, camera: { y: -432 }, raceTime: time });
    return draws;
  }
  const before = clouds(49.1), after = clouds(49.3);
  assert.equal(before.length, 5);
  assert.ok(before.every(d => d.length === 9), 'draw individual cloud regions, not the cut-off full layer');
  assert.deepEqual(before.map(d => d.slice(1, 5)), [
    [39, 100, 130, 55], [125, 245, 130, 65], [18, 330, 125, 60],
    [39, 100, 130, 55], [125, 245, 130, 65]
  ]);
  assert.ok(before[0][5] >= 269, 'cloud exits at the right edge');
  assert.ok(after[0][5] + after[0][7] <= 2, 'cloud re-enters beyond the left edge');
});

test('connection modal uses shared pixel buttons and keeps join states accessible', async () => {
  function element() {
    return { hidden: false, value: '', textContent: '', disabled: false, attrs: {}, handlers: {},
      addEventListener(type, fn) { this.handlers[type] = fn; },
      setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
      focus() {}, select() {} };
  }
  const els = {};
  for (const id of ['connect-dialog','connect-title','connect-title-art','connect-instruction','connect-output-label',
    'connect-output','connect-input','connect-action','connect-copy','connect-status','connect-cancel','connect-close']) els[id] = element();
  for (const id of ['connect-action-art','connect-copy-art','connect-cancel-art','connect-close-art']) {
    els[id] = { width: id === 'connect-close-art' ? 38 : 172, height: id === 'connect-close-art' ? 38 : 52,
      getContext() { return { clearRect() {} }; } };
  }
  const context = { window: { RTCPeerConnection: function () {} }, document: { getElementById: id => els[id] },
    navigator: {}, localStorage: { getItem() {}, setItem() {} }, Promise, Math, Date, setTimeout, clearTimeout, console };
  const U = load('js/textinput.js', context); load('js/net.js', context);
  const draws = [], labels = [];
  U.Assets = { images: {} };
  U.UI = { pixelButton: (...args) => { draws.push(args); return 0; }, center() {}, text: text => labels.push(text) };
  U.CHARS = ['Slime']; U.Game = { selectedIndex: 0, state: 'MP_HOME' };
  U.RTC = { peers: {}, closeAll() {}, close() {}, send() {}, create(id) { return this.peers[id] = { pc: {} }; }, ensureMesh() {} };
  U.Net.openSetup(false);
  assert.equal(els['connect-title-art'].alt, 'Join a game');
  assert.equal(els['connect-output-label'].hidden, true);
  assert.equal(els['connect-action'].attrs['aria-label'], 'Create answer');
  assert.deepEqual(draws.map(args => args[4]), ['Danger', 'Mint', 'Gold', 'Secondary']);
  assert.ok(labels.includes('CREATE ANSWER'));
  els['connect-action'].handlers.pointerenter({ pointerType: 'mouse' });
  assert.equal(draws.at(-1)[6], true);
  els['connect-input'].value = 'bad code';
  await els['connect-action'].onclick();
  assert.match(els['connect-status'].textContent, /Invalid code/);
  assert.equal(els['connect-action'].disabled, false);
  let prevented = false;
  els['connect-dialog'].handlers.keydown({ key: 'Escape', preventDefault() { prevented = true; }, stopPropagation() {} });
  assert.equal(prevented, true);
  assert.equal(els['connect-dialog'].hidden, true);
});

test('room host allocates a short code, accepts a guest and serializes signaling', async () => {
  class Peer {
    constructor(id) { this.id = id; this.handlers = {}; Peer.instances.push(this); }
    on(name, fn) { this.handlers[name] = fn; }
    emit(name, value) { if (this.handlers[name]) this.handlers[name](value); }
    destroy() { this.destroyed = true; }
  }
  Peer.instances = [];
  const context = { window: { RTCPeerConnection: function () {}, Peer, crypto: { getRandomValues(a) { a.fill(Peer.instances.length); } } },
    document: { getElementById: () => null }, localStorage: { getItem() {}, setItem() {} },
    console, Math, Uint8Array, Promise, setTimeout, clearTimeout };
  const U = load('js/net.js', context);
  U.CHARS = ['Slime']; U.Game = { selectedIndex: 0, state: 'MP_LOBBY' };
  const sent = [];
  U.RTC = { peers: {}, close() {}, closePeer() {}, ensureMesh() {}, send() { return true; }, sendTo() { return true; },
    create(id) { return { id }; }, offer() { return Promise.resolve(); }, handleSignal() {} };
  U.UI = { showToast() {} };
  load('js/room.js', context);
  U.Net.playerName = 'HOST';
  assert.equal(U.Net.createRoom(), true);
  Peer.instances[0].emit('error', { type: 'unavailable-id' });
  assert.equal(Peer.instances.length, 2, 'colliding room code is retried');
  Peer.instances[1].emit('open');
  assert.match(U.Net.lobby.code, /^[A-HJ-NP-Z2-9]{6}$/);
  const link = { open: true, handlers: {}, on(n, f) { this.handlers[n] = f; }, send(value) { sent.push(value); }, close() {} };
  Peer.instances[1].emit('connection', link);
  link.handlers.data({ type: 'hello', name: 'GUEST', character: 'Slime' });
  assert.equal(sent[0].type, 'welcome');
  assert.equal(sent[0].id, 'p1');
  await assert.rejects(U.Net.startLobby(1), /still connecting/);
  U.Net.sendSignal('p1', { description: { toJSON() { return { type: 'offer', sdp: 'test-sdp' }; } } });
  assert.equal(sent[1].data.description.sdp, 'test-sdp');
  U.Net.connected('p1');
  assert.equal(U.Net.roster.length, 2);
  assert.equal(U.Net.roster[1].name, 'GUEST');
  U.Net.leaveLobby();
  assert.equal(Peer.instances[1].destroyed, true);
});

test('incoming room offers bind microphone to the negotiated audio transceiver', async () => {
  const context = { window: {}, console, Promise, setTimeout, clearTimeout };
  const U = load('js/rtc.js', context);
  U.Room = {}; U.Net = { userId: 'p1', sendSignal() {}, connectionFailed() { assert.fail('signaling failed'); } };
  const track = { kind: 'audio' }; let replaced;
  const audio = { mid: '0', direction: 'recvonly', receiver: { track }, sender: { async replaceTrack(t) { replaced = t; } } };
  const pc = { localDescription: { type: 'answer', sdp: 'answer' },
    async setRemoteDescription(d) { this.remoteDescription = d; }, getTransceivers() { return [audio]; },
    async createAnswer() { return this.localDescription; }, async setLocalDescription() {} };
  U.RTC.peers.host = { pc, pending: [], audio: {} };
  U.RTC.micStream = { getAudioTracks: () => [track] };
  await U.RTC.handleSignal('host', { description: { type: 'offer', sdp: 'offer' } });
  assert.equal(audio.direction, 'sendrecv');
  assert.equal(U.RTC.peers.host.audio, audio);
  assert.equal(replaced, track);
});
