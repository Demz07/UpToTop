/* Up to Top - configuration, constants and tiny helpers.
 * All gameplay runs in a logical 270 x 480 (9:16) space.
 */
(function (U) {
  'use strict';

  U.CFG = {
    W: 270,
    H: 480,
    ASSET_ROOT: 'UpToTop/',
    DPR_CAP: 3,

    // physics (logical px / second)
    gravity: 1500,
    maxFall: 880,
    bounce: 470,
    doubleJump: 430,
    voiceJump: 620,
    moveAccel: 1750,
    maxRun: 158,
    friction: 1500,
    airDrag: 280,
    racerW: 30,
    racerH: 44,
    spawnGrace: 0.25,

    // camera
    camAnchor: 0.62,
    camLerp: 7,

    // world
    groundY: 0,
    finishY: -4200,
    startCam: -432
  };

  U.COLORS = {
    ink: '#281f50',
    white: '#fffdf1',
    yellow: '#ffdc45',
    orange: '#ff862f',
    red: '#f34668',
    cyan: '#59edff',
    blue: '#338af5',
    green: '#60e371',
    purple: '#aa78ff',
    pink: '#ff92c0',
    violet: '#513c89',
    dim: '#372b6b'
  };

  U.CHARS = ['OrangeSlime', 'BluePenguin', 'PinkBunny', 'GreenFrog', 'PurpleGhost', 'YellowChick'];
  U.CHAR_LABEL = {
    OrangeSlime: 'SLIME', BluePenguin: 'PENGUIN', PinkBunny: 'BUNNY',
    GreenFrog: 'FROG', PurpleGhost: 'GHOST', YellowChick: 'CHICK'
  };
  U.CHAR_TINT = {
    OrangeSlime: '#ff862f', BluePenguin: '#338af5', PinkBunny: '#ff92c0',
    GreenFrog: '#60e371', PurpleGhost: '#aa78ff', YellowChick: '#ffdc45'
  };
  // Characters are free. Coins are spent on permanent power-up upgrades.
  U.UPGRADES = {
    SuperSpring: { max: 3, prices: [150, 350, 600] },
    LightningBoost: { max: 3, prices: [150, 350, 600] },
    FeatherWings: { max: 3, prices: [150, 350, 600] },
    BubbleShield: { max: 3, prices: [150, 350, 600] },
    CoinMagnet: { max: 3, prices: [150, 350, 600] },
    RocketJump: { max: 3, prices: [150, 350, 600] },
    StunBurst: { max: 3, prices: [200, 450, 750] }
  };

  // Animation clips (frame rate + loop) sourced from the asset manifest.
  U.CLIPS = {
    Idle: { fps: 8, count: 8, loop: true },
    Blink: { fps: 20, count: 8, loop: false },
    Anticipation: { fps: 24, count: 8, loop: false },
    Takeoff: { fps: 30, count: 8, loop: false },
    Rising: { fps: 12, count: 8, loop: true },
    Falling: { fps: 12, count: 8, loop: true },
    Landing: { fps: 26, count: 8, loop: false },
    DoubleJump: { fps: 20, count: 8, loop: false },
    Collision: { fps: 20, count: 8, loop: false },
    Stunned: { fps: 10, count: 8, loop: true },
    PowerUp: { fps: 14, count: 8, loop: false },
    Victory: { fps: 12, count: 8, loop: true },
    Defeat: { fps: 10, count: 8, loop: false }
  };

  U.MATERIALS = ['Grass', 'Stone', 'Wood', 'Cloud', 'Ice', 'Candy', 'Basalt', 'Cosmic', 'Moving', 'Crumbling', 'Breakable', 'Disappearing'];
  U.SPECIAL_MATS = ['Moving', 'Crumbling', 'Breakable', 'Disappearing'];
  U.PLATFORM_LOOPS = ['Moving', 'Crumbling', 'Breakable', 'Disappearing'];

  // Biomes cover the climb; `at` is fraction of the total climb.
  U.BIOMES = [
    { name: 'CloudyHills', at: 0.00, base: 'Grass', alts: ['Stone', 'Wood', 'Cloud', 'Ice'] },
    { name: 'CandyKingdom', at: 0.28, base: 'Candy', alts: ['Candy', 'Cloud', 'Wood'] },
    { name: 'LavaPeaks', at: 0.55, base: 'Basalt', alts: ['Basalt', 'Stone'] },
    { name: 'CosmicHeights', at: 0.80, base: 'Cosmic', alts: ['Cosmic', 'Basalt'] }
  ];

  U.ENV_LAYERS = ['Sky', 'Background', 'FarParallax', 'MiddleGround', 'Foreground'];
  U.ENV_RATIOS = [0, 0.12, 0.34, 0.62, 1.1];

  // Sky decor stays behind the course. Ground props are attached to platforms.
  U.SKY_DECOR = {
    CloudyHills: [
      { n: 'Cloud', x: 40, y: 44 }, { n: 'Cloud', x: 205, y: 128 },
      { n: 'Cloud', x: 118, y: 310 }, { n: 'Wind', x: 196, y: 210 }
    ],
    CandyKingdom: [
      { n: 'Cloud', x: 58, y: 60 }, { n: 'Cloud', x: 214, y: 168 },
      { n: 'Twinkle', x: 90, y: 132 }, { n: 'Twinkle', x: 226, y: 352 }
    ],
    LavaPeaks: [
      { n: 'Ember', x: 110, y: 90 }, { n: 'Ember', x: 190, y: 220 },
      { n: 'Particle', x: 160, y: 340 }, { n: 'Ember', x: 240, y: 430 }
    ],
    CosmicHeights: [
      { n: 'Planet', x: 48, y: 120 }, { n: 'Planet', x: 224, y: 320 },
      { n: 'Asteroid', x: 150, y: 80 }, { n: 'Asteroid', x: 96, y: 360 },
      { n: 'Twinkle', x: 70, y: 240 }, { n: 'Particle', x: 170, y: 430 }
    ]
  };

  U.GROUND_DECOR = {
    CloudyHills: ['Tree', 'Flower', 'Grass', 'Mushroom', 'Leaf', 'Petal'],
    CandyKingdom: ['Lollipop', 'Gumdrop', 'Flower', 'Petal'],
    LavaPeaks: ['Crystal', 'Lava', 'Crystal'],
    CosmicHeights: ['Crystal', 'Crystal']
  };

  U.DECOR_SIZE = {
    Tree: 58, Lollipop: 54, Mushroom: 42, Gumdrop: 42, Crystal: 50,
    Lava: 54, Flower: 34, Grass: 34, Leaf: 30, Petal: 30
  };

  U.DECOR_BOTTOM = {
    Tree: 71, Lollipop: 71, Mushroom: 60, Gumdrop: 60,
    Flower: 56, Grass: 56, Crystal: 62, Lava: 60
  };

  U.DECOR_WIDTH = {
    Tree: 61, Lollipop: 45, Mushroom: 35, Gumdrop: 35,
    Flower: 29, Grass: 29, Leaf: 29, Petal: 25,
    Crystal: 51, Lava: 69
  };

  U.OBJECT_BOTTOM = { Spring: 54, Spikes: 48, Finish: 60 };

  // Power-ups: duration in seconds (0 = instant), effect metadata for HUD tinting.
  U.POWERUPS = {
    SuperSpring: { icon: 'SuperSpring', color: U.COLORS.green, dur: 6 },
    LightningBoost: { icon: 'LightningBoost', color: U.COLORS.yellow, dur: 0 },
    FeatherWings: { icon: 'FeatherWings', color: U.COLORS.cyan, dur: 5 },
    BubbleShield: { icon: 'BubbleShield', color: U.COLORS.blue, dur: 8 },
    CoinMagnet: { icon: 'CoinMagnet', color: U.COLORS.red, dur: 7 },
    RocketJump: { icon: 'RocketJump', color: U.COLORS.orange, dur: 0 },
    StunBurst: { icon: 'StunBurst', color: U.COLORS.purple, dur: 0, stun: 2.0 }
  };
  U.POWERUP_LIST = ['SuperSpring', 'LightningBoost', 'FeatherWings', 'BubbleShield', 'CoinMagnet', 'RocketJump', 'StunBurst'];
  U.POWERUP_LABEL = {
    SuperSpring: 'SPRING', LightningBoost: 'LIGHTNING', FeatherWings: 'WINGS',
    BubbleShield: 'SHIELD', CoinMagnet: 'MAGNET', RocketJump: 'ROCKET', StunBurst: 'STUN'
  };

  U.VFX_LOOP = { RocketFlame: true, SpeedTrail: true };
  U.ICON_NAMES = ['Play', 'Pause', 'Back', 'Next', 'Close', 'Settings', 'Shop', 'Home', 'Lock', 'Check', 'Trophy', 'Clock', 'Gift', 'Flag', 'Music', 'Sound', 'Crown', 'Retry'];
  U.PART_NAMES = ['Panel', 'Card', 'Selected', 'Row', 'Pill', 'Slot', 'Track', 'Handle', 'ToggleOn', 'ToggleOff', 'ProgressFill'];
  U.BUTTON_VARIANTS = ['Primary', 'Secondary', 'Gold', 'Danger', 'Disabled'];
  U.LABEL_NAMES = ['PLAY', 'SHOP', 'SETTINGS', 'CHOOSE', 'PAUSED', 'VICTORY', 'DEFEAT', 'REWARDS', 'RANKING', 'RESUME', 'RETRY', 'HOME', 'CLAIM', 'BUY', 'SELECT', 'RACE', 'NEXT'];
  U.DECOR_FPS = { Cloud: 6, Planet: 6, Asteroid: 6 };

  // ---- helpers -------------------------------------------------------------
  U.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.rand = function (a, b) { return a + Math.random() * (b - a); };
  U.randInt = function (a, b) { return Math.floor(U.rand(a, b + 1)); };
  U.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  U.sign = function (v) { return v < 0 ? -1 : (v > 0 ? 1 : 0); };

  U.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  U.fmtTime = function (sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  };

  U.ordinal = function (n) {
    const s = ['TH', 'ST', 'ND', 'RD'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  // Strip metadata for any animated asset path.
  U.stripInfo = function (key) {
    if (!key) return null;
    const extra = {
      'lava_escape/lava_surface': [96, 32, 8, 10, true],
      'lava_escape/lava_bubbles': [32, 32, 8, 12, false],
      'lava_escape/heat_warning': [48, 48, 6, 8, true],
      'coin_hunt/special_coin': [48, 48, 12, 12, true],
      'coin_hunt/bonus_chest': [64, 64, 8, 10, false],
      'coin_hunt/collection_burst': [64, 64, 8, 16, false],
      'coin_hunt/timer': [32, 32, 8, 8, true],
      'coin_hunt/timer_warning': [32, 32, 8, 8, true],
      'survival_islands/stable_island': [96, 48, 1, 0, false],
      'survival_islands/cracking_island': [96, 48, 8, 10, false],
      'survival_islands/disappearing_island': [96, 48, 8, 10, false],
      'survival_islands/falling_debris': [32, 32, 6, 12, true]
    }[key];
    if (extra) return { fw: extra[0], fh: extra[1], count: extra[2], fps: extra[3], loop: extra[4] };
    if (key.indexOf('Animations/') === 0) {
      const clip = key.substring(key.lastIndexOf('/') + 1);
      const c = U.CLIPS[clip] || U.CLIPS.Idle;
      return { fw: 64, fh: 64, count: c.count, fps: c.fps, loop: c.loop };
    }
    if (key.indexOf('Environments/') === 0 && key.indexOf('/Loops/') !== -1) {
      const n = key.substring(key.lastIndexOf('/') + 1);
      return { fw: 80, fh: 80, count: 16, fps: U.DECOR_FPS[n] || 12, loop: true };
    }
    if (key.indexOf('Collectibles/Loops/') === 0 || key.indexOf('PowerUps/Loops/') === 0) {
      return { fw: 48, fh: 48, count: 12, fps: 13, loop: true };
    }
    if (key.indexOf('VFX/') === 0) {
      const n = key.substring(4);
      return { fw: 96, fh: 96, count: 12, fps: 20, loop: !!U.VFX_LOOP[n] };
    }
    if (key.indexOf('Tilesets/Loops/') === 0) {
      const n = key.substring('Tilesets/Loops/'.length);
      if (U.PLATFORM_LOOPS.indexOf(n) !== -1) return { fw: 96, fh: 48, count: 8, fps: 12, loop: n !== 'Crumbling' && n !== 'Breakable' };
      return { fw: 64, fh: 64, count: 16, fps: 16, loop: true };
    }
    return null;
  };

})(window.UTT = window.UTT || {});
