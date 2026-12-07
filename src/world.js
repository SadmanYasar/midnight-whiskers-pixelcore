import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadSplatGeometry, createSplatMesh } from './splatRenderer.js';
import { createPixelPortraits } from './portraits.js';
import {
  createSidewalkPBR,
  createCabinetFrontTex,
  createShutterTex,
  createAquariumSignTex,
  createUpperFacadeTex,
  createKitchenWallTex,
  createAquariumSandTex,
  createBotanicalCardTex,
  createAwningTex,
  createRiceCookerFaceTex,
  createVendingFrontTex,
  createCafeWindowTex,
  createAsphaltTex,
  createManholeTex
} from './textures.js';

const gltfLoader = new GLTFLoader();

async function loadFormaGlb(name, opts = {}) {
  const gltf = await gltfLoader.loadAsync(`./assets/forma/${name}.glb`);
  gltf.scene.traverse((obj) => {
    if (obj.isMesh) {
      if (opts.castShadow) obj.castShadow = true;
      if (opts.receiveShadow) obj.receiveShadow = true;
      if (obj.material) {
        if (opts.lambert) {
          const old = obj.material;
          obj.material = new THREE.MeshLambertMaterial({
            color: old.color ? old.color.clone() : new THREE.Color(0xffffff),
            map: old.map || null,
            emissive: old.emissive ? old.emissive.clone() : new THREE.Color(0x000000),
            emissiveIntensity: old.emissiveIntensity ?? 1.0,
            transparent: !!old.transparent,
            opacity: old.opacity ?? 1.0,
            side: old.side ?? THREE.FrontSide
          });
          old.dispose();
        } else {
          // Keep MeshStandardMaterial on Forma hero props so RectAreaLights & PMREM IBL reflect naturally
          if (typeof obj.material.metalness === 'number') {
            obj.material.metalness *= 0.45;
          }
          if (typeof obj.material.roughness === 'number') {
            obj.material.roughness = Math.max(0.28, Math.min(0.85, obj.material.roughness));
          }
        }
      }
    }
  });
  return gltf.scene;
}

function makeTex(canvas, rx = 1, ry = 1, crisp = true, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (crisp) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  }
  if (rx !== 1 || ry !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
  }
  return tex;
}

export function makeGlowTex(c0 = 'rgba(255,255,255,0.92)', c1 = 'rgba(130,245,255,0.28)') {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, c0);
  g.addColorStop(0.45, c1);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function createAquariumBackTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#8ffcf4');
  g.addColorStop(0.20, '#32bcc4');
  g.addColorStop(0.68, '#105c6b');
  g.addColorStop(1, '#08303b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(220,255,255,0.14)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(20 + i * 42, 0);
    ctx.lineTo(44 + i * 42, 0);
    ctx.lineTo(14 + i * 42, 128);
    ctx.lineTo(-10 + i * 42, 128);
    ctx.fill();
  }
  return makeTex(c, 1, 1, false, true);
}

function createNeonSignTex(text, bg, border, fg, glow) {
  const c = document.createElement('canvas');
  c.width = 204;
  c.height = 76;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#101821';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, c.width - 6, c.height - 6);
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(7, 7, c.width - 14, c.height - 14);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${text.length > 5 ? 24 : 36}px "Noto Sans JP", sans-serif`;
  ctx.fillText(text, c.width / 2, c.height / 2 + 2);
  ctx.restore();
  return makeTex(c, 1, 1, true, true);
}

/**
 * Builds a single crossed two-quad geometry anchored at y=0 for alpha-tested underwater botanical foliage.
 */
function buildCrossedPlantGeo(width = 0.48, height = 0.68) {
  const hw = width * 0.5;
  // Two crossed vertical quads at 45 and -45 degrees around Y
  const s = Math.SQRT1_2;
  const positions = new Float32Array([
    // Quad A
    -hw * s, 0, -hw * s,
     hw * s, 0,  hw * s,
     hw * s, height,  hw * s,
    -hw * s, height, -hw * s,
    // Quad B
    -hw * s, 0,  hw * s,
     hw * s, 0, -hw * s,
     hw * s, height, -hw * s,
    -hw * s, height,  hw * s
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1
  ]);
  const indices = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createBotanicalMaterial(map, uTimeUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uTime: uTimeUniform,
      uOpacity: { value: 1.0 }
    },
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv;
        vec3 localPos = position;
        float tip = smoothstep(0.08, 1.0, uv.y);
        float idPhase = instanceMatrix[3][0] * 3.1 + instanceMatrix[3][2] * 5.7;
        vPhase = idPhase;
        localPos.x += sin(uTime * 1.45 + idPhase + uv.y * 2.2) * 0.032 * tip;
        localPos.z += cos(uTime * 1.15 + idPhase * 1.3) * 0.018 * tip;
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(localPos, 1.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vPhase;

      float bayer4(vec2 p) {
        vec2 c = mod(floor(p), 4.0);
        float m = 0.0;
        if (c.y < 0.5) {
          m = (c.x < 0.5) ? 0.0 : (c.x < 1.5) ? 8.0 : (c.x < 2.5) ? 2.0 : 10.0;
        } else if (c.y < 1.5) {
          m = (c.x < 0.5) ? 12.0 : (c.x < 1.5) ? 4.0 : (c.x < 2.5) ? 14.0 : 6.0;
        } else if (c.y < 2.5) {
          m = (c.x < 0.5) ? 3.0 : (c.x < 1.5) ? 11.0 : (c.x < 2.5) ? 1.0 : 9.0;
        } else {
          m = (c.x < 0.5) ? 15.0 : (c.x < 1.5) ? 7.0 : (c.x < 2.5) ? 13.0 : 5.0;
        }
        return (m + 0.5) / 16.0;
      }

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.42) discard;
        if (uOpacity < 0.98 && bayer4(gl_FragCoord.xy) > uOpacity * 1.15) discard;
        // Subtle aquatic rim & top cyan caustic tint matching the tank LED
        float lightGrad = 0.78 + 0.34 * vUv.y;
        vec3 col = tex.rgb * lightGrad + vec3(0.05, 0.14, 0.13) * smoothstep(0.55, 1.0, vUv.y);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

function makeAvatarSVG(bg, hair, shirt, isCat = false, catFur = '#1e2430', catEye = '#48d9ff') {
  if (isCat) {
    return `<svg viewBox="0 0 64 64" style="width:100%;height:100%;image-rendering:pixelated"><rect width="64" height="64" fill="${bg}"/><polygon points="15,28 21,11 30,24" fill="${catFur}"/><polygon points="49,28 43,11 34,24" fill="${catFur}"/><circle cx="32" cy="36" r="16" fill="${catFur}"/><circle cx="25" cy="34" r="4.2" fill="#0b1526"/><circle cx="39" cy="34" r="4.2" fill="#0b1526"/><circle cx="25" cy="35" r="2.6" fill="${catEye}"/><circle cx="39" cy="35" r="2.6" fill="${catEye}"/><circle cx="23.5" cy="32.5" r="1.4" fill="#fff"/><circle cx="37.5" cy="32.5" r="1.4" fill="#fff"/><polygon points="30,40 34,40 32,43" fill="#f49bb8"/></svg>`;
  }
  return `<svg viewBox="0 0 64 64" style="width:100%;height:100%;image-rendering:pixelated"><rect width="64" height="64" fill="${bg}"/><rect x="16" y="42" width="32" height="22" rx="8" fill="${shirt}"/><circle cx="32" cy="28" r="13" fill="#f1c7a6"/><path d="M18,26 Q32,8 46,26 L46,20 Q32,6 18,20 Z" fill="${hair}"/><circle cx="27" cy="29" r="2" fill="#1a1f29"/><circle cx="37" cy="29" r="2" fill="#1a1f29"/><path d="M29,35 Q32,38 35,35" stroke="#8a5a44" stroke-width="2" fill="none"/></svg>`;
}

function addCuteCatFace(headGroup, opts = {}) {
  const irisCol = opts.irisColor ?? 0x48d9ff;
  const eyeZ = opts.eyeZ ?? 0.215;
  const eyeY = opts.eyeY ?? 0.012;
  const eyeSpacing = opts.eyeSpacing ?? 0.088;
  const scale = opts.scale ?? 1.0;

  const eyes = [];
  const darkEyeMat = new THREE.MeshBasicMaterial({ color: 0x0b1526 });
  const irisMat = new THREE.MeshBasicMaterial({ color: irisCol });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const noseMat = new THREE.MeshBasicMaterial({ color: 0xf49bb8 });
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0xf49bb8,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });
  const whiskerMat = new THREE.MeshBasicMaterial({ color: opts.whiskerColor ?? 0xddebf5 });

  [-1, 1].forEach((side) => {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * eyeSpacing * scale, eyeY * scale, eyeZ * scale);
    eyePivot.rotation.z = -side * 0.08;
    eyePivot.rotation.y = side * 0.16;

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.068 * scale, 12, 10), darkEyeMat);
    sclera.scale.set(0.96, 1.06, 0.45);
    eyePivot.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.050 * scale, 10, 8), irisMat);
    iris.scale.set(0.92, 0.72, 0.36);
    iris.position.set(0, -0.018 * scale, 0.018 * scale);
    eyePivot.add(iris);

    const catchBig = new THREE.Mesh(new THREE.SphereGeometry(0.025 * scale, 8, 6), catchMat);
    catchBig.scale.set(1.0, 1.0, 0.5);
    catchBig.position.set(-0.020 * scale, 0.024 * scale, 0.028 * scale);
    eyePivot.add(catchBig);

    const catchSmall = new THREE.Mesh(new THREE.SphereGeometry(0.011 * scale, 6, 6), catchMat);
    catchSmall.scale.set(1.0, 1.0, 0.5);
    catchSmall.position.set(0.020 * scale, -0.020 * scale, 0.029 * scale);
    eyePivot.add(catchSmall);

    headGroup.add(eyePivot);
    eyes.push(eyePivot);

    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.036 * scale, 8, 6), blushMat);
    blush.scale.set(1.3, 0.65, 0.35);
    blush.position.set(side * (eyeSpacing + 0.044) * scale, (eyeY - 0.066) * scale, (eyeZ - 0.010) * scale);
    blush.rotation.y = side * 0.25;
    headGroup.add(blush);

    for (let w = -1; w <= 1; w++) {
      const wh = new THREE.Mesh(
        new THREE.BoxGeometry(0.125 * scale, 0.007 * scale, 0.007 * scale),
        whiskerMat
      );
      wh.position.set(side * (eyeSpacing + 0.10) * scale, (eyeY - 0.052 + w * 0.020) * scale, (eyeZ - 0.025) * scale);
      wh.rotation.z = side * (w * 0.14 - 0.05);
      wh.rotation.y = -side * 0.22;
      headGroup.add(wh);
    }
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024 * scale, 0.024 * scale, 3), noseMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.z = Math.PI;
  nose.position.set(0, (eyeY - 0.048) * scale, (eyeZ + 0.026) * scale);
  headGroup.add(nose);

  return eyes;
}

export async function buildDioramaWorld(scene) {
  const portraits = createPixelPortraits();
  const world = new THREE.Group();
  scene.add(world);

  const softGlowTex = makeGlowTex();
  const shadowBlobTex = makeGlowTex('rgba(0,0,0,0.68)', 'rgba(0,0,0,0.22)');
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowBlobTex, transparent: true, depthWrite: false });
  const invisibleHitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

  const addShadow = (parent, x, z, sx, sz, y = 0.025) => {
    const m = new THREE.Mesh(shadowGeo, shadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.scale.set(sx, sz, 1);
    m.layers.set(1); // Keep soft blob shadows out of normal-edge outline pass
    parent.add(m);
    return m;
  };

  const addBox = (parent, w, h, d, color, x, y, z, opts = {}) => {
    const mat = opts.mat || (opts.basic
      ? new THREE.MeshBasicMaterial({ color, transparent: opts.op < 1, opacity: opts.op ?? 1 })
      : (opts.standard
        ? new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.75, metalness: opts.metalness ?? 0.1 })
        : new THREE.MeshLambertMaterial({ color, transparent: opts.op < 1, opacity: opts.op ?? 1 })));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    if (opts.rx) mesh.rotation.x = opts.rx;
    if (opts.ry) mesh.rotation.y = opts.ry;
    if (opts.castShadow) mesh.castShadow = true;
    if (opts.receiveShadow) mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const addNeonSign = (parent, text, x, y, z, w, h, bg, border, fg, glow) => {
    const tex = createNeonSignTex(text, bg, border, fg, glow);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    addBox(g, w + 0.14, h + 0.14, 0.16, 0x0e1620, 0, 0, -0.08);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.z = 0.01;
    g.add(face);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softGlowTex, color: glow, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.position.z = 0.14;
    halo.scale.set(w * 1.25, h * 1.4, 1);
    halo.layers.set(1);
    g.add(halo);
    parent.add(g);
    return g;
  };

  // Colliders, minimap, dynamic building occlusion & Raycaster interactables
  const aabbColliders = [];
  const circleColliders = [];
  const mapBuildings = [];
  const occludables = [];
  const interactProxies = [];

  const addAABB = (cx, cz, w, d, mapCol = null) => {
    aabbColliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
    if (mapCol) mapBuildings.push({ cx, cz, w, d, color: mapCol });
  };
  const addCircleCol = (x, z, r) => circleColliders.push({ x, z, r });

  function addInteractProxy(parent, x, y, z, r, type, ref) {
    const proxy = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), invisibleHitMat);
    proxy.position.set(x, y, z);
    proxy.userData = { interactType: type, interactRef: ref };
    proxy.layers.set(1); // Skip normal-edge outline pass
    parent.add(proxy);
    interactProxies.push(proxy);
    return proxy;
  }

  function registerOccluder(group, box) {
    const entries = [];
    const meshes = [];
    const seenMats = new Set();
    group.traverse((obj) => {
      if ((obj.isMesh || obj.isSprite) && obj.material) {
        if (obj.isMesh && obj.layers.isEnabled(0)) {
          meshes.push(obj);
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m, idx) => {
          const cloned = m.clone();
          if (Array.isArray(obj.material)) obj.material[idx] = cloned;
          else obj.material = cloned;
          if (!seenMats.has(cloned)) {
            seenMats.add(cloned);
            entries.push({
              mat: cloned,
              origTransparent: !!cloned.transparent,
              origOpacity: cloned.opacity ?? 1.0,
              origDepthWrite: cloned.depthWrite ?? true
            });
          }
        });
      }
    });
    occludables.push({ box, entries, meshes, opacity: 1.0, faded: false });
  }

  // Load all 20 Forma GLBs + 14 Ink Studio Splats in parallel
  const [
    cabinetGlb, shutterGlb, signGlb, sideRackGlb, bucketGlb, acUnitsGlb, shopShelvesGlb,
    kitchenGlb, riceCookerGlb, cartGlb, prepTableGlb, trashBucketGlb,
    woodStoolGlb, redStoolGlb, vendingGlb, lampGlb, bowlGlb, keiCarGlb,
    toteBagGlb, beerCratesGlb,
    catBodyGeo, catHeadGeo, catTailGeo, catPawGeo,
    mikanGeo, kuroGeo, kenjiGeo, taroGeo,
    aquascapeGeo, plantGeo, smallBushGeo, lanternGeo, catnipGeo, taiyakiGeo
  ] = await Promise.all([
    loadFormaGlb('aquarium-cabinet', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('aquarium-shutter', { castShadow: true }),
    loadFormaGlb('aquarium-sign', { castShadow: true }),
    loadFormaGlb('side-rack', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('water-bucket', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('ac-units', { castShadow: true }),
    loadFormaGlb('shop-shelves', { receiveShadow: true }),
    loadFormaGlb('kitchen-interior', { receiveShadow: true }),
    loadFormaGlb('rice-cooker', { castShadow: true }),
    loadFormaGlb('rolling-cart', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('prep-table', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('trash-bucket', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('wood-stool', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('red-stool', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('vending-machine', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('streetlamp', { castShadow: true, lambert: true }),
    loadFormaGlb('cat-bowl', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('kei-car', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('tote-bag', { castShadow: true, receiveShadow: true }),
    loadFormaGlb('beer-crates', { castShadow: true, receiveShadow: true }),
    loadSplatGeometry('./assets/splats/cat-white-body.splat'),
    loadSplatGeometry('./assets/splats/cat-white-head.splat'),
    loadSplatGeometry('./assets/splats/cat-white-tail.splat'),
    loadSplatGeometry('./assets/splats/cat-white-paw.splat'),
    loadSplatGeometry('./assets/splats/cat-mikan.splat'),
    loadSplatGeometry('./assets/splats/cat-kuro.splat'),
    loadSplatGeometry('./assets/splats/npc-kenji.splat'),
    loadSplatGeometry('./assets/splats/npc-taro.splat'),
    loadSplatGeometry('./assets/splats/aquascape.splat'),
    loadSplatGeometry('./assets/splats/potted-plant.splat'),
    loadSplatGeometry('./assets/splats/small-bush.splat'),
    loadSplatGeometry('./assets/splats/lantern-red.splat'),
    loadSplatGeometry('./assets/splats/catnip.splat'),
    loadSplatGeometry('./assets/splats/taiyaki.splat')
  ]);

  // ---------------------------------------------------------------------------
  // 1. GROUND: PBR WET BLUE-SLATE SIDEWALK + STREET + MANHOLE + ROAD MARKINGS
  // ---------------------------------------------------------------------------
  const swTex = createSidewalkPBR(11, 2.5);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 24),
    new THREE.MeshStandardMaterial({
      map: swTex.map,
      roughnessMap: swTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.08,
      bumpMap: swTex.bumpMap,
      bumpScale: 0.028
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -1.6);
  ground.receiveShadow = true;
  world.add(ground);

  // Invisible walkable ground plane for Raycaster click/tap-to-walk
  const walkPlane = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), invisibleHitMat);
  walkPlane.rotation.x = -Math.PI / 2;
  walkPlane.position.set(0, 0.005, -1.6);
  walkPlane.layers.set(1);
  world.add(walkPlane);

  // Pixelcore cyan target ripple ring for click-to-walk feedback
  const walkMarkerMat = new THREE.MeshBasicMaterial({
    color: 0x62f7ff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const walkMarker = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.28, 16), walkMarkerMat);
  walkMarker.rotation.x = -Math.PI / 2;
  walkMarker.position.y = 0.035;
  walkMarker.layers.set(1);
  walkMarker.visible = false;
  world.add(walkMarker);

  const asphaltPBR = createAsphaltTex(10, 3);
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 5.8),
    new THREE.MeshStandardMaterial({
      map: asphaltPBR.map,
      roughnessMap: asphaltPBR.roughnessMap,
      roughness: 0.92,
      metalness: 0.06
    })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.012, 4.55);
  road.receiveShadow = true;
  world.add(road);

  // Circular cast-iron manhole decal on wet Tokyo street
  const manhole = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.92),
    new THREE.MeshStandardMaterial({
      map: createManholeTex(),
      transparent: true,
      roughness: 0.55,
      metalness: 0.45
    })
  );
  manhole.rotation.x = -Math.PI / 2;
  manhole.position.set(0.65, 0.018, 2.85);
  manhole.receiveShadow = true;
  world.add(manhole);

  // Crisp 2-step concrete curb + dark gutter channel
  addBox(world, 30, 0.11, 0.24, 0x163245, 0, 0.055, 1.58, { receiveShadow: true });
  addBox(world, 30, 0.06, 0.22, 0x0b1a26, 0, 0.030, 1.80, { receiveShadow: true });
  addBox(world, 30, 0.11, 0.24, 0x163245, 0, 0.055, 7.32, { receiveShadow: true });

  // Instanced Draw-Call Batching: Crosswalk Stripes (6) + Road Dashes (8) = 1 Draw Call!
  const markDummy = new THREE.Object3D();
  const roadMarkInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.01, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    14
  );
  const cwCol = new THREE.Color(0x738899);
  const dashCol = new THREE.Color(0xa17f35);
  for (let i = 0; i < 6; i++) {
    markDummy.position.set(-6.4, 0.018, 2.55 + i * 0.80);
    markDummy.scale.set(1.9, 1.0, 0.46);
    markDummy.updateMatrix();
    roadMarkInst.setMatrixAt(i, markDummy.matrix);
    roadMarkInst.setColorAt(i, cwCol);
  }
  for (let i = 0; i < 8; i++) {
    markDummy.position.set(-11 + i * 3.2, 0.018, 4.55);
    markDummy.scale.set(1.4, 1.0, 0.13);
    markDummy.updateMatrix();
    roadMarkInst.setMatrixAt(6 + i, markDummy.matrix);
    roadMarkInst.setColorAt(6 + i, dashCol);
  }
  roadMarkInst.instanceMatrix.needsUpdate = true;
  if (roadMarkInst.instanceColor) roadMarkInst.instanceColor.needsUpdate = true;
  world.add(roadMarkInst);

  // ---------------------------------------------------------------------------
  // 2. HERO BUILDING GROUP: AQUARIUM SHOP ("水族") + DOORWAY + OLIVE KITCHEN
  // ---------------------------------------------------------------------------
  const aqX = -1.8;
  const aqZ = -3.8;
  addAABB(-0.25, -4.65, 9.7, 3.6, '#1c889e');

  const heroBuildingGroup = new THREE.Group();
  world.add(heroBuildingGroup);

  addBox(heroBuildingGroup, 10.2, 3.8, 1.5, 0x070d14, -0.3, 1.9, -5.75, { castShadow: true });
  addBox(heroBuildingGroup, 10.2, 3.4, 3.7, 0x081018, -0.3, 5.5, -4.75, { castShadow: true });
  const upperFacadeTex = createUpperFacadeTex();
  const upperFacadePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(10.18, 3.38),
    new THREE.MeshStandardMaterial({ map: upperFacadeTex, roughness: 0.88, metalness: 0.05 })
  );
  upperFacadePlane.position.set(-0.3, 5.5, -2.892);
  heroBuildingGroup.add(upperFacadePlane);
  [-3.4, -0.3, 2.8].forEach((wx) => {
    addBox(heroBuildingGroup, 1.65, 1.35, 0.08, 0x0c1926, wx, 5.25, -2.88);
    addBox(heroBuildingGroup, 1.72, 0.06, 0.12, 0x162b3d, wx, 4.58, -2.86);
    addBox(heroBuildingGroup, 0.05, 1.35, 0.10, 0x122230, wx, 5.25, -2.85);
    addBox(heroBuildingGroup, 1.65, 0.05, 0.10, 0x122230, wx, 5.25, -2.85);
  });

  addBox(heroBuildingGroup, 0.55, 3.8, 2.0, 0x0e1d2b, -4.95, 1.9, -3.95, { castShadow: true });
  acUnitsGlb.position.set(-4.88, 1.15, -3.05);
  acUnitsGlb.rotation.y = Math.PI / 2;
  heroBuildingGroup.add(acUnitsGlb);

  sideRackGlb.position.set(-4.42, 0, -3.15);
  heroBuildingGroup.add(sideRackGlb);
  addCircleCol(-4.42, -3.15, 0.36);

  bucketGlb.position.set(-4.25, 0, -2.35);
  world.add(bucketGlb);
  // Subtle water surface meniscus inside the galvanized bucket
  const bucketWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.155, 14),
    new THREE.MeshStandardMaterial({ color: 0x3b8ea6, roughness: 0.14, metalness: 0.25 })
  );
  bucketWater.rotation.x = -Math.PI / 2;
  bucketWater.position.set(-4.25, 0.27, -2.35);
  world.add(bucketWater);
  addCircleCol(-4.25, -2.35, 0.24);

  cabinetGlb.position.set(aqX, 0, aqZ);
  heroBuildingGroup.add(cabinetGlb);
  const cabinetDoorOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(4.30, 0.72),
    new THREE.MeshStandardMaterial({
      map: createCabinetFrontTex(),
      roughness: 0.62,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1
    })
  );
  cabinetDoorOverlay.position.set(aqX, 0.52, aqZ + 0.896);
  heroBuildingGroup.add(cabinetDoorOverlay);

  shutterGlb.position.set(-1.1, 3.12, aqZ + 0.92);
  heroBuildingGroup.add(shutterGlb);
  const shutterOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(5.80, 0.96),
    new THREE.MeshStandardMaterial({
      map: createShutterTex(),
      roughness: 0.54,
      metalness: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -1
    })
  );
  shutterOverlay.position.set(-1.1, 3.60, aqZ + 1.004);
  heroBuildingGroup.add(shutterOverlay);

  signGlb.position.set(aqX - 0.1, 4.58, aqZ + 1.02);
  heroBuildingGroup.add(signGlb);
  const signTexPair = createAquariumSignTex();
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.90, 0.66),
    new THREE.MeshStandardMaterial({
      map: signTexPair.map,
      emissive: 0xffffff,
      emissiveMap: signTexPair.emissiveMap,
      emissiveIntensity: 1.35,
      roughness: 0.45
    })
  );
  signFace.position.set(aqX - 0.1, 4.58, aqZ + 1.13);
  heroBuildingGroup.add(signFace);

  const tankBack = new THREE.Mesh(
    new THREE.PlaneGeometry(4.36, 2.06),
    new THREE.MeshBasicMaterial({ map: createAquariumBackTex() })
  );
  tankBack.position.set(aqX, 2.08, aqZ - 0.86);
  heroBuildingGroup.add(tankBack);

  const innerWallMat = new THREE.MeshLambertMaterial({ color: 0x0a3845 });
  const tLeft = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 2.06), innerWallMat);
  tLeft.rotation.y = Math.PI / 2;
  tLeft.position.set(aqX - 2.18, 2.08, aqZ);
  heroBuildingGroup.add(tLeft);
  const tRight = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 2.06), innerWallMat);
  tRight.rotation.y = -Math.PI / 2;
  tRight.position.set(aqX + 2.18, 2.08, aqZ);
  heroBuildingGroup.add(tRight);

  addBox(heroBuildingGroup, 4.34, 0.16, 1.72, 0xdfd8c0, aqX, 1.09, aqZ, { receiveShadow: true });
  const sandSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(4.32, 1.70),
    new THREE.MeshLambertMaterial({ map: createAquariumSandTex() })
  );
  sandSurface.rotation.x = -Math.PI / 2;
  sandSurface.position.set(aqX, 1.174, aqZ);
  heroBuildingGroup.add(sandSurface);

  const causticsUniforms = { uTime: { value: 0 } };
  const sandShimmer = new THREE.Mesh(
    new THREE.PlaneGeometry(4.1, 1.5),
    new THREE.ShaderMaterial({
      uniforms: causticsUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uTime; varying vec2 vUv;
        void main() {
          vec2 p = vUv * vec2(7.0, 3.6);
          float w = sin(p.x*3.0 + uTime*1.2)*cos(p.y*2.7 - uTime*1.0);
          float r = pow(clamp(1.0 - abs(w)*0.65, 0.0, 1.0), 3.0);
          float mask = smoothstep(1.0, 0.15, length((vUv - vec2(0.5)) * vec2(1.85, 1.95)));
          gl_FragColor = vec4(0.45, 0.96, 0.94, r * mask * 0.22);
        }
      `
    })
  );
  sandShimmer.rotation.x = -Math.PI / 2;
  sandShimmer.position.set(aqX, 1.18, aqZ);
  sandShimmer.layers.set(1);
  heroBuildingGroup.add(sandShimmer);

  // Hybrid Ink Studio Driftwood/Hardscape Core + 36 Alpha-Cutout Botanical Foliage Cards (Layer 1)
  const aquascapeSplat = createSplatMesh(aquascapeGeo, { splatScale: 0.56, swayAmp: 0.012, emissive: 0.08 });
  aquascapeSplat.position.set(aqX, 1.10, aqZ);
  heroBuildingGroup.add(aquascapeSplat);

  const plantCardGeo = buildCrossedPlantGeo(0.64, 1.24);
  const foliagePlacements = {
    emerald: [
      [-1.78, -0.45, 1.12, 1.38], [-1.52, -0.22, 1.05, 1.32], [-1.30, -0.52, 1.22, 1.44],
      [-1.12, 0.08, 0.88, 1.08], [-0.95, -0.42, 1.10, 1.34], [-0.62, -0.55, 1.08, 1.28],
      [-0.35, -0.18, 0.86, 1.02], [-0.08, -0.48, 0.96, 1.16], [0.24, -0.50, 0.94, 1.10],
      [-1.65, 0.30, 0.78, 0.92], [-0.80, 0.26, 0.72, 0.88], [0.55, 0.34, 0.68, 0.78]
    ],
    lime: [
      [-1.42, -0.35, 1.16, 1.42], [-1.06, -0.25, 1.04, 1.26], [-0.72, -0.40, 1.14, 1.36],
      [-0.48, -0.50, 1.06, 1.30], [-0.18, -0.28, 0.98, 1.16], [0.12, -0.42, 1.00, 1.22],
      [0.42, -0.22, 0.88, 1.05], [-1.25, 0.18, 0.82, 0.98], [-0.52, 0.14, 0.76, 0.92],
      [-1.62, -0.10, 0.96, 1.18], [-0.22, 0.22, 0.70, 0.84], [0.78, -0.38, 0.92, 1.10]
    ],
    rotala: [
      [0.72, -0.44, 1.06, 1.32], [0.96, -0.20, 1.00, 1.22], [1.18, -0.48, 1.14, 1.40],
      [1.38, -0.16, 1.04, 1.28], [1.58, -0.42, 1.12, 1.38], [1.76, -0.26, 0.98, 1.22],
      [1.12, 0.16, 0.82, 0.98], [1.46, 0.20, 0.78, 0.94], [0.85, 0.12, 0.74, 0.90],
      [1.64, 0.28, 0.70, 0.84], [0.46, -0.46, 0.96, 1.16], [1.32, -0.56, 1.10, 1.34]
    ]
  };
  const foliageDummy = new THREE.Object3D();
  for (const [variant, list] of Object.entries(foliagePlacements)) {
    const tex = createBotanicalCardTex(variant);
    const mat = createBotanicalMaterial(tex, causticsUniforms.uTime);
    const inst = new THREE.InstancedMesh(plantCardGeo, mat, list.length);
    inst.layers.set(1);
    list.forEach(([ox, oz, sx, sy], idx) => {
      foliageDummy.position.set(aqX + ox, 1.14, aqZ + oz);
      foliageDummy.rotation.set(0, idx * 0.65, 0);
      foliageDummy.scale.set(sx, sy, sx);
      foliageDummy.updateMatrix();
      inst.setMatrixAt(idx, foliageDummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    heroBuildingGroup.add(inst);
  }

  // Instanced Aquarium Fish (2 InstancedMeshes: Bodies + Tails, 12 fish = 2 draw calls!)
  const FISH_COUNT = 12;
  const fishPalette = [0xff6a2e, 0xff9f43, 0xffffff, 0x38e8ff, 0xff4d6d, 0xffd166];
  const fishBodyGeo = new THREE.SphereGeometry(0.046, 6, 5);
  fishBodyGeo.scale(0.65, 0.85, 1.65);
  const fishTailGeo = new THREE.ConeGeometry(0.04, 0.085, 3);
  fishTailGeo.rotateX(Math.PI / 2);

  const fishBodyInst = new THREE.InstancedMesh(fishBodyGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), FISH_COUNT);
  const fishTailInst = new THREE.InstancedMesh(fishTailGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), FISH_COUNT);
  fishBodyInst.layers.set(1);
  fishTailInst.layers.set(1);

  const aqFishes = [];
  for (let i = 0; i < FISH_COUNT; i++) {
    const col = new THREE.Color(fishPalette[i % fishPalette.length]);
    const tailCol = i % 2 === 0 ? new THREE.Color(0xffffff) : col;
    fishBodyInst.setColorAt(i, col);
    fishTailInst.setColorAt(i, tailCol);

    const cx = aqX + (Math.random() - 0.5) * 1.4;
    const cy = 1.45 + Math.random() * 1.05;
    const cz = aqZ + (Math.random() - 0.5) * 0.42;
    const rx = 0.65 + Math.random() * 0.82;
    const rz = 0.20 + Math.random() * 0.20;
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      pts.push(new THREE.Vector3(cx + Math.cos(a) * rx, cy + Math.sin(a * 2) * 0.09, cz + Math.sin(a) * rz));
    }
    aqFishes.push({
      curve: new THREE.CatmullRomCurve3(pts, true),
      u: Math.random(),
      speed: 0.065 + Math.random() * 0.05
    });
  }
  if (fishBodyInst.instanceColor) fishBodyInst.instanceColor.needsUpdate = true;
  if (fishTailInst.instanceColor) fishTailInst.instanceColor.needsUpdate = true;
  heroBuildingGroup.add(fishBodyInst, fishTailInst);

  // Instanced Rising Micro-Bubbles (1 draw call for all 14 bubbles!)
  const BUBBLE_COUNT = 14;
  const bubbleInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.020, 5, 5),
    new THREE.MeshBasicMaterial({ color: 0xe2ffff, transparent: true, opacity: 0.62 }),
    BUBBLE_COUNT
  );
  bubbleInst.layers.set(1);
  const aqBubbles = [];
  for (let i = 0; i < BUBBLE_COUNT; i++) {
    const bx = aqX - 1.70 + (i % 2) * 3.25 + (Math.random() - 0.5) * 0.14;
    const bz = aqZ - 0.42 + (Math.random() - 0.5) * 0.16;
    aqBubbles.push({
      bx,
      y: 1.25 + Math.random() * 1.6,
      bz,
      speed: 0.40 + Math.random() * 0.30
    });
  }
  heroBuildingGroup.add(bubbleInst);

  // Aquarium LED Tube + Chrome Mounting Clips + Meniscus + Custom Fresnel Glass Shader!
  addBox(heroBuildingGroup, 4.18, 0.06, 0.10, 0xeaffff, aqX, 3.04, aqZ + 0.72, { basic: true });
  addBox(heroBuildingGroup, 0.08, 0.12, 0.16, 0xa8c2cf, aqX - 2.02, 3.04, aqZ + 0.72, { standard: true, roughness: 0.35 });
  addBox(heroBuildingGroup, 0.08, 0.12, 0.16, 0xa8c2cf, aqX + 2.02, 3.04, aqZ + 0.72, { standard: true, roughness: 0.35 });
  const meniscus = new THREE.Mesh(
    new THREE.PlaneGeometry(4.32, 1.72),
    new THREE.MeshBasicMaterial({ color: 0x7ff5f5, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })
  );
  meniscus.rotation.x = -Math.PI / 2;
  meniscus.position.set(aqX, 2.94, aqZ);
  meniscus.layers.set(1);
  heroBuildingGroup.add(meniscus);

  const glassUniforms = { uTime: causticsUniforms.uTime, uOpacity: { value: 1.0 } };
  const frontGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(4.36, 2.05),
    new THREE.ShaderMaterial({
      uniforms: glassUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(1.0 - abs(dot(normalize(vNormalV), normalize(vViewDir))), 2.6);
          float topGlare = smoothstep(0.76, 1.0, vUv.y) * 0.22;
          float diag = smoothstep(0.92, 0.99, sin((vUv.x * 3.0 + vUv.y * 1.8) * 3.14159 - uTime * 0.35)) * 0.08;
          float alpha = clamp((0.05 + fresnel * 0.20 + topGlare + diag) * uOpacity, 0.0, 0.45);
          vec3 col = mix(vec3(0.55, 0.96, 1.0), vec3(0.92, 1.0, 1.0), topGlare * 2.5);
          gl_FragColor = vec4(col, alpha);
        }
      `
    })
  );
  frontGlass.position.set(aqX, 2.08, aqZ + 0.88);
  frontGlass.layers.set(1);
  heroBuildingGroup.add(frontGlass);

  const edgeMat = new THREE.MeshBasicMaterial({ color: 0x86f5f5 });
  addBox(heroBuildingGroup, 4.40, 0.035, 0.035, 0x86f5f5, aqX, 3.10, aqZ + 0.88, { mat: edgeMat });
  addBox(heroBuildingGroup, 4.40, 0.035, 0.035, 0x86f5f5, aqX, 1.04, aqZ + 0.88, { mat: edgeMat });
  addBox(heroBuildingGroup, 0.035, 2.08, 0.035, 0x86f5f5, aqX - 2.19, 2.08, aqZ + 0.88, { mat: edgeMat });
  addBox(heroBuildingGroup, 0.035, 2.08, 0.035, 0x86f5f5, aqX + 2.19, 2.08, aqZ + 0.88, { mat: edgeMat });

  // Open Aquarium Shop Side Doorway (x = 0.98) + aluminum trim strips
  addBox(heroBuildingGroup, 1.25, 2.95, 0.20, 0x0f2d3c, 0.98, 1.48, -4.95);
  addBox(heroBuildingGroup, 0.14, 2.95, 1.85, 0x0c212c, 0.42, 1.48, -4.05);
  addBox(heroBuildingGroup, 0.14, 2.95, 1.85, 0x0c212c, 1.52, 1.48, -4.05);
  addBox(heroBuildingGroup, 0.04, 2.94, 0.04, 0x7fa1b2, 0.46, 1.48, -2.96, { standard: true, roughness: 0.35 });
  addBox(heroBuildingGroup, 0.04, 2.94, 0.04, 0x7fa1b2, 1.48, 1.48, -2.96, { standard: true, roughness: 0.35 });
  shopShelvesGlb.position.set(0.96, 0, -4.15);
  shopShelvesGlb.rotation.y = -0.35;
  heroBuildingGroup.add(shopShelvesGlb);

  // Warm Olive-Amber Japanese Kitchen inside Hero Building Group
  addBox(heroBuildingGroup, 3.1, 3.25, 0.14, 0x484f39, 2.95, 1.62, -5.02, { standard: true, roughness: 0.82 });
  const kitchenBackWall = new THREE.Mesh(
    new THREE.PlaneGeometry(3.06, 3.20),
    new THREE.MeshStandardMaterial({ map: createKitchenWallTex(), roughness: 0.72, metalness: 0.08 })
  );
  kitchenBackWall.position.set(2.95, 1.62, -4.945);
  heroBuildingGroup.add(kitchenBackWall);
  addBox(heroBuildingGroup, 0.14, 3.25, 2.15, 0x26291c, 1.52, 1.62, -4.05);
  addBox(heroBuildingGroup, 0.14, 3.25, 2.15, 0x26291c, 4.42, 1.62, -4.05);

  kitchenGlb.position.set(2.95, 0, -4.25);
  heroBuildingGroup.add(kitchenGlb);

  riceCookerGlb.position.set(3.05, 0.97, -4.22);
  heroBuildingGroup.add(riceCookerGlb);
  const ricePanelOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.095),
    new THREE.MeshStandardMaterial({ map: createRiceCookerFaceTex(), roughness: 0.42 })
  );
  ricePanelOverlay.position.set(3.05, 1.13, -4.22 + 0.253);
  heroBuildingGroup.add(ricePanelOverlay);

  const awningMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.07, 1.25),
    new THREE.MeshLambertMaterial({ map: createAwningTex() })
  );
  awningMesh.position.set(4.55, 3.02, -3.20);
  awningMesh.rotation.x = 0.28;
  awningMesh.castShadow = true;
  heroBuildingGroup.add(awningMesh);

  registerOccluder(heroBuildingGroup, {
    minX: -5.4, maxX: 4.9, minY: 0.0, maxY: 7.2, minZ: -6.6, maxZ: -2.8
  });

  // Street-edge kitchen & alley props
  const kBush = createSplatMesh(smallBushGeo, { splatScale: 1.18, swayAmp: 0.014 });
  kBush.position.set(1.92, 0, -2.35);
  world.add(kBush);
  addShadow(world, 1.92, -2.35, 0.45, 0.45);
  addCircleCol(1.92, -2.35, 0.20);

  cartGlb.position.set(3.25, 0, -2.45);
  world.add(cartGlb);
  addCircleCol(3.25, -2.45, 0.38);

  trashBucketGlb.position.set(3.98, 0, -2.18);
  world.add(trashBucketGlb);
  addCircleCol(3.98, -2.18, 0.24);

  prepTableGlb.position.set(4.65, 0, -3.15);
  world.add(prepTableGlb);
  addAABB(4.65, -3.15, 0.95, 0.70);

  redStoolGlb.position.set(4.68, 0, -2.22);
  world.add(redStoolGlb);
  addCircleCol(4.68, -2.22, 0.24);

  beerCratesGlb.position.set(5.68, 0, -2.82);
  beerCratesGlb.rotation.y = -0.18;
  world.add(beerCratesGlb);
  addShadow(world, 5.68, -2.82, 0.55, 0.45);
  addAABB(5.68, -2.82, 0.52, 0.42);

  const steamPuffs = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softGlowTex, color: 0xffe5bd, transparent: true, opacity: 0.24, depthWrite: false
    }));
    sp.layers.set(1);
    world.add(sp);
    steamPuffs.push({ sp, ox: 3.05, oy: 1.42, oz: -4.22, life: (i / 6) * 2.4, max: 2.4 });
  }

  const leftPlant = createSplatMesh(plantGeo, { splatScale: 1.20, swayAmp: 0.015 });
  leftPlant.position.set(-5.30, 0, -2.20);
  world.add(leftPlant);
  addShadow(world, -5.30, -2.20, 0.65, 0.65);
  addCircleCol(-5.30, -2.20, 0.26);

  const leftSmallBush = createSplatMesh(smallBushGeo, { splatScale: 1.18, swayAmp: 0.014 });
  leftSmallBush.position.set(-4.82, 0, -1.78);
  world.add(leftSmallBush);
  addShadow(world, -4.82, -1.78, 0.45, 0.45);
  addCircleCol(-4.82, -1.78, 0.20);

  // ---------------------------------------------------------------------------
  // 3. LEFT CAT CAFE ("ねこ茶") & RIGHT YOKOCHO ALLEY — WITH OCCLUSION FADE
  // ---------------------------------------------------------------------------
  addAABB(-9.2, -4.8, 4.6, 3.6, '#6e4730');
  const cafeBuildingGroup = new THREE.Group();
  world.add(cafeBuildingGroup);

  addBox(cafeBuildingGroup, 4.6, 3.5, 3.6, 0x16110e, -9.2, 1.75, -4.8, { castShadow: true });
  addBox(cafeBuildingGroup, 4.6, 2.8, 3.6, 0x0f0c0b, -9.2, 4.9, -4.8, { castShadow: true });
  const cafeWinTex = createCafeWindowTex();
  const cafeWin = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 1.55),
    new THREE.MeshStandardMaterial({
      map: cafeWinTex.map,
      emissive: 0xffffff,
      emissiveMap: cafeWinTex.emissiveMap,
      emissiveIntensity: 0.95,
      roughness: 0.65
    })
  );
  cafeWin.position.set(-9.2, 1.62, -2.98);
  cafeBuildingGroup.add(cafeWin);
  addBox(cafeBuildingGroup, 3.4, 0.08, 1.0, 0x943c29, -9.2, 2.95, -2.55, { rx: 0.26 });
  // 3 hanging terracotta/indigo Japanese noren curtains under cafe awning
  const norenColors = [0x6e2a1e, 0x7d3224, 0x6e2a1e];
  norenColors.forEach((col, ni) => {
    const noren = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.64),
      new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })
    );
    noren.position.set(-10.05 + ni * 0.85, 2.48, -2.08);
    cafeBuildingGroup.add(noren);
  });
  addNeonSign(cafeBuildingGroup, 'ねこ茶', -9.2, 3.92, -2.9, 2.0, 0.74, '#1a110d', '#ffb463', '#fff4e0', '#ff9933');

  registerOccluder(cafeBuildingGroup, {
    minX: -11.5, maxX: -6.9, minY: 0.0, maxY: 6.4, minZ: -6.8, maxZ: -2.6
  });

  addAABB(9.8, -5.0, 4.4, 4.2, '#243447');
  const yokochoBuildingGroup = new THREE.Group();
  world.add(yokochoBuildingGroup);

  addBox(yokochoBuildingGroup, 4.4, 6.2, 4.2, 0x091019, 9.8, 3.1, -5.0, { castShadow: true });
  addNeonSign(yokochoBuildingGroup, '横丁', 8.5, 3.85, -2.85, 1.65, 0.72, '#180f21', '#ff5c8a', '#ffe8f2', '#ff477e');

  vendingGlb.position.set(8.15, 0, -2.75);
  yokochoBuildingGroup.add(vendingGlb);
  const vendTex = createVendingFrontTex();
  const vendDisplayOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(0.80, 0.82),
    new THREE.MeshStandardMaterial({
      map: vendTex.map,
      emissive: 0xffffff,
      emissiveMap: vendTex.emissiveMap,
      emissiveIntensity: 1.15,
      roughness: 0.3
    })
  );
  vendDisplayOverlay.position.set(8.15, 1.32, -2.75 + 0.332);
  yokochoBuildingGroup.add(vendDisplayOverlay);
  addAABB(8.15, -2.75, 1.1, 0.9);
  const vendingSpot = { x: 8.15, z: -2.05 };
  addInteractProxy(world, 8.15, 1.0, -2.65, 0.75, 'vending', vendingSpot);

  registerOccluder(yokochoBuildingGroup, {
    minX: 7.6, maxX: 12.0, minY: 0.0, maxY: 6.4, minZ: -7.2, maxZ: -2.6
  });

  const lanterns = [];
  [[6.4, 3.55, -2.6], [6.4, 3.55, -5.2], [6.4, 3.55, -7.8], [-6.1, 3.25, -2.7], [-6.1, 3.25, -5.5]].forEach(([lx, ly, lz]) => {
    const lan = createSplatMesh(lanternGeo, { splatScale: 1.25, emissive: 0.65 });
    lan.position.set(lx, ly, lz);
    world.add(lan);
    lanterns.push(lan);
  });

  [[-7.8, 1.45], [7.2, 1.45]].forEach(([sx, sz]) => {
    const l = lampGlb.clone();
    l.position.set(sx, 0, sz);
    world.add(l);
    addCircleCol(sx, sz, 0.22);
  });

  // ---------------------------------------------------------------------------
  // 4. ATMOSPHERIC NIGHT DRIZZLE / LIGHT-BEAM DUST MOTES (THREE.Points, 1 draw call)
  // ---------------------------------------------------------------------------
  const MOTE_COUNT = 85;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const moteSeed = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePos[i * 3] = -8.5 + Math.random() * 16.5;
    motePos[i * 3 + 1] = 0.4 + Math.random() * 4.4;
    motePos[i * 3 + 2] = -4.2 + Math.random() * 7.2;
    moteSeed[i] = Math.random() * 6.283;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));

  const moteMat = new THREE.ShaderMaterial({
    uniforms: { uTime: causticsUniforms.uTime },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      varying float vBeam;
      varying vec3 vCol;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - uTime * (0.28 + fract(aSeed) * 0.16), 4.4) + 0.25;
        p.x += sin(uTime * 0.9 + aSeed) * 0.14;

        // Brighten motes passing through the Cyan Aquarium Beam or Warm Olive Kitchen Beam
        float aqBeam = smoothstep(2.4, 0.0, abs(p.x + 1.8)) * smoothstep(2.6, 0.0, abs(p.z + 1.5));
        float kitBeam = smoothstep(1.8, 0.0, abs(p.x - 2.95)) * smoothstep(2.4, 0.0, abs(p.z + 2.0));
        vBeam = 0.25 + aqBeam * 0.75 + kitBeam * 0.65;
        vCol = mix(vec3(0.45, 0.75, 0.95), vec3(0.42, 0.96, 0.98), aqBeam);
        vCol = mix(vCol, vec3(1.0, 0.76, 0.44), kitBeam);

        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 2.0 + vBeam * 1.5;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying float vBeam;
      varying vec3 vCol;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = dot(c, c);
        if (d > 0.25) discard;
        gl_FragColor = vec4(vCol, (1.0 - d * 4.0) * vBeam * 0.42);
      }
    `
  });
  const motesPoints = new THREE.Points(moteGeo, moteMat);
  motesPoints.layers.set(1);
  world.add(motesPoints);

  // ---------------------------------------------------------------------------
  // 5. PLAYABLE ARTICULATED WHITE PERSIAN CAT WITH SUPER CUTE KAWAII EYES
  // ---------------------------------------------------------------------------
  const playerRoot = new THREE.Group();
  const playerBodyGrp = new THREE.Group();
  playerRoot.add(playerBodyGrp);

  playerBodyGrp.add(createSplatMesh(catBodyGeo, { splatScale: 1.22, emissive: 0.08 }));

  const playerHead = new THREE.Group();
  playerHead.position.set(0, 0.56, 0.29);
  playerHead.add(createSplatMesh(catHeadGeo, { splatScale: 1.20, emissive: 0.10 }));
  const playerEyes = addCuteCatFace(playerHead, {
    irisColor: 0x48d9ff,
    eyeZ: 0.214,
    eyeY: 0.012,
    eyeSpacing: 0.088,
    scale: 1.0,
    whiskerColor: 0xedf6fc
  });
  playerBodyGrp.add(playerHead);

  const playerTail = new THREE.Group();
  playerTail.position.set(0, 0.34, -0.29);
  playerTail.add(createSplatMesh(catTailGeo, { splatScale: 1.22, emissive: 0.08 }));
  playerBodyGrp.add(playerTail);

  const playerPaws = [];
  [[-0.13, 0.21, 0.18], [0.13, 0.21, 0.18], [-0.13, 0.21, -0.18], [0.13, 0.21, -0.18]].forEach(([px, py, pz]) => {
    const leg = new THREE.Group();
    leg.position.set(px, py, pz);
    leg.add(createSplatMesh(catPawGeo, { splatScale: 1.20, emissive: 0.08 }));
    playerBodyGrp.add(leg);
    playerPaws.push(leg);
  });

  playerRoot.position.set(-2.75, 0, -1.15);
  playerRoot.rotation.y = -0.38;
  world.add(playerRoot);
  const catShadow = addShadow(world, -2.75, -1.15, 0.85, 0.85, 0.03);
  const player = {
    root: playerRoot,
    bodyGrp: playerBodyGrp,
    head: playerHead,
    tail: playerTail,
    paws: playerPaws,
    eyes: playerEyes,
    shadow: catShadow
  };

  // ---------------------------------------------------------------------------
  // 6. INK STUDIO GAUSSIAN SPLAT NPCs + RAYCASTER INTERACT PROXIES
  // ---------------------------------------------------------------------------
  woodStoolGlb.position.set(-1.55, 0, -2.05);
  world.add(woodStoolGlb);
  addCircleCol(-1.55, -2.05, 0.40);

  // Kenji's canvas tote bag resting beside the wooden stool
  toteBagGlb.position.set(-1.12, 0, -2.02);
  toteBagGlb.rotation.y = 0.28;
  world.add(toteBagGlb);
  addShadow(world, -1.12, -2.02, 0.36, 0.26, 0.02);

  const kenjiGroup = new THREE.Group();
  kenjiGroup.position.set(-1.55, 0, -2.05);
  kenjiGroup.rotation.y = Math.PI + 0.22;
  kenjiGroup.add(createSplatMesh(kenjiGeo, { splatScale: 1.26, emissive: 0.04 }));
  world.add(kenjiGroup);
  addShadow(world, -1.55, -2.05, 0.85, 0.85, 0.03);

  const taroGroup = new THREE.Group();
  taroGroup.position.set(5.45, 0, -2.05);
  taroGroup.rotation.y = -0.35;
  taroGroup.add(createSplatMesh(taroGeo, { splatScale: 1.26, emissive: 0.05 }));
  world.add(taroGroup);
  addShadow(world, 5.45, -2.05, 0.85, 0.85, 0.03);
  addCircleCol(5.45, -2.05, 0.40);

  const humanNPCs = [
    {
      id: 'kenji', name: 'ケンジ · KENJI', role: 'Aquarium Watcher',
      group: kenjiGroup, x: -1.55, z: -2.05,
      avatar: portraits.kenji,
      greeting: "Hey snowy kitty! Look how the planted tank glows tonight—meow by the glass and the neon fish will swim right up to you.",
      choices: [
        { label: "Meow at the fish ♪", reply: "Haha! They love you! I spotted 5 Golden Taiyaki tucked around the block if you're hunting snacks.", reaction: "🐠" },
        { label: "Purr by his stool", reply: "So fluffy! This little corner is the calmest spot in Tokyo after midnight.", reaction: "💙" }
      ]
    },
    {
      id: 'taro', name: 'タロウ · CHEF TARO', role: 'Night Kitchen Master',
      group: taroGroup, x: 5.45, z: -2.05,
      avatar: portraits.taro,
      greeting: "Irasshaimase, little cloud! Fresh rice is steaming in the cooker, and I left ceramic food bowls out along the sidewalk for you.",
      choices: [
        { label: "Meow gratefully ♪", reply: "Munch away! And check the Yokocho vending machine around the corner—it drops rolling Ramune cans!", reaction: "🍚" },
        { label: "Sniff the warm steam", reply: "Nothing beats a midnight kitchen glow on a chilly night.", reaction: "♨️" }
      ]
    }
  ];
  humanNPCs.forEach((h) => addInteractProxy(world, h.x, 0.9, h.z, 0.65, 'human', h));

  const mikanGroup = new THREE.Group();
  mikanGroup.position.set(-6.1, 0, -1.2);
  mikanGroup.add(createSplatMesh(mikanGeo, { splatScale: 1.26, emissive: 0.08 }));
  const mikanHead = new THREE.Group();
  mikanHead.position.set(0, 0.54, 0.30);
  addCuteCatFace(mikanHead, { irisColor: 0x6de388, eyeZ: 0.200, eyeY: 0.012, eyeSpacing: 0.080, scale: 0.94, whiskerColor: 0xffe4c4 });
  mikanGroup.add(mikanHead);
  world.add(mikanGroup);
  const mikanShadow = addShadow(world, -6.1, -1.2, 0.78, 0.78, 0.03);

  const kuroGroup = new THREE.Group();
  kuroGroup.position.set(6.5, 0, -2.5);
  kuroGroup.add(createSplatMesh(kuroGeo, { splatScale: 1.26, emissive: 0.08 }));
  const kuroHead = new THREE.Group();
  kuroHead.position.set(0, 0.54, 0.30);
  addCuteCatFace(kuroHead, { irisColor: 0xffd166, eyeZ: 0.196, eyeY: 0.012, eyeSpacing: 0.078, scale: 0.92, whiskerColor: 0x8ea4bd });
  kuroGroup.add(kuroHead);
  world.add(kuroGroup);
  const kuroShadow = addShadow(world, 6.5, -2.5, 0.78, 0.78, 0.03);

  const aiCats = [
    {
      id: 'mikan', name: 'ミカン · MIKAN', role: 'Cat Cafe Tabby',
      group: mikanGroup, shadow: mikanShadow,
      waypoints: [[-6.1, -1.2], [-6.1, -7.2], [-9.5, -7.2], [-6.1, 0.4]],
      wpIdx: 0, waitTimer: 1.2, walkCycle: 0,
      avatar: portraits.mikan,
      greeting: "Mrrrow~ The Cat Cafe smells like warm taiyaki tonight! Want to kick the yarn balls around the sidewalk?",
      choices: [
        { label: "Meow excitedly ♪", reply: "Yes!! And if you sniff the glowing mint catnip by the alley, you'll get 10 seconds of turbo zoomies!", reaction: "🧶" },
        { label: "Touch noses", reply: "Purrr~ Best midnight patrol partner ever.", reaction: "✨" }
      ]
    },
    {
      id: 'kuro', name: 'クロ · KURO', role: 'Yokocho Tuxedo Boss',
      group: kuroGroup, shadow: kuroShadow,
      waypoints: [[6.5, -2.5], [6.5, -7.5], [5.8, -0.5], [7.2, -1.8]],
      wpIdx: 0, waitTimer: 1.6, walkCycle: 2.1,
      avatar: portraits.kuro,
      greeting: "Pssst. Welcome to Yokocho Alley, snowy rookie. Collect all 5 Golden Taiyaki to become Midnight Mayor of the block.",
      choices: [
        { label: "Meow with authority ♪", reply: "Solid resonance! Watch out for the night taxi on the crosswalk—though it always brakes for us.", reaction: "👑" },
        { label: "Ask about the vending machine", reply: "Tap the blue vending machine behind me—it clunks out a glowing Ramune can you can bat down the street!", reaction: "🥤" }
      ]
    }
  ];
  aiCats.forEach((c) => addInteractProxy(c.group, 0, 0.5, 0, 0.55, 'cat', c));

  // ---------------------------------------------------------------------------
  // 7. INTERACTIVE COLLECTIBLES & PHYSICS TOYS
  // ---------------------------------------------------------------------------
  const treats = [];
  [[-6.0, -4.6], [-2.0, -7.6], [6.3, -4.6], [6.3, -7.4], [-6.2, 6.4]].forEach(([tx, tz], idx) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0.46, tz);
    tg.add(createSplatMesh(taiyakiGeo, { splatScale: 1.20, emissive: 0.30 }));
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softGlowTex, color: 0xffd166, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    gl.scale.set(1.05, 1.05, 1);
    gl.layers.set(1);
    tg.add(gl);
    world.add(tg);
    treats.push({ id: idx, group: tg, x: tx, z: tz, collected: false });
  });

  const catnips = [];
  [[6.0, -6.2], [-9.2, -7.5], [5.9, 0.6]].forEach(([nx, nz], idx) => {
    const ng = new THREE.Group();
    ng.position.set(nx, 0, nz);
    ng.add(createSplatMesh(catnipGeo, { splatScale: 1.20, swayAmp: 0.022, emissive: 0.24 }));
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softGlowTex, color: 0x4ef7b0, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    gl.position.y = 0.32;
    gl.scale.set(1.0, 1.0, 1);
    gl.layers.set(1);
    ng.add(gl);
    world.add(ng);
    const cn = { id: idx, group: ng, x: nx, z: nz, used: false };
    catnips.push(cn);
    addInteractProxy(world, nx, 0.35, nz, 0.45, 'catnip', cn);
  });

  const foodBowls = [];
  [[2.45, -2.0], [-6.9, -2.3], [5.8, -1.0]].forEach(([fx, fz], idx) => {
    const b = bowlGlb.clone();
    b.position.set(fx, 0, fz);
    world.add(b);
    const fb = { id: idx, group: b, x: fx, z: fz };
    foodBowls.push(fb);
    addInteractProxy(world, fx, 0.2, fz, 0.42, 'bowl', fb);
  });

  const balls = [];
  [[-4.1, 0.4, 0xff595e], [1.4, 0.5, 0x38bdf8], [-7.5, 0.4, 0xffca3a], [5.8, -3.4, 0xc77dff]].forEach(([bx, bz, col]) => {
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.18, 1),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 })
    );
    mesh.position.set(bx, 0.18, bz);
    mesh.castShadow = true;
    world.add(mesh);
    const sh = addShadow(world, bx, bz, 0.42, 0.42, 0.03);
    balls.push({ mesh, shadow: sh, vx: 0, vz: 0, r: 0.18 });
  });

  // ---------------------------------------------------------------------------
  // 8. CAT-SAFE FORMA KEI NIGHT TAXI ON THE CROSSWALK STREET
  // ---------------------------------------------------------------------------
  const carGroup = new THREE.Group();
  carGroup.add(keiCarGlb);
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 2.2),
    new THREE.MeshBasicMaterial({
      map: softGlowTex, color: 0xfff0c2, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false
    })
  );
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(3.2, 0.04, 0);
  beam.layers.set(1);
  carGroup.add(beam);
  carGroup.position.set(-15.0, 0, 3.55);
  world.add(carGroup);
  const cars = [{ group: carGroup, dir: 1, laneZ: 3.55, maxSpeed: 3.8, speed: 3.6, hornCd: 0 }];

  function collides(nx, nz, r = 0.38) {
    if (nx < -12.5 || nx > 12.2 || nz < -8.6 || nz > 7.4) return true;
    for (let i = 0; i < aabbColliders.length; i++) {
      const c = aabbColliders[i];
      if (nx + r > c.minX && nx - r < c.maxX && nz + r > c.minZ && nz - r < c.maxZ) return true;
    }
    for (let i = 0; i < circleColliders.length; i++) {
      const c = circleColliders[i];
      if (Math.hypot(nx - c.x, nz - c.z) < r + c.r) return true;
    }
    return false;
  }

  return {
    world,
    portraits,
    aqX,
    aqZ,
    player,
    humanNPCs,
    aiCats,
    treats,
    catnips,
    foodBowls,
    vendingSpot,
    balls,
    cars,
    aqFishes,
    fishBodyInst,
    fishTailInst,
    aqBubbles,
    bubbleInst,
    lanterns,
    steamPuffs,
    causticsUniforms,
    mapBuildings,
    occludables,
    walkPlane,
    walkMarker,
    interactProxies,
    collides,
    addShadow,
    softGlowTex
  };
}
