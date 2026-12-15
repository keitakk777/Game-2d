(() => {
  'use strict';

  const WORLD_W = 8009;
  const WORLD_H = 1536;
  const WATER_Y = 1365;
  const GRAVITY = 1950;

  // --- DOM Elements ---
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const hudEl = document.getElementById('hud');
  const controlsBarEl = document.getElementById('controls-bar');
  const bossHudEl = document.getElementById('boss-hud');
  const hpFillEl = document.getElementById('hp-fill');
  const rageFillEl = document.getElementById('rage-fill');
  const bossHpFillEl = document.getElementById('boss-hp-fill');
  const heartsRowEl = document.getElementById('hearts-row');

  const btnMenu = document.getElementById('btn-menu');
  const btnSetting = document.getElementById('btn-setting');
  const btnLeft = document.getElementById('btn-left');
  const btnRight = document.getElementById('btn-right');
  const btnUp = document.getElementById('btn-up');
  const btnSwap = document.getElementById('btn-swap');
  const swapBadge = document.getElementById('swap-badge');
  const btnAtk = document.getElementById('btn-atk');
  const btnUlt = document.getElementById('btn-ult');
  const ultBadge = document.getElementById('ult-badge');

  const overlayStart = document.getElementById('overlay-start');
  const loadingBox = document.getElementById('loading-box');
  const loadingFill = document.getElementById('loading-fill');
  const loadingText = document.getElementById('loading-text');
  const btnPlay = document.getElementById('btn-play');

  const overlayMenu = document.getElementById('overlay-menu');
  const menuScoreEl = document.getElementById('menu-score');
  const menuCrabsEl = document.getElementById('menu-crabs');
  const btnResume = document.getElementById('btn-resume');
  const btnRestartMenu = document.getElementById('btn-restart-menu');

  const overlaySetting = document.getElementById('overlay-setting');
  const btnToggleSound = document.getElementById('btn-toggle-sound');
  const btnCloseSetting = document.getElementById('btn-close-setting');

  const overlayEnd = document.getElementById('overlay-end');
  const endTag = document.getElementById('end-tag');
  const endTitle = document.getElementById('end-title');
  const endDesc = document.getElementById('end-desc');
  const btnPlayAgain = document.getElementById('btn-play-again');

  // --- Procedural Web Audio SFX ---
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }
    toggleMute() {
      this.muted = !this.muted;
      btnToggleSound.classList.toggle('muted', this.muted);
      btnToggleSound.textContent = this.muted ? '🔇 ĐÃ TẮT' : '🔊 ĐANG BẬT';
    }
    tone(freq, endFreq, dur, type = 'triangle', vol = 0.14) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + dur);
      }
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    }
    jump() { this.tone(240, 560, 0.14, 'sine', 0.14); }
    shoot() { this.tone(520, 180, 0.1, 'triangle', 0.15); }
    ult() { this.tone(180, 740, 0.28, 'sawtooth', 0.14); }
    hit() { this.tone(170, 70, 0.09, 'square', 0.12); }
    hurt() { this.tone(200, 65, 0.22, 'sawtooth', 0.18); }
    splash() { this.tone(300, 90, 0.25, 'sine', 0.16); }
    bossRoar() { this.tone(130, 55, 0.45, 'sawtooth', 0.2); }
    win() {
      this.tone(440, 554, 0.14, 'triangle', 0.15);
      setTimeout(() => this.tone(554, 659, 0.14, 'triangle', 0.15), 140);
      setTimeout(() => this.tone(659, 880, 0.3, 'triangle', 0.18), 280);
    }
  }
  const sfx = new SoundFX();

  // --- Asset Loader ---
  const ASSET_MANIFEST = {
    skyWater: 'assets/map/sky_water.png',
    bridge: 'assets/map/bridge.png',
    huts: 'assets/map/huts.png',
    smallBoat: 'assets/map/small_boat.png',
    startBack: 'assets/map/start_back.png',
    startFront: 'assets/map/start_front.png',
    block2: 'assets/map/block2.png',
    block3: 'assets/map/block3.png',
    bigBoat: 'assets/map/big_boat.png',
    manhIdle: 'assets/sprites/manh_idle.png',
    manhRun: 'assets/sprites/manh_run.png',
    manhJump: 'assets/sprites/manh_jump.png',
    manhShoot: 'assets/sprites/manh_shoot.png',
    manhDie: 'assets/sprites/manh_die.png',
    crabIdle: 'assets/sprites/crab_idle.png',
    crabAtk: 'assets/sprites/crab_atk.png',
    crabDie: 'assets/sprites/crab_die.png',
    bossIdle: 'assets/sprites/boss_idle.png',
    bossRun: 'assets/sprites/boss_run.png',
    bossJump: 'assets/sprites/boss_jump.png',
    bossAtk: 'assets/sprites/boss_atk.png',
    bossDie: 'assets/sprites/boss_die.png'
  };

  const assets = {};
  function loadAssets(onDone) {
    const entries = Object.entries(ASSET_MANIFEST);
    let loaded = 0;
    for (const [key, src] of entries) {
      const img = new Image();
      img.onload = img.onerror = () => {
        loaded++;
        const pct = Math.round((loaded / entries.length) * 100);
        loadingFill.style.width = pct + '%';
        loadingText.textContent = `Đang tải đồ họa... ${pct}%`;
        if (loaded === entries.length) onDone();
      };
      img.src = src;
      assets[key] = img;
    }
  }

  // --- Level Geometry (Matched to Demo Map Chợ nổi) ---
  const PLATFORMS = [
    { id: 'pier', x: 0, y: 926, w: 1135, h: 120, oneWay: false },
    { id: 'pierRock', x: 1135, y: 1090, w: 280, h: 60, oneWay: true },
    { id: 'block2', x: 1755, y: 892, w: 455, h: 120, oneWay: false },
    { id: 'block3', x: 2685, y: 912, w: 1125, h: 120, oneWay: false },
    { id: 'boatBow', x: 4135, y: 1132, w: 350, h: 60, oneWay: false },
    { id: 'boatCrate', x: 4415, y: 1006, w: 205, h: 28, oneWay: true },
    { id: 'boatBarrel', x: 4520, y: 696, w: 315, h: 28, oneWay: true },
    { id: 'boatRoof', x: 4725, y: 730, w: 2100, h: 30, oneWay: true },
    { id: 'boatDeck', x: 4460, y: 1102, w: 2920, h: 120, oneWay: false },
    { id: 'boatStern', x: 7360, y: 1140, w: 180, h: 50, oneWay: true }
  ];

  // --- Input State (Keyboard + Multi-touch) ---
  const keys = {};
  const touch = { left: false, right: false };
  let jumpPressedBuffer = 0;
  let shootPressed = false;
  let ultPressed = false;

  function toggleAmmoMode() {
    if (!state.running || state.ended || state.paused) return;
    const p = state.player;
    p.ammoMode = p.ammoMode === 1 ? 3 : 1;
    swapBadge.textContent = p.ammoMode === 3 ? '3x' : '1x';
    addFloatingText(p.x, p.y - p.h - 15, p.ammoMode === 3 ? 'ĐẠN CHÙM 3 TIA!' : 'ĐẠN ĐƠN NHANH!', '#38bdf8', 24);
    sfx.jump();
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    if (!keys[code]) {
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        jumpPressedBuffer = 0.14;
      }
      if (code === 'KeyJ') shootPressed = true;
      if (code === 'KeyK' || code === 'KeyU') ultPressed = true;
      if (code === 'KeyQ') toggleAmmoMode();
      if (code === 'KeyM') sfx.toggleMute();
      if (code === 'Escape' && state.running && !state.ended) togglePauseMenu();
      if (code === 'KeyR' && state.running) startGame();
    }
    keys[code] = true;
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0 && state.running && !state.ended && !state.paused) {
      sfx.init();
      shootPressed = true;
    }
  });

  // Multi-touch helper for hold buttons (Left / Right)
  function bindHoldButton(btn, onChange) {
    const activePointers = new Set();
    const down = (e) => {
      e.preventDefault();
      sfx.init();
      activePointers.add(e.pointerId);
      btn.classList.add('pressed');
      onChange(true);
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    };
    const up = (e) => {
      e.preventDefault();
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) {
        btn.classList.remove('pressed');
        onChange(false);
      }
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function bindTapButton(btn, onTap) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sfx.init();
      btn.classList.add('pressed');
      onTap();
    });
    const clear = () => btn.classList.remove('pressed');
    btn.addEventListener('pointerup', clear);
    btn.addEventListener('pointercancel', clear);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  bindHoldButton(btnLeft, (v) => { touch.left = v; });
  bindHoldButton(btnRight, (v) => { touch.right = v; });
  bindTapButton(btnUp, () => { jumpPressedBuffer = 0.14; });
  bindTapButton(btnAtk, () => {
    if (state.running && !state.ended && !state.paused) shootPressed = true;
  });
  bindTapButton(btnUlt, () => {
    if (state.running && !state.ended && !state.paused) ultPressed = true;
  });
  bindTapButton(btnSwap, () => toggleAmmoMode());

  function togglePauseMenu(forceState) {
    if (!state.running || state.ended) return;
    state.paused = forceState !== undefined ? forceState : !state.paused;
    overlaySetting.classList.add('hidden');
    if (state.paused) {
      menuScoreEl.textContent = state.score;
      menuCrabsEl.textContent = state.crabsKilled;
      overlayMenu.classList.remove('hidden');
    } else {
      overlayMenu.classList.add('hidden');
    }
  }

  btnMenu.addEventListener('click', () => togglePauseMenu());
  btnResume.addEventListener('click', () => togglePauseMenu(false));
  btnRestartMenu.addEventListener('click', () => startGame());

  btnSetting.addEventListener('click', () => {
    if (!state.running || state.ended) return;
    state.paused = true;
    overlayMenu.classList.add('hidden');
    overlaySetting.classList.remove('hidden');
  });
  btnCloseSetting.addEventListener('click', () => {
    overlaySetting.classList.add('hidden');
    state.paused = false;
  });
  btnToggleSound.addEventListener('click', () => sfx.toggleMute());

  // --- Game State ---
  const state = {
    running: false,
    paused: false,
    ended: false,
    time: 0,
    score: 0,
    crabsKilled: 0,
    shake: 0,
    hitStop: 0,
    bannerText: '',
    bannerTimer: 0,
    cam: { x: 0, y: 380, zoom: 0.72 },
    player: null,
    crabs: [],
    boss: null,
    projectiles: [],
    enemyProjectiles: [],
    particles: [],
    floatingTexts: [],
    pickups: []
  };

  function createPlayer() {
    return {
      x: 340,
      y: 700,
      w: 84,
      h: 220,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      jumpsLeft: 2,
      coyoteTimer: 0,
      dropThroughTimer: 0,
      hp: 100,
      maxHp: 100,
      lives: 3,
      maxLives: 3,
      rage: 0,
      ammoMode: 1,
      invuln: 0,
      shootCooldown: 0,
      shootAnim: 0,
      ultBurstLeft: 0,
      ultBurstTick: 0,
      safeX: 340,
      safeY: 926,
      dead: false,
      animTime: 0,
      scaleX: 1,
      scaleY: 1
    };
  }

  function createCrabs() {
    return [
      { x: 1960, y: 892, minX: 1780, maxX: 2150, w: 125, h: 95, vx: 110, facing: -1, hp: 60, maxHp: 60, state: 'patrol', timer: 0, atkCooldown: 0, dead: false, deathTimer: 0, flash: 0 },
      { x: 3000, y: 912, minX: 2710, maxX: 3320, w: 125, h: 95, vx: -125, facing: -1, hp: 70, maxHp: 70, state: 'patrol', timer: 0, atkCooldown: 0, dead: false, deathTimer: 0, flash: 0 },
      { x: 3560, y: 912, minX: 3180, maxX: 3760, w: 125, h: 95, vx: 130, facing: 1, hp: 70, maxHp: 70, state: 'patrol', timer: 0, atkCooldown: 0, dead: false, deathTimer: 0, flash: 0 },
      { x: 4950, y: 1102, minX: 4650, maxX: 5450, w: 130, h: 98, vx: -135, facing: -1, hp: 80, maxHp: 80, state: 'patrol', timer: 0, atkCooldown: 0, dead: false, deathTimer: 0, flash: 0 }
    ];
  }

  function createBoss() {
    return {
      active: false,
      x: 6650,
      y: 1102,
      w: 230,
      h: 265,
      vx: 0,
      vy: 0,
      facing: -1,
      grounded: true,
      hp: 650,
      maxHp: 650,
      state: 'idle',
      stateTimer: 1.0,
      atkCooldown: 1.4,
      jumpCooldown: 4.5,
      hasSlammed: false,
      didShootWave: false,
      dead: false,
      deathTimer: 0,
      flash: 0,
      animTime: 0
    };
  }

  function showBanner(text, dur = 2.6) {
    state.bannerText = text;
    state.bannerTimer = dur;
  }

  function addFloatingText(x, y, text, color = '#fff', size = 26) {
    state.floatingTexts.push({ x, y, text, color, size, vy: -75, life: 0.9, maxLife: 0.9 });
  }

  function spawnParticles(x, y, color, count = 10, speed = 260, gravity = 600) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        r: 4 + Math.random() * 6,
        color,
        gravity,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7
      });
    }
  }

  function tryLockLandscape() {
    try {
      const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
      if (isTouch && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    } catch (_) {}
  }

  function startGame() {
    sfx.init();
    tryLockLandscape();

    state.running = true;
    state.paused = false;
    state.ended = false;
    state.time = 0;
    state.score = 0;
    state.crabsKilled = 0;
    state.shake = 0;
    state.hitStop = 0;
    state.player = createPlayer();
    state.crabs = createCrabs();
    state.boss = createBoss();
    state.projectiles = [];
    state.enemyProjectiles = [];
    state.particles = [];
    state.floatingTexts = [];
    state.pickups = [];
    swapBadge.textContent = '1x';

    overlayStart.classList.add('hidden');
    overlayMenu.classList.add('hidden');
    overlaySetting.classList.add('hidden');
    overlayEnd.classList.add('hidden');
    hudEl.classList.remove('hidden');
    controlsBarEl.classList.remove('hidden');
    bossHudEl.classList.add('hidden');

    showBanner('MÀN 1: CHỢ NỔI — TIẾN LÊN THUYỀN LỚN!', 2.6);
    updateHUD();
  }

  function endGame(victory) {
    state.ended = true;
    overlayEnd.classList.remove('hidden');
    if (victory) {
      sfx.win();
      endTag.textContent = 'CHIẾN THẮNG!';
      endTitle.textContent = 'HẠ GỤC BOSS CÁ TRÊ!';
      endDesc.textContent = `Mạnh đã quét sạch bến Chợ Nổi! Điểm: ${state.score} • Cua hạ: ${state.crabsKilled} • Thời gian: ${state.time.toFixed(1)}s`;
    } else {
      endTag.textContent = 'THẤT BẠI!';
      endTitle.textContent = 'MẠNH ĐÃ GỤC NGÃ!';
      endDesc.textContent = `Hết 3 tim rồi anh ơi, thử lại phục thù Boss Cá Trê ngay! Điểm: ${state.score}`;
    }
  }

  function updateHUD() {
    const p = state.player;
    const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
    hpFillEl.style.width = hpPct + '%';

    const ragePct = Math.min(100, Math.round(p.rage));
    rageFillEl.style.width = ragePct + '%';
    ultBadge.textContent = ragePct >= 100 ? 'MAX' : ragePct + '%';
    btnUlt.classList.toggle('ready', ragePct >= 100);
    btnUlt.classList.toggle('locked', ragePct < 100);

    const heartEls = heartsRowEl.children;
    for (let i = 0; i < heartEls.length; i++) {
      heartEls[i].classList.toggle('lost', i >= p.lives);
    }

    if (state.boss && state.boss.active) {
      bossHudEl.classList.remove('hidden');
      const bPct = Math.max(0, (state.boss.hp / state.boss.maxHp) * 100);
      bossHpFillEl.style.width = bPct + '%';
    }
  }

  // --- Physics Helpers ---
  function resolvePlatforms(entity, prevBottom, ignoreOneWay = false) {
    entity.grounded = false;
    const left = entity.x - entity.w * 0.42;
    const right = entity.x + entity.w * 0.42;

    if (entity.vy >= 0) {
      for (const plat of PLATFORMS) {
        if (plat.oneWay && ignoreOneWay) continue;
        if (right > plat.x && left < plat.x + plat.w) {
          if (prevBottom <= plat.y + 18 && entity.y >= plat.y) {
            entity.y = plat.y;
            entity.vy = 0;
            entity.grounded = true;
            return plat;
          }
        }
      }
    }
    return null;
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function damagePlayer(amount, knockDir = 0) {
    const p = state.player;
    if (p.dead || p.invuln > 0) return;
    p.hp = Math.max(0, p.hp - amount);
    p.invuln = 1.05;
    p.vy = -420;
    p.vx = knockDir * 340;
    state.shake = Math.max(state.shake, 14);
    sfx.hurt();
    addFloatingText(p.x, p.y - p.h - 20, `-${amount}`, '#ef4444', 30);
    spawnParticles(p.x, p.y - p.h * 0.5, '#ef4444', 14, 300);

    if (p.hp <= 0) {
      p.lives--;
      if (p.lives > 0) {
        p.hp = p.maxHp;
        p.invuln = 1.6;
        addFloatingText(p.x, p.y - p.h - 55, 'MẤT 1 TIM!', '#fbbf24', 28);
      } else {
        p.dead = true;
        p.vx = 0;
        setTimeout(() => endGame(false), 1100);
      }
    }
  }

  function fireSlingshot(isUlt = false) {
    const p = state.player;
    const dir = p.facing;
    const muzzleX = p.x + dir * 56;
    const muzzleY = p.y - p.h * 0.62;
    p.shootAnim = 0.22;

    if (isUlt) {
      sfx.ult();
      state.shake = Math.max(state.shake, 10);
      for (let spread = -1; spread <= 1; spread++) {
        state.projectiles.push({
          x: muzzleX,
          y: muzzleY,
          vx: dir * 1080,
          vy: spread * 140 - 30,
          r: 18,
          dmg: 45,
          isUlt: true,
          life: 1.5
        });
      }
      spawnParticles(muzzleX, muzzleY, '#fbbf24', 14, 280, 100);
    } else if (p.ammoMode === 3) {
      sfx.shoot();
      for (let spread = -1; spread <= 1; spread++) {
        state.projectiles.push({
          x: muzzleX,
          y: muzzleY,
          vx: dir * 880,
          vy: spread * 125 - 25,
          r: 8,
          dmg: 12,
          isUlt: false,
          life: 0.95
        });
      }
      spawnParticles(muzzleX, muzzleY, '#38bdf8', 7, 180, 100);
    } else {
      sfx.shoot();
      state.projectiles.push({
        x: muzzleX,
        y: muzzleY,
        vx: dir * 980,
        vy: -35,
        r: 10,
        dmg: 22,
        isUlt: false,
        life: 1.25
      });
      spawnParticles(muzzleX, muzzleY, '#fde68a', 5, 160, 100);
    }
  }

  // --- Update Loop ---
  function update(dt) {
    if (!state.running || state.paused) return;
    if (state.hitStop > 0) {
      state.hitStop -= dt;
      return;
    }

    if (!state.ended) state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 45);
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    const p = state.player;
    p.animTime += dt;
    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

    if (!p.dead && !state.ended) {
      let move = 0;
      if (keys.KeyA || keys.ArrowLeft || touch.left) move -= 1;
      if (keys.KeyD || keys.ArrowRight || touch.right) move += 1;

      const targetVx = move * 520;
      const accel = p.grounded ? 3400 : 2200;
      if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
      else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);

      if (move !== 0) p.facing = move;

      if ((keys.KeyS || keys.ArrowDown) && (keys.Space || keys.KeyW || keys.ArrowUp)) {
        p.dropThroughTimer = 0.22;
        jumpPressedBuffer = 0;
      }
      if (p.dropThroughTimer > 0) p.dropThroughTimer -= dt;

      if (p.grounded) {
        p.coyoteTimer = 0.11;
        p.jumpsLeft = 2;
      } else {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      if (jumpPressedBuffer > 0) {
        jumpPressedBuffer -= dt;
        if (p.coyoteTimer > 0 || p.jumpsLeft > 0) {
          const isDouble = p.coyoteTimer <= 0;
          p.vy = isDouble ? -820 : -870;
          p.grounded = false;
          p.coyoteTimer = 0;
          p.jumpsLeft = isDouble ? 0 : 1;
          jumpPressedBuffer = 0;
          p.scaleX = 0.82;
          p.scaleY = 1.22;
          sfx.jump();
          spawnParticles(p.x, p.y, isDouble ? '#bae6fd' : '#e2e8f0', 8, 190, 350);
        }
      }

      if (p.shootCooldown > 0) p.shootCooldown -= dt;
      if (p.shootAnim > 0) p.shootAnim -= dt;
      if (shootPressed && p.shootCooldown <= 0) {
        fireSlingshot(false);
        p.shootCooldown = p.ammoMode === 3 ? 0.34 : 0.24;
      }
      shootPressed = false;

      if (ultPressed && p.rage >= 100) {
        p.rage = 0;
        p.ultBurstLeft = 4;
        p.ultBurstTick = 0;
        showBanner('🔥 CHIÊU NỘ: BÃO NÁ THẦN CÔNG! 🔥', 1.6);
      }
      ultPressed = false;

      if (p.ultBurstLeft > 0) {
        p.ultBurstTick -= dt;
        if (p.ultBurstTick <= 0) {
          fireSlingshot(true);
          p.ultBurstLeft--;
          p.ultBurstTick = 0.13;
        }
      }

      if (p.invuln > 0) p.invuln -= dt;
    }

    const prevBottom = p.y;
    const wasGrounded = p.grounded;
    p.vy = Math.min(1300, p.vy + GRAVITY * dt);
    p.x = Math.max(50, Math.min(WORLD_W - 60, p.x + p.vx * dt));
    p.y += p.vy * dt;

    const landedPlat = resolvePlatforms(p, prevBottom, p.dropThroughTimer > 0);
    if (landedPlat && !wasGrounded) {
      p.scaleX = 1.18;
      p.scaleY = 0.84;
      spawnParticles(p.x, p.y, '#cbd5e1', 6, 140, 300);
      if (!landedPlat.oneWay) {
        p.safeX = Math.max(landedPlat.x + 60, Math.min(landedPlat.x + landedPlat.w - 60, p.x));
        p.safeY = landedPlat.y;
      }
    }

    if (p.y > WATER_Y + 45 && !p.dead) {
      sfx.splash();
      spawnParticles(p.x, WATER_Y, '#7dd3fc', 18, 360, 700);
      damagePlayer(25, 0);
      if (!p.dead) {
        p.x = p.safeX;
        p.y = p.safeY - 40;
        p.vx = 0;
        p.vy = 0;
      }
    }

    const boss = state.boss;
    if (!boss.active && !boss.dead && p.x > 5050) {
      boss.active = true;
      sfx.bossRoar();
      state.shake = 16;
      showBanner('⚠️ BOSS XUẤT HIỆN: CÁ TRÊ KHỔNG LỒ! ⚠️', 2.6);
    }

    for (const c of state.crabs) {
      if (c.dead) {
        c.deathTimer += dt;
        continue;
      }
      if (c.flash > 0) c.flash -= dt;
      if (c.atkCooldown > 0) c.atkCooldown -= dt;

      const distToP = Math.abs(p.x - c.x);
      const dyToP = Math.abs(p.y - c.y);

      if (c.state === 'patrol') {
        c.x += c.vx * dt;
        if (c.x <= c.minX) { c.x = c.minX; c.vx = Math.abs(c.vx); }
        if (c.x >= c.maxX) { c.x = c.maxX; c.vx = -Math.abs(c.vx); }
        c.facing = c.vx >= 0 ? 1 : -1;

        if (!p.dead && distToP < 250 && dyToP < 130 && c.atkCooldown <= 0) {
          c.state = 'attack';
          c.timer = 0.55;
          c.facing = p.x >= c.x ? 1 : -1;
        }
      } else if (c.state === 'attack') {
        c.timer -= dt;
        c.x = Math.max(c.minX, Math.min(c.maxX, c.x + c.facing * 260 * dt));
        if (c.timer <= 0) {
          c.state = 'patrol';
          c.atkCooldown = 1.1;
        }
      }

      if (!p.dead && rectsOverlap(p.x - 32, p.y - p.h * 0.85, 64, p.h * 0.8, c.x - 48, c.y - c.h * 0.85, 96, c.h * 0.85)) {
        damagePlayer(14, p.x >= c.x ? 1 : -1);
      }
    }

    if (boss.active && !boss.dead) {
      boss.animTime += dt;
      if (boss.flash > 0) boss.flash -= dt;
      const enraged = boss.hp <= boss.maxHp * 0.5;
      const speedMult = enraged ? 1.32 : 1.0;

      boss.atkCooldown -= dt;
      boss.jumpCooldown -= dt;
      boss.stateTimer -= dt;

      if (boss.state === 'idle') {
        boss.vx = 0;
        boss.facing = p.x >= boss.x ? 1 : -1;
        if (boss.stateTimer <= 0) boss.state = 'chase';
      } else if (boss.state === 'chase') {
        const dx = p.x - boss.x;
        boss.facing = dx >= 0 ? 1 : -1;
        boss.vx = boss.facing * 240 * speedMult;

        if (boss.jumpCooldown <= 0 && (Math.abs(dx) > 360 || p.y < 850)) {
          boss.state = 'jump';
          boss.vy = -960;
          boss.vx = Math.max(-520, Math.min(520, dx * 1.15));
          boss.grounded = false;
          boss.hasSlammed = false;
          boss.jumpCooldown = enraged ? 3.2 : 4.5;
          sfx.bossRoar();
        } else if (boss.atkCooldown <= 0 && Math.abs(dx) < 520) {
          boss.state = 'atk';
          boss.stateTimer = 0.65 / speedMult;
          boss.didShootWave = false;
          boss.vx = 0;
          boss.atkCooldown = enraged ? 1.5 : 2.1;
        }
      } else if (boss.state === 'atk') {
        boss.vx = 0;
        if (!boss.didShootWave && boss.stateTimer < 0.35) {
          boss.didShootWave = true;
          sfx.shoot();
          state.enemyProjectiles.push({
            x: boss.x + boss.facing * 110,
            y: boss.y - 75,
            vx: boss.facing * (enraged ? 560 : 450),
            vy: 0,
            r: 28,
            dmg: 18,
            life: 2.2
          });
          spawnParticles(boss.x + boss.facing * 110, boss.y - 75, '#4ade80', 12, 240);
        }
        if (boss.stateTimer <= 0) boss.state = 'chase';
      }

      const bPrevBottom = boss.y;
      boss.vy = Math.min(1400, boss.vy + GRAVITY * dt);
      boss.x = Math.max(4600, Math.min(7260, boss.x + boss.vx * dt));
      boss.y += boss.vy * dt;

      if (boss.y >= 1102 && bPrevBottom <= 1120 && boss.vy >= 0) {
        boss.y = 1102;
        boss.vy = 0;
        if (!boss.grounded && boss.state === 'jump' && !boss.hasSlammed) {
          boss.hasSlammed = true;
          state.shake = 20;
          sfx.hit();
          spawnParticles(boss.x, boss.y, '#86efac', 22, 420, 500);
          for (const dir of [-1, 1]) {
            state.enemyProjectiles.push({
              x: boss.x + dir * 60,
              y: boss.y - 34,
              vx: dir * 420,
              vy: 0,
              r: 20,
              dmg: 15,
              life: 1.5
            });
          }
          boss.state = 'idle';
          boss.stateTimer = 0.55;
        }
        boss.grounded = true;
      }

      if (!p.dead && rectsOverlap(p.x - 32, p.y - p.h * 0.85, 64, p.h * 0.8, boss.x - 85, boss.y - boss.h * 0.85, 170, boss.h * 0.85)) {
        damagePlayer(20, p.x >= boss.x ? 1 : -1);
      }
    } else if (boss.dead) {
      boss.deathTimer += dt;
    }

    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.life -= dt;
      pr.vy += (pr.isUlt ? 120 : 280) * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      let hit = false;
      for (const c of state.crabs) {
        if (c.dead) continue;
        if (rectsOverlap(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, c.x - 55, c.y - c.h, 110, c.h)) {
          c.hp -= pr.dmg;
          c.flash = 0.12;
          hit = true;
          sfx.hit();
          p.rage = Math.min(100, p.rage + (pr.isUlt ? 0 : 12));
          addFloatingText(c.x, c.y - c.h - 10, `-${pr.dmg}`, pr.isUlt ? '#fbbf24' : '#fff', pr.isUlt ? 32 : 24);
          spawnParticles(pr.x, pr.y, pr.isUlt ? '#f59e0b' : '#fde047', 10, 260);
          if (c.hp <= 0) {
            c.dead = true;
            state.crabsKilled++;
            state.score += 100;
            state.hitStop = 0.04;
            state.pickups.push({ x: c.x, y: c.y - 25, vy: -260, type: 'heal', life: 12 });
            addFloatingText(c.x, c.y - 120, '+100', '#4ade80', 28);
          }
          break;
        }
      }

      if (!hit && boss.active && !boss.dead) {
        if (rectsOverlap(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, boss.x - 95, boss.y - boss.h, 190, boss.h)) {
          boss.hp -= pr.dmg;
          boss.flash = 0.1;
          hit = true;
          sfx.hit();
          p.rage = Math.min(100, p.rage + (pr.isUlt ? 0 : 8));
          state.score += 25;
          addFloatingText(pr.x, pr.y - 30, `-${pr.dmg}`, pr.isUlt ? '#fbbf24' : '#fca5a5', pr.isUlt ? 34 : 24);
          spawnParticles(pr.x, pr.y, pr.isUlt ? '#fbbf24' : '#4ade80', 10, 280);
          if (boss.hp <= 0) {
            boss.hp = 0;
            boss.dead = true;
            boss.state = 'dead';
            state.score += 1000;
            state.shake = 24;
            state.hitStop = 0.12;
            spawnParticles(boss.x, boss.y - 100, '#fbbf24', 36, 480, 300);
            setTimeout(() => endGame(true), 1300);
          }
        }
      }

      if (hit || pr.life <= 0 || pr.y > WATER_Y + 30) {
        state.projectiles.splice(i, 1);
      }
    }

    for (let i = state.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = state.enemyProjectiles[i];
      ep.life -= dt;
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;
      if (!p.dead && rectsOverlap(ep.x - ep.r, ep.y - ep.r, ep.r * 2, ep.r * 2, p.x - 30, p.y - p.h * 0.85, 60, p.h * 0.85)) {
        damagePlayer(ep.dmg, ep.vx >= 0 ? 1 : -1);
        state.enemyProjectiles.splice(i, 1);
        continue;
      }
      if (ep.life <= 0) state.enemyProjectiles.splice(i, 1);
    }

    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pk = state.pickups[i];
      pk.life -= dt;
      pk.vy = Math.min(800, pk.vy + 1400 * dt);
      pk.y += pk.vy * dt;
      for (const plat of PLATFORMS) {
        if (pk.x > plat.x && pk.x < plat.x + plat.w && pk.y >= plat.y && pk.y <= plat.y + 40 && pk.vy >= 0) {
          pk.y = plat.y;
          pk.vy = 0;
        }
      }
      if (!p.dead && Math.hypot(p.x - pk.x, (p.y - p.h * 0.4) - (pk.y - 20)) < 75) {
        p.hp = Math.min(p.maxHp, p.hp + 20);
        p.rage = Math.min(100, p.rage + 15);
        addFloatingText(p.x, p.y - p.h, '+20 HP', '#4ade80', 26);
        sfx.jump();
        state.pickups.splice(i, 1);
        continue;
      }
      if (pk.life <= 0) state.pickups.splice(i, 1);
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }

    const viewW = canvas.width / state.cam.zoom;
    const viewH = canvas.height / state.cam.zoom;
    const lookAhead = p.facing * 150;
    const targetCamX = Math.max(0, Math.min(WORLD_W - viewW, p.x + lookAhead - viewW * 0.44));
    const targetCamY = Math.max(0, Math.min(WORLD_H - viewH, p.y - viewH * 0.68));
    state.cam.x += (targetCamX - state.cam.x) * Math.min(1, dt * 6.5);
    state.cam.y += (targetCamY - state.cam.y) * Math.min(1, dt * 5.0);

    updateHUD();
  }

  // --- Render Helpers ---
  function drawSpriteBottomCenter(img, x, y, targetH, facing = 1, bobY = 0, rot = 0, scaleX = 1, scaleY = 1, alpha = 1) {
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    const drawH = targetH;
    const drawW = drawH * ratio;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y + bobY);
    if (rot) ctx.rotate(rot);
    ctx.scale(facing * scaleX, scaleY);
    ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  }

  function render() {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    state.cam.zoom = Math.max(0.45, Math.min(0.95, H / 1020));
    const zoom = state.cam.zoom;

    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 2 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 2 : 0;

    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-state.cam.x + shakeX, -state.cam.y + shakeY);

    if (assets.skyWater) {
      ctx.drawImage(assets.skyWater, state.cam.x - 40, 0, (W / zoom) + 80, WORLD_H);
    }

    if (assets.bridge) {
      const px = state.cam.x * 0.62;
      ctx.drawImage(assets.bridge, px, 263);
    }

    if (assets.smallBoat) {
      const boatOffsets = [1320, 2450, 3620, 5200];
      for (let i = 0; i < boatOffsets.length; i++) {
        const bx = boatOffsets[i] + state.cam.x * 0.25;
        const by = 805 + Math.sin(state.time * 2 + i) * 5;
        ctx.drawImage(assets.smallBoat, bx, by);
      }
    }

    if (assets.huts) ctx.drawImage(assets.huts, 0, 0);
    if (assets.startBack) ctx.drawImage(assets.startBack, 0, 696);
    if (assets.block2) ctx.drawImage(assets.block2, 1736, 844);
    if (assets.block3) ctx.drawImage(assets.block3, 2668, 872);
    if (assets.bigBoat) ctx.drawImage(assets.bigBoat, 4064, 637);

    for (const pk of state.pickups) {
      const pulse = 1 + Math.sin(state.time * 7) * 0.12;
      ctx.save();
      ctx.translate(pk.x, pk.y - 22);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', 0, 1);
      ctx.restore();
    }

    for (const c of state.crabs) {
      if (c.dead && c.deathTimer > 0.7) continue;
      const alpha = c.dead ? Math.max(0, 1 - c.deathTimer / 0.7) : 1;
      const img = c.dead ? assets.crabDie : (c.state === 'attack' ? assets.crabAtk : assets.crabIdle);
      const bob = (!c.dead && c.state === 'patrol') ? Math.abs(Math.sin(state.time * 12)) * -7 : 0;
      const rot = (!c.dead && c.state === 'patrol') ? Math.sin(state.time * 12) * 0.05 : 0;
      drawSpriteBottomCenter(img, c.x, c.y, 128, c.facing, bob, rot, 1, 1, alpha);

      if (!c.dead && c.hp < c.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(c.x - 45, c.y - 140, 90, 10);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(c.x - 45, c.y - 140, 90 * (c.hp / c.maxHp), 10);
      }
    }

    const boss = state.boss;
    if (boss && (boss.active || boss.x - state.cam.x < W / zoom + 200)) {
      let bImg = assets.bossIdle;
      let bH = 290;
      let bBob = Math.sin(boss.animTime * 4) * 5;
      if (boss.dead) {
        bImg = assets.bossDie;
        bH = 140;
        bBob = 0;
      } else if (boss.state === 'jump') {
        bImg = assets.bossJump;
        bH = 340;
        bBob = 0;
      } else if (boss.state === 'atk') {
        bImg = assets.bossAtk;
        bH = 285;
      } else if (boss.state === 'chase') {
        bImg = assets.bossRun;
        bH = 305;
        bBob = Math.abs(Math.sin(boss.animTime * 10)) * -12;
      }
      const bAlpha = boss.dead ? Math.max(0.25, 1 - boss.deathTimer * 0.4) : 1;
      drawSpriteBottomCenter(bImg, boss.x, boss.y, bH, boss.facing, bBob, 0, 1, 1, bAlpha);
    }

    const p = state.player;
    if (p) {
      const blink = p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0;
      if (!blink) {
        let pImg = assets.manhIdle;
        let pH = 250;
        let pBob = Math.sin(p.animTime * 3.5) * 3;
        let pRot = 0;

        if (p.dead) {
          pImg = assets.manhDie;
          pH = 105;
          pBob = 0;
        } else if (p.shootAnim > 0) {
          pImg = assets.manhShoot;
          pH = 250;
          pBob = 0;
        } else if (!p.grounded) {
          pImg = assets.manhJump;
          pH = 255;
          pBob = 0;
          pRot = p.vy * 0.00018 * p.facing;
        } else if (Math.abs(p.vx) > 40) {
          pImg = assets.manhRun;
          pH = 250;
          pBob = Math.abs(Math.sin(p.animTime * 15)) * -11;
          pRot = p.facing * 0.06;
        }

        drawSpriteBottomCenter(pImg, p.x, p.y, pH, p.facing, pBob, pRot, p.scaleX, p.scaleY, 1);
      }
    }

    if (assets.startFront) ctx.drawImage(assets.startFront, 0, 696);

    for (const pr of state.projectiles) {
      ctx.save();
      ctx.fillStyle = pr.isUlt ? '#fbbf24' : '#fef08a';
      ctx.shadowColor = pr.isUlt ? '#f97316' : '#facc15';
      ctx.shadowBlur = pr.isUlt ? 24 : 12;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ep of state.enemyProjectiles) {
      ctx.save();
      ctx.fillStyle = '#4ade80';
      ctx.shadowColor = '#16a34a';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, ep.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#dcfce7';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = `900 ${ft.size}px 'Segoe UI', sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    if (state.bannerTimer > 0 && state.bannerText) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.bannerTimer * 1.8);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      const bw = Math.min(W - 40, 520);
      const bx = (W - bw) / 2;
      const by = H * 0.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 46, 14);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 16px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.bannerText, W / 2, by + 23);
      ctx.restore();
    }
  }

  // --- Main Loop ---
  let lastTs = 0;
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  btnPlay.addEventListener('click', startGame);
  btnPlayAgain.addEventListener('click', startGame);

  loadAssets(() => {
    loadingBox.classList.add('hidden');
    btnPlay.classList.remove('hidden');
    requestAnimationFrame(loop);
  });
})();
