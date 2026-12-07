import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const studio = require('shapeshift-labs-ink-studio');
const { makeBuilder, makeSculpt, KIT: K } = studio.load();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/assets/splats');

function createSculptor(seed, palette, opts = {}) {
  const B = makeBuilder(seed, palette);
  const S = K.sculpt(makeSculpt(B));
  S.sun = opts.sun || [0.35, 0.85, 0.45];
  S.amb = opts.amb ?? 0.36;
  S.sky = opts.sky ?? 0.25;
  S.sunK = opts.sunK ?? 0.65;
  S.aoK = opts.aoK ?? 0.40;
  S.aoR = opts.aoR ?? 0.24;
  S.wob = opts.wob ?? 0.06;
  S.fat = opts.fat ?? 1.22;
  return { B, S };
}

// Deterministic seeded PRNG for reproducible botanical stem & leaf placement
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function packSplats(world, scaleMul = 1.0) {
  const src = world.data;
  const count = world.count;
  const out = new Float32Array(count * 12);
  let valid = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (let i = 0; i < count; i++) {
    const si = i * 16;
    const alpha = src[si + 3];
    if (alpha <= 0.01) continue;
    const x = src[si] * scaleMul;
    const y = src[si + 1] * scaleMul;
    const z = src[si + 2] * scaleMul;
    const s2 = scaleMul * scaleMul;

    const di = valid * 12;
    out[di] = x;
    out[di + 1] = y;
    out[di + 2] = z;
    out[di + 3] = Math.min(1.0, alpha);
    out[di + 4] = src[si + 4] * s2;
    out[di + 5] = src[si + 5] * s2;
    out[di + 6] = src[si + 6] * s2;
    out[di + 7] = src[si + 8] * s2;
    out[di + 8] = src[si + 9] * s2;
    out[di + 9] = src[si + 10] * s2;
    out[di + 10] = src[si + 7];
    out[di + 11] = src[si + 11];

    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    valid++;
  }

  return {
    buffer: out.subarray(0, valid * 12),
    count: valid,
    bounds: { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] }
  };
}

const SCULPTS = {
  // 1. Hero White Persian Cat — Plush, Softly Shaded Snowy Fur (no blotchy dark gray!)
  'cat-white-body': () => {
    const pal = [
      0x0b1524,
      0xaec2d4, 0xd4e2ed, 0xedf4fa, 0xffffff, // 1..4 snowy-cream fur ramp
      0x8c1d2c, 0xd63649, 0xff5e6c,           // 5..7 red collar
      0xb8860b, 0xffd166, 0xfff3b0            // 8..10 gold bell
    ];
    const { B, S } = createSculptor(101, pal, { amb: 0.56, aoK: 0.25, fat: 1.28 });
    const fur = { r: [1, 2, 3, 4] };
    S.ball([0, 0.34, 0.0], 0.24, fur, { res: 0.046, sc: [0.92, 0.84, 1.30] });
    S.ball([0, 0.41, 0.22], 0.19, fur, { res: 0.045, sc: [1.08, 0.86, 0.88] });
    S.ball([0, 0.31, -0.21], 0.20, fur, { res: 0.046, sc: [0.94, 0.85, 0.92] });
    S.torus([0, 0.44, 0.24], 0.145, 0.030, { r: [5, 6, 7] }, { res: 0.036 });
    S.ball([0, 0.38, 0.38], 0.042, { r: [8, 9, 10] }, { res: 0.030 });
    S.bake();
    return B.finish({ detail: 14 });
  },

  // Smooth, round, fluffy-cheeked head with pink-lined ears (NO muddy splat eyes!)
  'cat-white-head': () => {
    const pal = [
      0x0b1524,
      0xaec2d4, 0xd4e2ed, 0xedf4fa, 0xffffff, // 1..4 plush snowy fur
      0xd9849e, 0xf7afc4                      // 5..6 pink inner ear
    ];
    const { B, S } = createSculptor(102, pal, { amb: 0.60, aoK: 0.20, fat: 1.24 });
    const fur = { r: [1, 2, 3, 4] };
    // Plump rounded skull & cute chubby cheeks
    S.ball([0, 0, 0], 0.215, fur, { res: 0.038, sc: [1.12, 0.94, 0.95] });
    S.ball([-0.145, -0.055, 0.065], 0.105, fur, { res: 0.038 });
    S.ball([0.145, -0.055, 0.065], 0.105, fur, { res: 0.038 });
    // Soft muzzle puff
    S.ball([0, -0.055, 0.155], 0.082, { r: [3, 4] }, { res: 0.036, sc: [1.2, 0.85, 0.85] });
    // Pointed triangular ears
    S.tube([[-0.125, 0.14, -0.01], [-0.175, 0.31, -0.02]], 0.085, 0.020, fur, { res: 0.036 });
    S.tube([[0.125, 0.14, -0.01], [0.175, 0.31, -0.02]], 0.085, 0.020, fur, { res: 0.036 });
    // Soft pink inner ear shell
    S.ball([-0.135, 0.20, 0.035], 0.036, { r: [5, 6] }, { res: 0.032 });
    S.ball([0.135, 0.20, 0.035], 0.036, { r: [5, 6] }, { res: 0.032 });
    S.bake();
    return B.finish({ detail: 14 });
  },

  'cat-white-tail': () => {
    const pal = [0x0b1524, 0xaec2d4, 0xd4e2ed, 0xedf4fa, 0xffffff];
    const { B, S } = createSculptor(103, pal, { amb: 0.56, aoK: 0.22, fat: 1.28 });
    const fur = { r: [1, 2, 3, 4] };
    S.tube(
      [[0, 0, 0], [0, 0.14, -0.10], [0, 0.32, -0.16], [0, 0.48, -0.10], [0, 0.56, -0.02]],
      t => 0.062 + Math.sin(t * Math.PI) * 0.026,
      0,
      fur,
      { res: 0.040 }
    );
    S.bake();
    return B.finish({ detail: 14 });
  },

  'cat-white-paw': () => {
    const pal = [0x0b1524, 0xaec2d4, 0xd4e2ed, 0xedf4fa, 0xffffff];
    const { B, S } = createSculptor(104, pal, { amb: 0.56, aoK: 0.22, fat: 1.26 });
    const fur = { r: [1, 2, 3, 4] };
    S.tube([[0, 0, 0], [0, -0.16, 0.01]], 0.052, 0.046, fur, { res: 0.036 });
    S.ball([0, -0.18, 0.03], 0.054, fur, { res: 0.035, sc: [1.0, 0.65, 1.25] });
    S.bake();
    return B.finish({ detail: 14 });
  },

  // 2. Neighborhood AI Cat: Mikan (Warm Ginger-Cream Tabby, no splat eyes!)
  'cat-mikan': () => {
    const pal = [
      0x140d08,
      0xa6501c, 0xd97530, 0xf29c4b, 0xffcc8a, // 1..4 warm ginger tabby
      0xfff1dc,                               // 5 cream chest
      0xd9849e, 0xf7afc4                      // 6..7 pink inner ear
    ];
    const { B, S } = createSculptor(201, pal, { amb: 0.46, aoK: 0.28, fat: 1.28 });
    const fur = { r: [1, 2, 3, 4] };
    S.ball([0, 0.32, 0], 0.23, fur, { res: 0.060, sc: [0.9, 0.82, 1.28] });
    S.ball([0, 0.36, 0.22], 0.16, { r: [4, 5] }, { res: 0.060 });
    S.ball([0, 0.54, 0.30], 0.20, fur, { res: 0.056, sc: [1.08, 0.94, 0.94] });
    S.ball([-0.13, 0.49, 0.36], 0.09, fur, { res: 0.056 });
    S.ball([0.13, 0.49, 0.36], 0.09, fur, { res: 0.056 });
    S.tube([[-0.11, 0.68, 0.29], [-0.15, 0.84, 0.28]], 0.075, 0.02, fur, { res: 0.056 });
    S.tube([[0.11, 0.68, 0.29], [0.15, 0.84, 0.28]], 0.075, 0.02, fur, { res: 0.056 });
    S.ball([-0.12, 0.74, 0.33], 0.032, { r: [6, 7] }, { res: 0.048 });
    S.ball([0.12, 0.74, 0.33], 0.032, { r: [6, 7] }, { res: 0.048 });
    [[-0.12, 0.18], [0.12, 0.18], [-0.12, -0.18], [0.12, -0.18]].forEach(([px, pz]) => {
      S.tube([[px, 0.20, pz], [px, 0.04, pz]], 0.05, 0.045, { r: [3, 4, 5] }, { res: 0.058 });
    });
    S.tube([[0, 0.34, -0.28], [0, 0.54, -0.40], [0.06, 0.72, -0.32]], 0.062, 0.045, fur, { res: 0.060 });
    S.bake();
    return B.finish({ detail: 14 });
  },

  // 3. Neighborhood AI Cat: Kuro (Sleek Charcoal-Indigo Tuxedo, no splat eyes!)
  'cat-kuro': () => {
    const pal = [
      0x06090f,
      0x18202e, 0x263245, 0x3b4a61, // 1..3 charcoal-indigo fur
      0xdde6f0, 0xffffff            // 4..5 crisp white bib & paws
    ];
    const { B, S } = createSculptor(202, pal, { amb: 0.48, aoK: 0.25, fat: 1.28 });
    const fur = { r: [1, 2, 3] };
    S.ball([0, 0.32, 0], 0.23, fur, { res: 0.060, sc: [0.88, 0.82, 1.28] });
    S.ball([0, 0.35, 0.22], 0.14, { r: [4, 5] }, { res: 0.058 });
    S.ball([0, 0.54, 0.30], 0.195, fur, { res: 0.056, sc: [1.06, 0.94, 0.94] });
    S.tube([[-0.11, 0.68, 0.29], [-0.15, 0.85, 0.28]], 0.072, 0.02, fur, { res: 0.056 });
    S.tube([[0.11, 0.68, 0.29], [0.15, 0.85, 0.28]], 0.072, 0.02, fur, { res: 0.056 });
    [[-0.12, 0.18], [0.12, 0.18], [-0.12, -0.18], [0.12, -0.18]].forEach(([px, pz]) => {
      S.tube([[px, 0.20, pz], [px, 0.05, pz]], 0.048, 0.044, fur, { res: 0.058 });
      S.ball([px, 0.04, pz + 0.02], 0.048, { r: [4, 5] }, { res: 0.054 });
    });
    S.tube([[0, 0.35, -0.28], [-0.04, 0.58, -0.38], [0.02, 0.78, -0.30]], 0.055, 0.038, fur, { res: 0.060 });
    S.bake();
    return B.finish({ detail: 14 });
  },

  // 4. Kenji (Seated Aquarium Watcher — reference silhouette!)
  'npc-kenji': () => {
    const pal = [
      0x060a10,
      0x101318, 0x1e222b,                     // 1..2 tousled black hair
      0x9e755c, 0xc99c80, 0xebbfa4,           // 3..5 skin
      0x7d95a6, 0xb2c8d6, 0xdcebf2,           // 6..8 crisp light grey-white short-sleeve shirt
      0x122236, 0x1e3857, 0x2f527a,           // 9..11 dark slim denim jeans
      0xd8e0e6, 0xffffff                      // 12..13 white sneakers
    ];
    const { B, S } = createSculptor(301, pal, { sun: [0.0, 0.5, 0.85], amb: 0.42, aoK: 0.30, fat: 1.26 });
    // Seated torso leaning slightly forward toward tank (+Z)
    S.tube([[0, 0.60, -0.04], [0, 1.15, 0.08]], 0.185, 0.215, { r: [6, 7, 8] }, { res: 0.062 });
    S.ball([-0.22, 1.08, 0.07], 0.098, { r: [6, 7, 8] }, { res: 0.062 });
    S.ball([0.22, 1.08, 0.07], 0.098, { r: [6, 7, 8] }, { res: 0.062 });
    // Arms resting near knees
    S.tube([[-0.23, 1.03, 0.09], [-0.20, 0.78, 0.24], [-0.12, 0.64, 0.34]], 0.062, 0.045, { r: [3, 4, 5] }, { res: 0.060 });
    S.tube([[0.23, 1.03, 0.09], [0.20, 0.78, 0.24], [0.12, 0.64, 0.34]], 0.062, 0.045, { r: [3, 4, 5] }, { res: 0.060 });
    // Slim dark denim thighs + lower legs + white sneakers
    S.tube([[-0.11, 0.56, -0.02], [-0.15, 0.55, 0.33], [-0.15, 0.11, 0.29]], 0.095, 0.065, { r: [9, 10, 11] }, { res: 0.062 });
    S.tube([[0.11, 0.56, -0.02], [0.15, 0.55, 0.33], [0.15, 0.11, 0.29]], 0.095, 0.065, { r: [9, 10, 11] }, { res: 0.062 });
    S.ball([-0.15, 0.065, 0.35], 0.075, { r: [12, 13] }, { res: 0.058, sc: [0.85, 0.68, 1.35] });
    S.ball([0.15, 0.065, 0.35], 0.075, { r: [12, 13] }, { res: 0.058, sc: [0.85, 0.68, 1.35] });
    // Head + tousled dark hair
    S.ball([0, 1.35, 0.12], 0.155, { r: [3, 4, 5] }, { res: 0.058 });
    S.ball([0, 1.41, 0.09], 0.17, { r: [1, 2] }, { res: 0.058, sc: [1.05, 0.96, 1.08] });
    S.ball([-0.08, 1.45, 0.03], 0.095, { r: [1, 2] }, { res: 0.058 });
    S.ball([0.08, 1.44, 0.04], 0.095, { r: [1, 2] }, { res: 0.058 });
    S.bake();
    return B.finish({ detail: 14 });
  },

  // 5. Chef Taro (Standing Night Kitchen Master)
  'npc-taro': () => {
    const pal = [
      0x0d0a08,
      0x18171a, 0x2a292e,                     // 1..2 hair & pants
      0xb08064, 0xdeae8c, 0xf2c9ab,           // 3..5 skin
      0x1b2e47, 0x29466e, 0x3b6394,           // 6..8 indigo happi jacket
      0xe8e2d5, 0xffffff                      // 9..10 white headband & apron
    ];
    const { B, S } = createSculptor(302, pal, { amb: 0.42, aoK: 0.28, fat: 1.26 });
    S.tube([[-0.11, 0.74, 0], [-0.11, 0.08, 0]], 0.085, 0.070, { r: [1, 2] }, { res: 0.068 });
    S.tube([[0.11, 0.74, 0], [0.11, 0.08, 0]], 0.085, 0.070, { r: [1, 2] }, { res: 0.068 });
    S.tube([[0, 0.74, 0], [0, 1.34, 0]], 0.22, 0.20, { r: [6, 7, 8] }, { res: 0.068 });
    S.box([0, 0.88, 0.17], [0.16, 0.23, 0.04], { r: [9, 10] }, { res: 0.066 });
    S.tube([[-0.25, 1.28, 0], [-0.27, 0.90, 0.06]], 0.068, 0.055, { r: [6, 7, 8] }, { res: 0.066 });
    S.tube([[0.25, 1.28, 0], [0.27, 0.90, 0.06]], 0.068, 0.055, { r: [6, 7, 8] }, { res: 0.066 });
    S.ball([0, 1.54, 0.02], 0.165, { r: [3, 4, 5] }, { res: 0.064 });
    S.ball([0, 1.60, 0.0], 0.17, { r: [1, 2] }, { res: 0.064 });
    S.torus([0, 1.61, 0.02], 0.168, 0.030, { r: [9, 10] }, { res: 0.058 });
    S.bake();
    return B.finish({ detail: 14 });
  },

  // 6. HIGH-DETAIL BOTANICAL PLANTED AQUASCAPE (26 emerald stems + gnarled driftwood + 14 coral-orange Rotala stems!)
  'aquascape': () => {
    const pal = [
      0x062126,
      0x2b1e14, 0x4a3423, 0x6e4f37, 0x8a694c,             // 1..4 gnarled dark-brown driftwood
      0x0d3b26, 0x1a5c36, 0x2d8746, 0x52b558, 0x87d669, 0xb7e882, // 5..10 6-step emerald & lime green stem ramp
      0x7a301e, 0xb54d2b, 0xde7742, 0xf5a462,             // 11..14 warm coral-orange / terracotta Rotala
      0x144f38, 0x2b7d4e,                                 // 15..16 dark foreground moss
      0x526158, 0x76877c                                  // 17..18 mossy dark rocks
    ];
    const { B, S } = createSculptor(401, pal, { sun: [0.1, 1.0, 0.3], amb: 0.44, aoK: 0.38, fat: 1.25 });
    const rand = makeRng(4242);

    // Gnarled multi-branch dark brown driftwood arching diagonally from lower-left-center toward upper-right-center
    S.tube(
      [[-1.25, 0.08, -0.18], [-0.62, 0.38, -0.05], [-0.02, 0.78, -0.15], [0.65, 1.15, -0.10]],
      0.16, 0.045, { r: [1, 2, 3, 4] }, { res: 0.088 }
    );
    S.tube(
      [[-0.38, 0.52, -0.08], [0.08, 0.40, 0.25], [0.46, 0.14, 0.36]],
      0.09, 0.035, { r: [1, 2, 3] }, { res: 0.088 }
    );
    S.tube(
      [[-0.78, 0.28, -0.08], [-1.08, 0.62, 0.05], [-1.25, 0.88, -0.05]],
      0.08, 0.03, { r: [1, 2, 3] }, { res: 0.088 }
    );
    S.tube(
      [[0.12, 0.85, -0.14], [0.22, 1.28, -0.22], [0.35, 1.52, -0.18]],
      0.06, 0.022, { r: [2, 3, 4] }, { res: 0.086 }
    );

    // 22 Fine Vertical/Arching Emerald & Lime-Green Aquatic Stem Stalks + Small Crisp Leaf Clusters
    const greenRamp = { r: [5, 6, 7, 8, 9, 10] };
    for (let i = 0; i < 22; i++) {
      const bx = -1.98 + (i / 21) * 2.15 + (rand() - 0.5) * 0.12;
      const bz = -0.68 + rand() * 0.65;
      const h = 0.85 + rand() * 0.98;
      const leanX = (rand() - 0.45) * 0.24;
      const leanZ = (rand() - 0.5) * 0.16;
      const p0 = [bx, 0.06, bz];
      const p1 = [bx + leanX * 0.45, 0.06 + h * 0.5, bz + leanZ * 0.5];
      const p2 = [bx + leanX, 0.06 + h, bz + leanZ];
      S.tube([p0, p1, p2], 0.036, 0.022, { r: [5, 6, 7] }, { res: 0.088 });

      const tufts = 2 + (i % 2);
      for (let t = 0; t < tufts; t++) {
        const f = 0.38 + (t / tufts) * 0.58;
        const lx = bx + leanX * f + (rand() - 0.5) * 0.08;
        const ly = 0.06 + h * f;
        const lz = bz + leanZ * f + (rand() - 0.5) * 0.08;
        const lr = 0.08 + rand() * 0.055;
        S.ball([lx, ly, lz], lr, greenRamp, { res: 0.095, sc: [0.95, 1.25, 0.95] });
      }
    }

    // 12 Delicate Warm Coral-Orange / Terracotta Rotala Stems on the Right Side
    const redRamp = { r: [11, 12, 13, 14] };
    for (let i = 0; i < 12; i++) {
      const bx = 0.42 + (i / 11) * 1.48 + (rand() - 0.5) * 0.10;
      const bz = -0.64 + rand() * 0.54;
      const h = 0.72 + rand() * 0.95;
      const leanX = (rand() - 0.4) * 0.22;
      const p0 = [bx, 0.06, bz];
      const p1 = [bx + leanX * 0.5, 0.06 + h * 0.5, bz];
      const p2 = [bx + leanX, 0.06 + h, bz + (rand() - 0.5) * 0.12];
      S.tube([p0, p1, p2], 0.032, 0.020, { r: [11, 12] }, { res: 0.088 });

      const tufts = 2 + (i % 2);
      for (let t = 0; t < tufts; t++) {
        const f = 0.36 + (t / tufts) * 0.60;
        const lx = bx + leanX * f + (rand() - 0.5) * 0.07;
        const ly = 0.06 + h * f;
        const lz = bz + (rand() - 0.5) * 0.07;
        const lr = 0.075 + rand() * 0.05;
        S.ball([lx, ly, lz], lr, redRamp, { res: 0.095, sc: [0.9, 1.28, 0.9] });
      }
    }

    // Low mossy foreground rocks & dwarf tufts framing an open front-center & front-right sand beach!
    [[-1.65, 0.14, 0.28, 0.18], [-1.15, 0.12, 0.34, 0.16], [-0.62, 0.11, 0.24, 0.15], [1.55, 0.13, 0.22, 0.16]].forEach(([x, y, z, r]) => {
      S.ball([x, y, z], r, { r: [15, 16] }, { res: 0.090, sc: [1.3, 0.55, 1.0] });
    });
    [[-0.85, 0.10, 0.14, 0.14], [0.15, 0.09, -0.05, 0.13], [1.18, 0.10, 0.05, 0.14]].forEach(([x, y, z, r]) => {
      S.ball([x, y, z], r, { r: [17, 18] }, { res: 0.090, sc: [1.25, 0.65, 0.95] });
    });

    S.bake();
    return B.finish({ detail: 14 });
  },

  // 7. Leafy Street Potted Plant (branching woody stems + 16 small organic leaf clusters!)
  'potted-plant': () => {
    const pal = [
      0x060f14,
      0x4f3021, 0x734630, 0x965e42,           // 1..3 terracotta pot & stems
      0x13422b, 0x246b42, 0x439c58, 0x76c978  // 4..7 nocturnal emerald/sage leaves
    ];
    const { B, S } = createSculptor(501, pal, { amb: 0.38, aoK: 0.34, fat: 1.26 });
    const rand = makeRng(501);
    S.tube([[0, 0.02, 0], [0, 0.40, 0]], 0.17, 0.22, { r: [1, 2, 3] }, { res: 0.078 });
    // Woody branching stems
    S.tube([[0, 0.38, 0], [-0.14, 0.78, 0.08], [-0.22, 1.04, 0.10]], 0.04, 0.018, { r: [1, 2] }, { res: 0.076 });
    S.tube([[0, 0.38, 0], [0.14, 0.74, -0.06], [0.20, 0.98, -0.10]], 0.04, 0.018, { r: [1, 2] }, { res: 0.076 });
    S.tube([[0, 0.38, 0], [0.02, 0.85, 0.02], [0.04, 1.15, 0.0]], 0.042, 0.018, { r: [1, 2] }, { res: 0.076 });
    // 15 organic leafy clusters
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2 + rand() * 0.4;
      const rad = 0.06 + rand() * 0.24;
      const y = 0.56 + rand() * 0.62;
      const lr = 0.08 + rand() * 0.045;
      S.ball([Math.cos(a) * rad, y, Math.sin(a) * rad], lr, { r: [4, 5, 6, 7] }, { res: 0.078, sc: [1.1, 0.85, 1.1] });
    }
    S.bake();
    return B.finish({ detail: 14 });
  },

  // 8. Smaller Leafy Herb Pot (in front of kitchen & beside big left plant — reference detail!)
  'small-bush': () => {
    const pal = [
      0x060f14,
      0x202c28, 0x34473f,                     // 1..2 dark planter pot
      0x14452e, 0x267346, 0x4aa35c, 0x7fd17d  // 3..6 crisp herb foliage
    ];
    const { B, S } = createSculptor(505, pal, { amb: 0.40, aoK: 0.32, fat: 1.24 });
    const rand = makeRng(505);
    S.tube([[0, 0.02, 0], [0, 0.24, 0]], 0.13, 0.16, { r: [1, 2] }, { res: 0.062 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rand() * 0.4;
      const rad = 0.04 + rand() * 0.16;
      const y = 0.28 + rand() * 0.24;
      const lr = 0.06 + rand() * 0.035;
      S.ball([Math.cos(a) * rad, y, Math.sin(a) * rad], lr, { r: [3, 4, 5, 6] }, { res: 0.062 });
    }
    S.bake();
    return B.finish({ detail: 14 });
  },

  // 9. Glowing Yokocho Paper Lantern (Chochin)
  'lantern-red': () => {
    const pal = [
      0x140a0a,
      0x1c1e24, 0x303540,
      0xc93828, 0xf25c3b, 0xff9457, 0xffd799
    ];
    const { B, S } = createSculptor(502, pal, { amb: 0.65, fat: 1.28 });
    S.ball([0, 0, 0], 0.22, { r: [3, 4, 5, 6] }, { res: 0.052, sc: [0.85, 1.38, 0.85] });
    S.ball([0, 0.30, 0], 0.11, { r: [1, 2] }, { res: 0.048, sc: [1.0, 0.45, 1.0] });
    S.ball([0, -0.30, 0], 0.11, { r: [1, 2] }, { res: 0.048, sc: [1.0, 0.45, 1.0] });
    S.bake();
    return B.finish({ detail: 14 });
  },

  // 10. Glowing Catnip Tuft
  'catnip': () => {
    const pal = [
      0x081a14,
      0x1f8a65, 0x3ee09c, 0x99ffd6,
      0x8b46cc, 0xc77dff, 0xf0c2ff
    ];
    const { B, S } = createSculptor(503, pal, { amb: 0.60, fat: 1.32 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const dx = Math.cos(a) * 0.18, dz = Math.sin(a) * 0.18;
      S.tube([[0, 0.02, 0], [dx, 0.24, dz], [dx * 1.35, 0.44, dz * 1.35]], 0.058, 0.024, { r: [1, 2, 3] }, { res: 0.048 });
      S.ball([dx * 1.35, 0.46, dz * 1.35], 0.062, { r: [4, 5, 6] }, { res: 0.045 });
    }
    S.bake();
    return B.finish({ detail: 14 });
  },

  // 11. Collectible Golden Taiyaki Fish Treat
  'taiyaki': () => {
    const pal = [
      0x241606,
      0xc98218, 0xf2b029, 0xffd75e, 0xfff3b0
    ];
    const { B, S } = createSculptor(504, pal, { amb: 0.64, fat: 1.28 });
    const gold = { r: [1, 2, 3, 4] };
    S.ball([0.04, 0, 0], 0.20, gold, { res: 0.048, sc: [1.35, 0.85, 0.55] });
    S.tube([[-0.18, 0, 0], [-0.36, 0.11, 0]], 0.075, 0.03, gold, { res: 0.045 });
    S.tube([[-0.18, 0, 0], [-0.36, -0.11, 0]], 0.075, 0.03, gold, { res: 0.045 });
    S.bake();
    return B.finish({ detail: 14 });
  }
};

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const manifest = {};
  let totalSplats = 0;
  let totalBytes = 0;

  console.log('[Ink Studio] Sculpting & baking high-detail pixelcore Gaussian splats...');
  for (const [name, fn] of Object.entries(SCULPTS)) {
    const t0 = performance.now();
    const world = fn();
    const packed = packSplats(world, 1.0);
    const outPath = path.join(OUT_DIR, `${name}.splat`);
    const bytes = new Uint8Array(packed.buffer.buffer, packed.buffer.byteOffset, packed.buffer.byteLength);
    await fs.writeFile(outPath, bytes);

    manifest[name] = {
      file: `assets/splats/${name}.splat`,
      count: packed.count,
      bounds: packed.bounds
    };
    totalSplats += packed.count;
    totalBytes += bytes.byteLength;
    const ms = (performance.now() - t0).toFixed(0);
    console.log(`  ✓ ${name}.splat (${packed.count} splats, ${(bytes.byteLength / 1024).toFixed(1)} KB, ${ms} ms)`);
  }

  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`[Ink Studio] Done! ${Object.keys(SCULPTS).length} splat assets, ${totalSplats} total splats (${(totalBytes / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error('[Ink Studio] Build failed:', err);
  process.exit(1);
});
