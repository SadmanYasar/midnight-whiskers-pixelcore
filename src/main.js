import './style.css';
import * as THREE from 'three';
import { inject } from '@vercel/analytics';
import { AudioSys } from './audio.js';
import { setupNocturnalLighting } from './lighting.js';
import { PixelcoreComposer } from './pixelcorePass.js';
import { splatSharedUniforms } from './splatRenderer.js';
import { buildDioramaWorld } from './world.js';
import { createTouchControls } from './touchControls.js';
import { createPawLoader } from './pawLoader.js';

// Initialize Vercel Web Analytics
inject();

// =============================================================================
// 1. RENDERER, SCENE, NOCTURNAL IBL + RECTAREALIGHTS & EFFECTCOMPOSER
// =============================================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050910);
scene.fog = new THREE.FogExp2(0x050910, 0.020);

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
  stencil: false
});
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.className = 'webgl-canvas';
container.appendChild(renderer.domElement);

// Orthographic Isometric Camera matching the reference framing & proportion
let FRUSTUM = 8.4;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
let camYaw = -0.20;
let targetCamYaw = camYaw;
const camDist = 26;
const camHeight = 11.4;
const camTarget = new THREE.Vector3(-0.3, 1.35, -3.0);

const lighting = setupNocturnalLighting(renderer, scene);
let pixelSize = 3;
const composer = new PixelcoreComposer(renderer, scene, camera, pixelSize);

function updateResolution() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  composer.resize(w, h);
  splatSharedUniforms.uViewport.value.set(composer.pixelW, composer.pixelH);

  const aspect = w / Math.max(1, h);
  camera.left = (-FRUSTUM * aspect) / 2;
  camera.right = (FRUSTUM * aspect) / 2;
  camera.top = FRUSTUM / 2;
  camera.bottom = -FRUSTUM / 2;
  camera.updateProjectionMatrix();
}
updateResolution();

// Mount 3D Low-Poly Cat Paw Loader immediately on frame 1
const pawLoader = createPawLoader(document.getElementById('paw-canvas'));
const loadingPips = Array.from(document.querySelectorAll('#loading-pips span'));
const loadingPctEl = document.getElementById('loading-pct');

function setLoadProgress(ratio) {
  const clamped = Math.max(0, Math.min(1, ratio));
  loadingPctEl.textContent = `${Math.round(clamped * 100)}%`;
  const litCount = Math.round(clamped * loadingPips.length);
  loadingPips.forEach((pip, idx) => pip.classList.toggle('lit', idx < litCount));
}
setLoadProgress(0.15);

// =============================================================================
// 2. BOOT DIORAMA WORLD, MENU STATE & GAMEPLAY
// =============================================================================
async function init() {
  let audioRatio = 0;
  let worldRatio = 0;
  const syncProgress = () => setLoadProgress(0.15 + worldRatio * 0.55 + audioRatio * 0.30);

  const [W] = await Promise.all([
    buildDioramaWorld(scene).then((res) => {
      worldRatio = 1;
      syncProgress();
      return res;
    }),
    AudioSys.preload((r) => {
      audioRatio = r;
      syncProgress();
    })
  ]);

  setLoadProgress(1);
  composer.setOccludables(W.occludables);
  document.getElementById('player-portrait').innerHTML = W.portraits.player;

  // Transition Loading Screen -> Interactive Early-2000s Title Menu
  let inMenu = true;
  let hasEnteredGame = false;
  pawLoader.setMode('idle');
  document.getElementById('loading-bar-wrap').classList.add('hidden');
  document.getElementById('menu-actions').classList.remove('hidden');

  const titleScreen = document.getElementById('title-screen');
  const gameplayEls = document.querySelectorAll('.gameplay-ui');
  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const menuItems = Array.from(document.querySelectorAll('#menu-list .menu-item'));
  const howtoPanel = document.getElementById('howto-panel');
  const menuSysPanel = document.getElementById('menu-sys-panel');
  let activeMenuIdx = 0;

  function setActiveMenu(idx) {
    activeMenuIdx = (idx + menuItems.length) % menuItems.length;
    menuItems.forEach((el, i) => el.classList.toggle('active', i === activeMenuIdx));
  }

  function startStroll() {
    if (!inMenu) return;
    AudioSys.init();
    AudioSys.playUiConfirm();
    AudioSys.startAmbience();
    inMenu = false;
    hasEnteredGame = true;
    titleScreen.classList.add('fade-out');
    setTimeout(() => {
      if (!inMenu) {
        titleScreen.classList.add('hidden');
        pawLoader.stop();
      }
    }, 360);

    gameplayEls.forEach((el) => {
      if (el.id === 'touch-controls' && !isTouchDevice) return;
      el.classList.remove('hidden');
    });
  }

  function openMenu() {
    if (inMenu) return;
    AudioSys.playUiConfirm();
    inMenu = true;
    titleScreen.classList.remove('hidden');
    requestAnimationFrame(() => titleScreen.classList.remove('fade-out'));
    pawLoader.setMode('idle');
    pawLoader.start();
    gameplayEls.forEach((el) => el.classList.add('hidden'));
  }

  menuItems.forEach((btn, idx) => {
    btn.addEventListener('mouseenter', () => {
      if (activeMenuIdx !== idx) {
        setActiveMenu(idx);
        AudioSys.playUiSelect();
      }
    });
  });

  document.getElementById('btn-start').addEventListener('click', startStroll);
  document.getElementById('btn-howto').addEventListener('click', () => {
    AudioSys.playUiConfirm();
    menuSysPanel.classList.add('hidden');
    howtoPanel.classList.toggle('hidden');
  });
  document.getElementById('btn-menu-sys').addEventListener('click', () => {
    AudioSys.playUiConfirm();
    howtoPanel.classList.add('hidden');
    menuSysPanel.classList.toggle('hidden');
  });
  document.getElementById('btn-open-menu').addEventListener('click', openMenu);

  const menuSfxToggle = document.getElementById('menu-sfx-toggle');
  const menuAmbToggle = document.getElementById('menu-amb-toggle');
  const hudAudioBtn = document.getElementById('btn-audio');

  function syncAudioButtons() {
    menuSfxToggle.textContent = AudioSys.muted ? 'OFF' : 'ON';
    menuSfxToggle.classList.toggle('active', !AudioSys.muted);
    hudAudioBtn.textContent = AudioSys.muted ? '🔇' : '🔊';

    menuAmbToggle.textContent = AudioSys.ambienceEnabled ? 'ON' : 'OFF';
    menuAmbToggle.classList.toggle('active', AudioSys.ambienceEnabled);
  }

  menuSfxToggle.addEventListener('click', () => {
    AudioSys.setMuted(!AudioSys.muted);
    syncAudioButtons();
    if (!AudioSys.muted) AudioSys.playUiSelect();
  });
  menuAmbToggle.addEventListener('click', () => {
    AudioSys.setAmbienceEnabled(!AudioSys.ambienceEnabled);
    syncAudioButtons();
    AudioSys.playUiSelect();
  });
  hudAudioBtn.addEventListener('click', () => {
    AudioSys.setMuted(!AudioSys.muted);
    syncAudioButtons();
    if (!AudioSys.muted) AudioSys.playUiSelect();
  });

  // ===========================================================================
  // FX, BUBBLES, TOASTS & PS2 DIALOGUE CONTROLLER
  // ===========================================================================
  const fxParticles = [];
  function spawnBurst(x, y, z, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: W.softGlowTex, color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      sp.position.set(x, y, z);
      sp.scale.setScalar(0.22);
      sp.layers.set(1);
      W.world.add(sp);
      fxParticles.push({
        sp,
        vx: (Math.random() - 0.5) * 2.5,
        vy: 1.4 + Math.random() * 2.0,
        vz: (Math.random() - 0.5) * 2.5,
        life: 0,
        max: 0.6 + Math.random() * 0.28
      });
    }
  }

  const worldOverlays = document.getElementById('world-overlays');
  const tmpProj = new THREE.Vector3();
  function spawnComicBubble(worldPos, text, borderCol = '#ffbe5c') {
    tmpProj.copy(worldPos).project(camera);
    const el = document.createElement('div');
    el.className = 'comic-bubble';
    el.style.borderColor = borderCol;
    el.style.left = `${(tmpProj.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-tmpProj.y * 0.5 + 0.5) * window.innerHeight}px`;
    el.textContent = text;
    worldOverlays.appendChild(el);
    setTimeout(() => el.remove(), 1550);
  }

  let toastTimer = null;
  function showToast(msg) {
    const box = document.getElementById('toast-box');
    box.textContent = msg;
    box.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.add('hidden'), 3200);
  }

  let activeDialog = null;
  let typeTimer = null;
  const dialogOverlay = document.getElementById('dialog-overlay');
  const dialogAvatar = document.getElementById('dialog-avatar');
  const dialogName = document.getElementById('dialog-name');
  const dialogRole = document.getElementById('dialog-role');
  const dialogText = document.getElementById('dialog-text');
  const dialogCaret = document.getElementById('dialog-caret');
  const dialogChoices = document.getElementById('dialog-choices');
  const metCats = new Set();

  function typeText(str, onDone) {
    clearInterval(typeTimer);
    dialogText.textContent = '';
    dialogCaret.classList.add('hidden');
    let i = 0;
    typeTimer = setInterval(() => {
      dialogText.textContent += str[i++];
      if (i % 3 === 0) AudioSys.playBlip(430);
      if (i >= str.length) {
        clearInterval(typeTimer);
        dialogCaret.classList.remove('hidden');
        onDone?.();
      }
    }, 16);
  }

  function openDialog(entity, isCat = false) {
    activeDialog = entity;
    AudioSys.playUiConfirm();
    if (isCat && !metCats.has(entity.id)) {
      metCats.add(entity.id);
      document.getElementById('hud-cats').textContent = `${metCats.size} / 2`;
    }
    dialogAvatar.innerHTML = entity.avatar;
    dialogName.textContent = entity.name;
    dialogRole.textContent = entity.role;
    dialogChoices.innerHTML = '';
    dialogOverlay.classList.remove('hidden');
    document.body.classList.add('dialog-open');

    typeText(entity.greeting, () => {
      entity.choices.forEach((ch) => {
        const btn = document.createElement('button');
        btn.className = 'px-btn choice-btn';
        btn.textContent = ch.label;
        btn.addEventListener('mouseenter', () => AudioSys.playUiSelect());
        btn.onclick = () => {
          if (ch.label.toLowerCase().includes('meow')) AudioSys.playMeow(isCat ? 1.15 : 1.0);
          else AudioSys.playUiConfirm();
          const pos = entity.group.position;
          spawnComicBubble(new THREE.Vector3(pos.x, 1.7, pos.z), ch.reaction, '#ff8fb3');
          spawnBurst(W.player.root.position.x, 0.9, W.player.root.position.z, 0xff8fab, 6);
          dialogChoices.innerHTML = '';
          typeText(ch.reply, () => {
            const closeBtn = document.createElement('button');
            closeBtn.className = 'px-btn choice-btn';
            closeBtn.style.background = 'linear-gradient(180deg, #7ef7f0 0%, #2ba8b8 100%)';
            closeBtn.style.color = '#041019';
            closeBtn.textContent = 'つづける CONTINUE [E]';
            closeBtn.onclick = () => {
              AudioSys.playUiConfirm();
              closeDialog();
            };
            dialogChoices.appendChild(closeBtn);
          });
        };
        dialogChoices.appendChild(btn);
      });
    });
  }

  function closeDialog() {
    clearInterval(typeTimer);
    activeDialog = null;
    dialogOverlay.classList.add('hidden');
    document.body.classList.remove('dialog-open');
  }

  // Gameplay State & Segmented 10-Pip Mood Gauge
  const keys = {};
  let catVelY = 0;
  let catGrounded = true;
  let walkCycle = 0;
  let stepTimer = 0;
  let zoomiesTimer = 0;
  let eatingTimer = 0;
  let fishAttractTimer = 0;
  let mood = 75;
  let treatsCount = 0;
  let catnipCount = 0;
  let nearbyTarget = null;

  const moodPips = Array.from(document.querySelectorAll('#mood-pips span'));
  function addMood(v) {
    mood = Math.min(100, Math.max(20, mood + v));
    const lit = Math.round((mood / 100) * moodPips.length);
    moodPips.forEach((pip, idx) => pip.classList.toggle('lit', idx < lit));
  }
  addMood(0);

  // Raycaster Click/Tap-to-Walk & Interact State
  const raycaster = new THREE.Raycaster();
  raycaster.layers.enableAll();
  const pointerNDC = new THREE.Vector2();
  let walkTarget = null;
  let pendingInteract = null;
  let markerPulse = 0;

  function triggerMeow() {
    if (inMenu) return;
    AudioSys.playMeow(zoomiesTimer > 0 ? 1.25 : 1.0);
    spawnComicBubble(
      new THREE.Vector3(W.player.root.position.x, W.player.root.position.y + 1.15, W.player.root.position.z),
      zoomiesTimer > 0 ? 'NYAAA!! ⚡' : 'Meow! ♪',
      '#5ee6ed'
    );
    if (Math.hypot(W.player.root.position.x - W.aqX, W.player.root.position.z - (W.aqZ + 2.2)) < 4.5) {
      fishAttractTimer = 4.2;
      showToast('🐠 さかなたちが こっちにきた! Fish swam up to the glass!');
    }
    W.aiCats.forEach((c) => {
      if (Math.hypot(W.player.root.position.x - c.group.position.x, W.player.root.position.z - c.group.position.z) < 5.0) {
        setTimeout(() => {
          AudioSys.playMeowReply();
          spawnComicBubble(new THREE.Vector3(c.group.position.x, 1.2, c.group.position.z), 'Mrrrow! 🐾', '#ff8fb3');
        }, 260);
      }
    });
  }

  function triggerJump() {
    if (inMenu || activeDialog) return;
    if (catGrounded) {
      catVelY = zoomiesTimer > 0 ? 8.2 : 6.0;
      catGrounded = false;
      AudioSys.playHop();
    }
  }

  function executeInteract(target) {
    if (!target || inMenu) return;
    if (target.type === 'human') openDialog(target.ref, false);
    else if (target.type === 'cat') openDialog(target.ref, true);
    else if (target.type === 'catnip') {
      const cn = target.ref;
      if (!cn.used) {
        cn.used = true;
        catnipCount++;
        document.getElementById('hud-catnip').textContent = `${catnipCount} / 3`;
      }
      zoomiesTimer = 10.0;
      addMood(20);
      AudioSys.playZoomies();
      spawnBurst(cn.x, 0.5, cn.z, 0x52ffb8, 16);
      spawnComicBubble(new THREE.Vector3(cn.x, 1.2, cn.z), '⚡ CATNIP ZOOMIES!', '#5effc2');
      showToast('🌿 またたび FEVER! 10s of turbo speed & super hops!');
    } else if (target.type === 'bowl') {
      eatingTimer = 1.05;
      addMood(25);
      AudioSys.playMunch();
      spawnBurst(target.ref.x, 0.35, target.ref.z, 0xff8fab, 10);
      spawnComicBubble(new THREE.Vector3(target.ref.x, 1.0, target.ref.z), '💖 もぐもぐ Nom!', '#ff8fb3');
    } else if (target.type === 'vending') {
      AudioSys.playClunk();
      const v = target.ref;
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.10, 0.10, 0.22, 8),
        new THREE.MeshBasicMaterial({ color: 0x66f0ff })
      );
      can.rotation.z = Math.PI / 2;
      can.position.set(v.x, 0.18, v.z + 0.45);
      W.world.add(can);
      const sh = W.addShadow(W.world, v.x, v.z + 0.45, 0.36, 0.36, 0.03);
      W.balls.push({ mesh: can, shadow: sh, vx: (Math.random() - 0.5) * 2.2, vz: 3.4, r: 0.14 });
      spawnBurst(v.x, 0.75, v.z + 0.2, 0x66f0ff, 10);
      showToast('🥤 ガチャン! A glowing Ramune can rolled out!');
    }
  }

  function triggerInteract() {
    if (inMenu) return;
    if (activeDialog) {
      AudioSys.playUiConfirm();
      closeDialog();
      return;
    }
    executeInteract(nearbyTarget);
  }

  // Keyboard Controls (Menu navigation + Gameplay)
  window.addEventListener('keydown', (e) => {
    AudioSys.init();
    const k = e.key.toLowerCase();

    if (inMenu) {
      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        setActiveMenu(activeMenuIdx - 1);
        AudioSys.playUiSelect();
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        setActiveMenu(activeMenuIdx + 1);
        AudioSys.playUiSelect();
      } else if (k === 'enter' || k === ' ') {
        e.preventDefault();
        menuItems[activeMenuIdx].click();
      } else if (k === 'escape' && hasEnteredGame) {
        startStroll();
      }
      return;
    }

    keys[k] = true;
    if (k === 'w' || k === 'a' || k === 's' || k === 'd' || k.startsWith('arrow')) {
      walkTarget = null;
      pendingInteract = null;
    }
    if (k === ' ') { e.preventDefault(); triggerJump(); }
    if (k === 'm') triggerMeow();
    if (k === 'e') triggerInteract();
    if (k === 'q') { targetCamYaw -= Math.PI / 2; AudioSys.playUiSelect(); }
    if (k === 'r') { targetCamYaw += Math.PI / 2; AudioSys.playUiSelect(); }
    if (k === 'escape') {
      if (activeDialog) closeDialog();
      else openMenu();
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('wheel', (e) => {
    if (inMenu) return;
    FRUSTUM = Math.max(7.5, Math.min(18.0, FRUSTUM + e.deltaY * 0.008));
    updateResolution();
  }, { passive: true });
  window.addEventListener('resize', updateResolution);

  const stick = createTouchControls({
    onMeow: triggerMeow,
    onJump: triggerJump,
    onInteract: triggerInteract,
    onZoomDelta: (d) => {
      FRUSTUM = Math.max(7.5, Math.min(18.0, FRUSTUM + d));
      updateResolution();
    },
    onFirstTouch: () => AudioSys.init()
  });

  // Desktop Hover Picking & Click/Tap-to-Walk Raycaster
  let downX = 0;
  let downY = 0;

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (inMenu || e.pointerType === 'touch' || activeDialog) return;
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(W.interactProxies, false);
    renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'default';
  });

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downX = e.clientX;
    downY = e.clientY;
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (inMenu || stick.active || activeDialog) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10) return;

    AudioSys.init();
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);

    const interHits = raycaster.intersectObjects(W.interactProxies, false);
    if (interHits.length > 0) {
      const { interactType, interactRef } = interHits[0].object.userData;
      const tx = interactRef.x ?? interactRef.group.position.x;
      const tz = interactRef.z ?? interactRef.group.position.z;
      const dist = Math.hypot(W.player.root.position.x - tx, W.player.root.position.z - tz);

      if (dist <= 2.3) {
        walkTarget = null;
        pendingInteract = null;
        executeInteract({ type: interactType, ref: interactRef });
      } else {
        walkTarget = new THREE.Vector2(tx, tz);
        pendingInteract = { type: interactType, ref: interactRef };
        W.walkMarker.position.set(tx, 0.035, tz);
        W.walkMarker.visible = true;
        markerPulse = 1.0;
      }
      return;
    }

    const groundHits = raycaster.intersectObject(W.walkPlane, false);
    if (groundHits.length > 0) {
      const p = groundHits[0].point;
      const gx = THREE.MathUtils.clamp(p.x, -11.8, 11.5);
      const gz = THREE.MathUtils.clamp(p.z, -8.4, 7.0);
      if (!W.collides(gx, gz)) {
        pendingInteract = null;
        walkTarget = new THREE.Vector2(gx, gz);
        W.walkMarker.position.set(gx, 0.035, gz);
        W.walkMarker.visible = true;
        markerPulse = 1.0;
      }
    }
  });

  // HUD & Settings Buttons
  document.getElementById('btn-hud-collapse').addEventListener('click', () => {
    AudioSys.playUiSelect();
    document.getElementById('hud-objectives').classList.toggle('hidden');
  });
  document.getElementById('btn-settings').addEventListener('click', () => {
    AudioSys.playUiSelect();
    document.getElementById('settings-panel').classList.toggle('hidden');
  });
  document.getElementById('btn-rot-l').addEventListener('click', () => {
    targetCamYaw -= Math.PI / 2;
    AudioSys.playUiSelect();
  });
  document.getElementById('btn-rot-r').addEventListener('click', () => {
    targetCamYaw += Math.PI / 2;
    AudioSys.playUiSelect();
  });

  document.querySelectorAll('.q-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      pixelSize = parseInt(btn.dataset.px, 10);
      composer.setPixelSize(pixelSize);
      updateResolution();
      AudioSys.playUiSelect();
      document.querySelectorAll('.q-btn').forEach((b) => {
        b.classList.toggle('active', parseInt(b.dataset.px, 10) === pixelSize);
      });
    });
  });

  // Ray-vs-AABB intersection helper for dynamic building occlusion fade
  function rayIntersectsAABB(ox, oy, oz, dx, dy, dz, b) {
    const pad = 0.25;
    const minX = b.minX - pad, maxX = b.maxX + pad;
    const minY = b.minY, maxY = b.maxY;
    const minZ = b.minZ - pad, maxZ = b.maxZ + pad;

    let tmin = 0.15;
    let tmax = 40.0;

    const axes = [
      [ox, dx, minX, maxX],
      [oy, dy, minY, maxY],
      [oz, dz, minZ, maxZ]
    ];
    for (let i = 0; i < 3; i++) {
      const [o, d, bmin, bmax] = axes[i];
      if (Math.abs(d) < 1e-6) {
        if (o < bmin || o > bmax) return false;
      } else {
        const inv = 1 / d;
        let t1 = (bmin - o) * inv;
        let t2 = (bmax - o) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return false;
      }
    }
    return true;
  }

  // Mini-Map Renderer (throttled to ~15 Hz)
  const mmCanvas = document.getElementById('minimap');
  const mmCtx = mmCanvas.getContext('2d');
  function drawMinimap() {
    const MW = mmCanvas.width;
    const MH = mmCanvas.height;
    mmCtx.fillStyle = '#07111c';
    mmCtx.fillRect(0, 0, MW, MH);
    const toX = (wx) => ((wx + 13.0) / 26) * MW;
    const toY = (wz) => ((wz + 9.5) / 18) * MH;

    mmCtx.fillStyle = '#141e2b';
    mmCtx.fillRect(0, toY(1.7), MW, toY(7.1) - toY(1.7));

    W.mapBuildings.forEach((b) => {
      mmCtx.fillStyle = b.color;
      mmCtx.fillRect(toX(b.cx - b.w / 2), toY(b.cz - b.d / 2), (b.w / 26) * MW, (b.d / 18) * MH);
    });
    mmCtx.fillStyle = '#f87171';
    W.cars.forEach((c) => mmCtx.fillRect(toX(c.group.position.x) - 3, toY(c.group.position.z) - 2, 6, 4));
    mmCtx.fillStyle = '#ffb454';
    W.treats.forEach((t) => {
      if (!t.collected) mmCtx.fillRect(toX(t.x) - 2, toY(t.z) - 2, 4, 4);
    });
    mmCtx.fillStyle = '#52ffb8';
    W.catnips.forEach((n) => mmCtx.fillRect(toX(n.x) - 2, toY(n.z) - 2, 4, 4));
    mmCtx.fillStyle = '#ff8fab';
    W.aiCats.forEach((c) => mmCtx.fillRect(toX(c.group.position.x) - 2, toY(c.group.position.z) - 2, 4, 4));
    mmCtx.fillStyle = '#ffffff';
    mmCtx.fillRect(toX(W.player.root.position.x) - 3, toY(W.player.root.position.z) - 3, 6, 6);
  }

  // ===========================================================================
  // 3. ZERO-GC 60 FPS GAME LOOP WITH PIXEL-GRID CAMERA SNAPPING
  // ===========================================================================
  const clock = new THREE.Clock();
  const moveVec = new THREE.Vector3();
  const camFwd = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const rayDir = new THREE.Vector3();
  const rightAxis = new THREE.Vector3();
  const upAxis = new THREE.Vector3();
  const fishPos = new THREE.Vector3();
  const fishNext = new THREE.Vector3();
  const fishDummy = new THREE.Object3D();
  const bubbleDummy = new THREE.Object3D();

  const promptEl = document.getElementById('interact-prompt');
  const promptTextEl = document.getElementById('interact-prompt-text');
  const fpsValEl = document.getElementById('fps-val');
  const fpsDotEl = document.getElementById('fps-dot');
  const zoomiesHud = document.getElementById('zoomies-hud');
  const zoomiesSec = document.getElementById('zoomies-sec');
  const zoomiesBar = document.getElementById('zoomies-bar');

  let frameCount = 0;
  let totalFrames = 0;
  let fpsAccum = 0;
  let blinkTimer = 3.2;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsedTime();

    splatSharedUniforms.uTime.value = t;
    W.causticsUniforms.uTime.value = t;

    frameCount++;
    fpsAccum += dt;
    if (fpsAccum >= 0.45) {
      const fps = Math.round(frameCount / fpsAccum);
      fpsValEl.textContent = fps;
      fpsDotEl.style.background = fps >= 50 ? '#5effc2' : '#ffbe5c';
      frameCount = 0;
      fpsAccum = 0;
    }

    // Catnip Zoomies Timer
    if (zoomiesTimer > 0) {
      zoomiesTimer = Math.max(0, zoomiesTimer - dt);
      zoomiesHud.classList.remove('hidden');
      zoomiesSec.textContent = `${zoomiesTimer.toFixed(1)}s`;
      zoomiesBar.style.width = `${(zoomiesTimer / 10) * 100}%`;
      if (Math.random() < 0.32) {
        spawnBurst(
          W.player.root.position.x, 0.25, W.player.root.position.z,
          Math.random() < 0.5 ? 0x52ffb8 : 0xff8fab, 1
        );
      }
    } else {
      zoomiesHud.classList.add('hidden');
    }

    // 1. Player Cat Movement (Paused during Title Menu / Dialogue)
    if (stick.active) {
      walkTarget = null;
      pendingInteract = null;
    }

    if (!inMenu && !activeDialog && eatingTimer <= 0) {
      let inX = stick.x;
      let inZ = stick.y;
      if (keys['w'] || keys['arrowup']) inZ -= 1;
      if (keys['s'] || keys['arrowdown']) inZ += 1;
      if (keys['a'] || keys['arrowleft']) inX -= 1;
      if (keys['d'] || keys['arrowright']) inX += 1;

      const manualMag = Math.min(1, Math.hypot(inX, inZ));
      let moving = false;
      let sprinting = keys['shift'] || stick.magnitude > 0.85 || zoomiesTimer > 0;
      let speed = (sprinting ? 6.4 : 4.2) * (zoomiesTimer > 0 ? 1.5 : 1.0);

      if (manualMag > 0.05) {
        camFwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)).normalize();
        camRight.set(Math.cos(camYaw), 0, -Math.sin(camYaw)).normalize();
        moveVec.set(0, 0, 0).addScaledVector(camRight, inX).addScaledVector(camFwd, -inZ).normalize();
        speed *= manualMag;
        moving = true;
      } else if (walkTarget) {
        const dx = walkTarget.x - W.player.root.position.x;
        const dz = walkTarget.y - W.player.root.position.z;
        const dist = Math.hypot(dx, dz);
        const stopDist = pendingInteract ? 1.65 : 0.22;

        if (dist <= stopDist) {
          walkTarget = null;
          if (pendingInteract) {
            const pInt = pendingInteract;
            pendingInteract = null;
            executeInteract(pInt);
          }
        } else {
          moveVec.set(dx / dist, 0, dz / dist);
          sprinting = dist > 3.5 || zoomiesTimer > 0;
          speed = (sprinting ? 5.6 : 4.2) * (zoomiesTimer > 0 ? 1.45 : 1.0);
          moving = true;
        }
      }

      if (moving) {
        const nx = W.player.root.position.x + moveVec.x * speed * dt;
        const nz = W.player.root.position.z + moveVec.z * speed * dt;
        let movedX = false;
        let movedZ = false;
        if (!W.collides(nx, W.player.root.position.z)) { W.player.root.position.x = nx; movedX = true; }
        if (!W.collides(W.player.root.position.x, nz)) { W.player.root.position.z = nz; movedZ = true; }
        if (!movedX && !movedZ && walkTarget) {
          walkTarget = null;
          pendingInteract = null;
        }

        const targetRot = Math.atan2(moveVec.x, moveVec.z);
        let diff = targetRot - W.player.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        W.player.root.rotation.y += diff * Math.min(1, dt * 13);

        walkCycle += dt * (sprinting ? 17 : 10.5);
        W.player.paws[0].rotation.x = Math.sin(walkCycle) * 0.55;
        W.player.paws[3].rotation.x = Math.sin(walkCycle) * 0.55;
        W.player.paws[1].rotation.x = -Math.sin(walkCycle) * 0.55;
        W.player.paws[2].rotation.x = -Math.sin(walkCycle) * 0.55;
        W.player.bodyGrp.position.y = Math.abs(Math.sin(walkCycle)) * (zoomiesTimer > 0 ? 0.09 : 0.04);

        stepTimer -= dt;
        if (stepTimer <= 0 && catGrounded) {
          AudioSys.playStep();
          stepTimer = sprinting ? 0.16 : 0.27;
        }
      } else {
        W.player.paws.forEach((p) => { p.rotation.x *= 0.82; });
        W.player.bodyGrp.position.y *= 0.85;
      }
    }

    if (W.walkMarker.visible) {
      if (walkTarget) {
        markerPulse = 0.75 + Math.sin(t * 7.0) * 0.25;
        W.walkMarker.scale.setScalar(markerPulse);
        W.walkMarker.material.opacity = 0.75;
      } else {
        markerPulse -= dt * 3.5;
        if (markerPulse <= 0) {
          W.walkMarker.visible = false;
        } else {
          W.walkMarker.scale.setScalar(1.3 - markerPulse * 0.6);
          W.walkMarker.material.opacity = markerPulse * 0.65;
        }
      }
    }

    if (eatingTimer > 0) {
      eatingTimer -= dt;
      W.player.head.rotation.x = 0.42 + Math.sin(t * 20) * 0.22;
    } else {
      W.player.head.rotation.x *= 0.85;
    }

    if (!catGrounded) {
      W.player.root.position.y += catVelY * dt;
      catVelY -= 18.0 * dt;
      if (W.player.root.position.y <= 0) {
        W.player.root.position.y = 0;
        catVelY = 0;
        catGrounded = true;
      }
    }
    W.player.shadow.position.set(W.player.root.position.x, 0.03, W.player.root.position.z);
    const sc = Math.max(0.45, 0.85 - W.player.root.position.y * 0.2);
    W.player.shadow.scale.set(sc, sc, 1);

    W.player.tail.rotation.z = Math.sin(t * (zoomiesTimer > 0 ? 11 : 4.2)) * 0.26;
    W.player.tail.rotation.x = Math.cos(t * 2.4) * 0.08;

    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      const closed = blinkTimer > -0.11;
      W.player.eyes.forEach((eye) => { eye.scale.y = closed ? 0.12 : 1.0; });
      if (blinkTimer <= -0.11) {
        blinkTimer = 2.8 + Math.random() * 1.7;
      }
    }

    // 2. Smooth Isometric Follow Camera (gentle breathing orbit while on Title Menu)
    const activeYaw = inMenu ? camYaw + Math.sin(t * 0.22) * 0.08 : camYaw + (targetCamYaw - camYaw) * Math.min(1, dt * 7);
    if (!inMenu) {
      camYaw += (targetCamYaw - camYaw) * Math.min(1, dt * 7);
      desiredTarget.set(
        THREE.MathUtils.clamp((W.player.root.position.x + 2.75) * 0.65 - 0.3, -6.5, 6.5),
        1.35,
        THREE.MathUtils.clamp((W.player.root.position.z + 1.15) * 0.55 - 3.0, -5.0, 2.2)
      );
      camTarget.lerp(desiredTarget, Math.min(1, dt * 5.5));
    } else {
      desiredTarget.set(-0.3, 1.45, -3.0);
      camTarget.lerp(desiredTarget, Math.min(1, dt * 3.0));
    }

    camera.position.set(
      camTarget.x + Math.sin(activeYaw) * camDist,
      camTarget.y + camHeight,
      camTarget.z + Math.cos(activeYaw) * camDist
    );
    camera.lookAt(camTarget);
    camera.updateMatrixWorld();

    const texelSize = FRUSTUM / composer.pixelH;
    rightAxis.setFromMatrixColumn(camera.matrixWorld, 0);
    upAxis.setFromMatrixColumn(camera.matrixWorld, 1);
    const rx = camera.position.dot(rightAxis);
    const ry = camera.position.dot(upAxis);
    const snapDx = Math.round(rx / texelSize) * texelSize - rx;
    const snapDy = Math.round(ry / texelSize) * texelSize - ry;
    camera.position.addScaledVector(rightAxis, snapDx).addScaledVector(upAxis, snapDy);

    // 2b. Dynamic Building Occlusion Fade
    rayDir.subVectors(camera.position, camTarget).normalize();
    const catOx = W.player.root.position.x;
    const catOy = W.player.root.position.y + 0.45;
    const catOz = W.player.root.position.z;

    for (let i = 0; i < W.occludables.length; i++) {
      const oc = W.occludables[i];
      const hit = !inMenu && rayIntersectsAABB(catOx, catOy, catOz, rayDir.x, rayDir.y, rayDir.z, oc.box);
      const targetOp = hit ? 0.14 : 1.0;
      const nextOp = oc.opacity + (targetOp - oc.opacity) * Math.min(1, dt * 9.0);
      if (Math.abs(nextOp - oc.opacity) > 0.002) {
        oc.opacity = nextOp;
        const faded = nextOp < 0.985;
        const stateChanged = faded !== oc.faded;
        oc.faded = faded;
        for (let j = 0; j < oc.entries.length; j++) {
          const e = oc.entries[j];
          if (e.mat.uniforms && e.mat.uniforms.uOpacity) {
            e.mat.uniforms.uOpacity.value = e.origOpacity * nextOp;
          } else {
            e.mat.transparent = faded ? true : e.origTransparent;
            e.mat.depthWrite = faded ? false : e.origDepthWrite;
            e.mat.opacity = e.origOpacity * nextOp;
            if (stateChanged) e.mat.needsUpdate = true;
          }
        }
      }
    }

    // 3. Rollable Physics Yarn Balls & Ramune Cans
    W.balls.forEach((b) => {
      if (!inMenu) {
        const pdx = b.mesh.position.x - W.player.root.position.x;
        const pdz = b.mesh.position.z - W.player.root.position.z;
        const pd = Math.hypot(pdx, pdz);
        if (pd < 0.62 && pd > 0.01) {
          const kick = zoomiesTimer > 0 ? 7.2 : 4.5;
          b.vx = (pdx / pd) * kick;
          b.vz = (pdz / pd) * kick;
          AudioSys.playBoing();
        }
      }
      const nbx = b.mesh.position.x + b.vx * dt;
      const nbz = b.mesh.position.z + b.vz * dt;
      if (!W.collides(nbx, b.mesh.position.z, b.r)) b.mesh.position.x = nbx; else b.vx *= -0.7;
      if (!W.collides(b.mesh.position.x, nbz, b.r)) b.mesh.position.z = nbz; else b.vz *= -0.7;
      b.mesh.rotation.z -= b.vx * dt * 3.0;
      b.mesh.rotation.x += b.vz * dt * 3.0;
      b.vx *= Math.pow(0.28, dt);
      b.vz *= Math.pow(0.28, dt);
      b.shadow.position.set(b.mesh.position.x, 0.03, b.mesh.position.z);
    });

    // 4. Collectible Golden Taiyaki Splats
    W.treats.forEach((tr) => {
      if (tr.collected) return;
      tr.group.rotation.y = t * 1.8 + tr.id;
      tr.group.position.y = 0.48 + Math.sin(t * 2.8 + tr.id) * 0.10;
      if (!inMenu && Math.hypot(W.player.root.position.x - tr.x, W.player.root.position.z - tr.z) < 0.92) {
        tr.collected = true;
        tr.group.visible = false;
        treatsCount++;
        document.getElementById('hud-treats').textContent = `${treatsCount} / 5`;
        addMood(15);
        AudioSys.playChime();
        spawnBurst(tr.x, 0.55, tr.z, 0xffd166, 14);
        spawnComicBubble(new THREE.Vector3(tr.x, 1.3, tr.z), '🐟 たいやき Taiyaki!', '#ffbe5c');
        if (treatsCount === 5) {
          document.getElementById('mayor-badge').classList.remove('hidden');
          showToast('👑 よなかの ちょうちょう! You found all 5 Golden Taiyaki!');
        }
      }
    });

    // 5. Roaming AI Cats
    W.aiCats.forEach((c) => {
      const distP = Math.hypot(W.player.root.position.x - c.group.position.x, W.player.root.position.z - c.group.position.z);
      if (!inMenu && distP < 2.6) {
        const ang = Math.atan2(W.player.root.position.x - c.group.position.x, W.player.root.position.z - c.group.position.z);
        c.group.rotation.y += (ang - c.group.rotation.y) * dt * 5;
        return;
      }
      if (c.waitTimer > 0) { c.waitTimer -= dt; return; }
      const [wx, wz] = c.waypoints[c.wpIdx];
      const dx = wx - c.group.position.x;
      const dz = wz - c.group.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.35) {
        c.wpIdx = (c.wpIdx + 1) % c.waypoints.length;
        c.waitTimer = 1.5 + Math.random() * 2.0;
      } else {
        c.group.position.x += (dx / d) * 1.55 * dt;
        c.group.position.z += (dz / d) * 1.55 * dt;
        c.group.rotation.y = Math.atan2(dx, dz);
        c.walkCycle += dt * 8.5;
        c.group.position.y = Math.abs(Math.sin(c.walkCycle)) * 0.04;
        c.shadow.position.set(c.group.position.x, 0.03, c.group.position.z);
      }
    });

    // 6. Proximity Interaction Prompt
    nearbyTarget = null;
    if (!inMenu) {
      let bestD = 2.4;
      W.humanNPCs.forEach((h) => {
        const d = Math.hypot(W.player.root.position.x - h.x, W.player.root.position.z - h.z);
        if (d < bestD) {
          bestD = d;
          nearbyTarget = { type: 'human', ref: h, pos: new THREE.Vector3(h.x, 1.95, h.z), label: `はなす · ${h.name}` };
        }
      });
      W.aiCats.forEach((c) => {
        const d = Math.hypot(W.player.root.position.x - c.group.position.x, W.player.root.position.z - c.group.position.z);
        if (d < bestD) {
          bestD = d;
          nearbyTarget = { type: 'cat', ref: c, pos: new THREE.Vector3(c.group.position.x, 1.25, c.group.position.z), label: `にゃん · ${c.name}` };
        }
      });
      W.catnips.forEach((cn) => {
        const d = Math.hypot(W.player.root.position.x - cn.x, W.player.root.position.z - cn.z);
        if (d < 1.8 && !nearbyTarget) {
          nearbyTarget = { type: 'catnip', ref: cn, pos: new THREE.Vector3(cn.x, 0.9, cn.z), label: 'またたび · Catnip ⚡' };
        }
      });
      W.foodBowls.forEach((fb) => {
        const d = Math.hypot(W.player.root.position.x - fb.x, W.player.root.position.z - fb.z);
        if (d < 1.7 && !nearbyTarget) {
          nearbyTarget = { type: 'bowl', ref: fb, pos: new THREE.Vector3(fb.x, 0.75, fb.z), label: 'ごはん · Cat Food 🐟' };
        }
      });
      if (!nearbyTarget && Math.hypot(W.player.root.position.x - W.vendingSpot.x, W.player.root.position.z - W.vendingSpot.z) < 2.1) {
        nearbyTarget = {
          type: 'vending',
          ref: W.vendingSpot,
          pos: new THREE.Vector3(W.vendingSpot.x, 1.9, W.vendingSpot.z),
          label: 'じはんき · Vending 🥤'
        };
      }
    }

    if (nearbyTarget && !activeDialog && !inMenu) {
      tmpProj.copy(nearbyTarget.pos).project(camera);
      promptEl.style.left = `${(tmpProj.x * 0.5 + 0.5) * window.innerWidth}px`;
      promptEl.style.top = `${(-tmpProj.y * 0.5 + 0.5) * window.innerHeight}px`;
      promptTextEl.textContent = nearbyTarget.label;
      promptEl.classList.remove('hidden');
    } else {
      promptEl.classList.add('hidden');
    }

    // 7. Cat-Safe Passing Kei Night Taxi
    W.cars.forEach((c) => {
      if (c.hornCd > 0) c.hornCd -= dt;
      const dx = (W.player.root.position.x - c.group.position.x) * c.dir;
      const dz = Math.abs(W.player.root.position.z - c.laneZ);
      const catAhead = !inMenu && dx > 0.5 && dx < 5.0 && dz < 1.5;
      const targetSp = catAhead ? 0 : c.maxSpeed;
      c.speed += (targetSp - c.speed) * Math.min(1, dt * 6);
      c.group.position.x += c.speed * c.dir * dt;
      if (c.group.position.x > 16) c.group.position.x = -16;
      if (catAhead && c.hornCd <= 0) {
        AudioSys.playHorn();
        c.hornCd = 3.5;
        spawnComicBubble(new THREE.Vector3(c.group.position.x, 1.75, c.laneZ), '🚕 ぷっぷー!', '#ffbe5c');
      }
    });

    // 8. Instanced Aquarium Fish, Instanced Bubbles, Lanterns, Steam & Particles
    if (fishAttractTimer > 0) fishAttractTimer -= dt;
    for (let i = 0; i < W.aqFishes.length; i++) {
      const f = W.aqFishes[i];
      f.u = (f.u + f.speed * dt) % 1;
      f.curve.getPointAt(f.u, fishPos);
      f.curve.getPointAt((f.u + 0.02) % 1, fishNext);
      if (fishAttractTimer > 0) {
        fishPos.z = THREE.MathUtils.lerp(fishPos.z, W.aqZ + 0.72, 0.55);
      }
      fishDummy.position.copy(fishPos);
      fishDummy.rotation.set(0, 0, 0);
      fishDummy.lookAt(fishNext);
      fishDummy.updateMatrix();
      W.fishBodyInst.setMatrixAt(i, fishDummy.matrix);

      fishDummy.translateZ(-0.095);
      fishDummy.rotateY(Math.sin(t * 14 + f.u * 20) * 0.36);
      fishDummy.updateMatrix();
      W.fishTailInst.setMatrixAt(i, fishDummy.matrix);
    }
    W.fishBodyInst.instanceMatrix.needsUpdate = true;
    W.fishTailInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < W.aqBubbles.length; i++) {
      const b = W.aqBubbles[i];
      b.y += b.speed * dt;
      if (b.y > 2.95) b.y = 1.25;
      bubbleDummy.position.set(b.bx + Math.sin(t * 3 + b.y * 4) * 0.035, b.y, b.bz);
      bubbleDummy.updateMatrix();
      W.bubbleInst.setMatrixAt(i, bubbleDummy.matrix);
    }
    W.bubbleInst.instanceMatrix.needsUpdate = true;

    W.lanterns.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.8 + i) * 0.09; });
    W.steamPuffs.forEach((p) => {
      p.life += dt;
      if (p.life >= p.max) {
        p.life = 0;
        p.sp.position.set(p.ox + (Math.random() - 0.5) * 0.14, p.oy, p.oz + (Math.random() - 0.5) * 0.14);
      }
      const pr = p.life / p.max;
      p.sp.position.y += 0.35 * dt;
      p.sp.scale.setScalar(0.24 + pr * 0.42);
      p.sp.material.opacity = Math.sin(pr * Math.PI) * 0.28;
    });

    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const p = fxParticles[i];
      p.life += dt;
      if (p.life >= p.max) {
        W.world.remove(p.sp);
        fxParticles.splice(i, 1);
        continue;
      }
      p.sp.position.x += p.vx * dt;
      p.sp.position.y += p.vy * dt;
      p.sp.position.z += p.vz * dt;
      p.vy -= 4.5 * dt;
      p.sp.material.opacity = 1 - p.life / p.max;
    }

    if (!inMenu && (totalFrames++ & 3) === 0) drawMinimap();
    composer.render();
  }

  window.addEventListener('beforeunload', () => {
    pawLoader.dispose();
    composer.dispose();
    lighting.dispose();
    renderer.dispose();
  });

  animate();
}

init().catch((err) => {
  console.error('Failed to boot Midnight Whiskers Pixelcore:', err);
  document.getElementById('loading-sub').textContent = `Error: ${err.message}`;
});
