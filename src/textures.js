import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function toTex(canvas, { crisp = true, srgb = true, repeat = null } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (crisp) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestMipmapLinearFilter;
  } else {
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Wet blue-slate Japanese sidewalk PBR maps (continuous puddle fields, no checkerboard artifact).
 */
export function createSidewalkPBR(repeatX = 12, repeatY = 2.6) {
  const size = 256;
  const { c: cMap, ctx: mCtx } = makeCanvas(size, size);
  const { c: cRough, ctx: rCtx } = makeCanvas(size, size);
  const { c: cBump, ctx: bCtx } = makeCanvas(size, size);
  const rand = mulberry32(4109);

  // Base slate stone
  mCtx.fillStyle = '#203344';
  mCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070'; // baseline semi-damp stone roughness (~0.44)
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#b4b4b4';
  bCtx.fillRect(0, 0, size, size);

  const tiles = 4;
  const tilePx = size / tiles;

  // Tile variation (subtle organic stone variation, never stark high-contrast checkerboard)
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x0 = tx * tilePx;
      const y0 = ty * tilePx;
      const shade = Math.floor((rand() - 0.5) * 10);
      const r = 30 + shade;
      const g = 50 + shade;
      const b = 68 + shade;
      mCtx.fillStyle = `rgb(${r},${g},${b})`;
      mCtx.fillRect(x0 + 2, y0 + 2, tilePx - 3, tilePx - 3);

      // Subtle mineral speckles
      for (let s = 0; s < 32; s++) {
        const sx = x0 + 3 + Math.floor(rand() * (tilePx - 6));
        const sy = y0 + 3 + Math.floor(rand() * (tilePx - 6));
        const sp = rand() > 0.5 ? 6 : -5;
        mCtx.fillStyle = `rgb(${r + sp},${g + sp},${b + sp})`;
        mCtx.fillRect(sx, sy, 2, 2);
      }

      // Continuous stone roughness per tile (mild variation only)
      const rv = 104 + Math.floor(rand() * 24);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x0 + 2, y0 + 2, tilePx - 3, tilePx - 3);

      // Bevelled tile top face in bump
      const bv = 178 + Math.floor(rand() * 14);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x0 + 2, y0 + 2, tilePx - 4, tilePx - 4);
    }
  }

  // Organic damp water puddles sweeping across tile seams
  for (let p = 0; p < 5; p++) {
    const px = rand() * size;
    const py = rand() * size;
    const rx = 28 + rand() * 34;
    const ry = 16 + rand() * 22;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const g = rCtx.createRadialGradient(px + ox, py + oy, 4, px + ox, py + oy, Math.max(rx, ry));
        g.addColorStop(0, 'rgba(18,18,18,0.88)');
        g.addColorStop(0.65, 'rgba(34,34,34,0.55)');
        g.addColorStop(1, 'rgba(110,110,110,0)');
        rCtx.fillStyle = g;
        rCtx.beginPath();
        rCtx.ellipse(px + ox, py + oy, rx, ry, 0.25, 0, Math.PI * 2);
        rCtx.fill();

        const mg = mCtx.createRadialGradient(px + ox, py + oy, 4, px + ox, py + oy, Math.max(rx, ry));
        mg.addColorStop(0, 'rgba(14,28,40,0.42)');
        mg.addColorStop(1, 'rgba(14,28,40,0)');
        mCtx.fillStyle = mg;
        mCtx.beginPath();
        mCtx.ellipse(px + ox, py + oy, rx, ry, 0.25, 0, Math.PI * 2);
        mCtx.fill();
      }
    }
  }

  // Grout lines across tiles
  mCtx.fillStyle = '#111c26';
  rCtx.fillStyle = '#d4d4d4';
  bCtx.fillStyle = '#484848';
  for (let i = 0; i < tiles; i++) {
    const p = i * tilePx;
    mCtx.fillRect(p, 0, 2, size);
    mCtx.fillRect(0, p, size, 2);
    rCtx.fillRect(p, 0, 2, size);
    rCtx.fillRect(0, p, size, 2);
    bCtx.fillRect(p, 0, 2, size);
    bCtx.fillRect(0, p, size, 2);
  }

  return {
    map: toTex(cMap, { crisp: true, srgb: true, repeat: [repeatX, repeatY] }),
    roughnessMap: toTex(cRough, { crisp: false, srgb: false, repeat: [repeatX, repeatY] }),
    bumpMap: toTex(cBump, { crisp: false, srgb: false, repeat: [repeatX, repeatY] }),
  };
}

/**
 * Weathered cyan-blue aquarium cabinet doors with taped paper notice & recessed panels.
 */
export function createCabinetFrontTex() {
  const { c, ctx } = makeCanvas(256, 64);
  const rand = mulberry32(101);

  // Weathered bright-cyan/teal enamel base matching reference
  ctx.fillStyle = '#25607d';
  ctx.fillRect(0, 0, 256, 64);

  // Subtle grime gradient bottom-up
  const grd = ctx.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, 'rgba(115,240,255,0.20)');
  grd.addColorStop(0.75, 'rgba(18,52,70,0.08)');
  grd.addColorStop(1, 'rgba(6,18,26,0.58)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 256, 64);

  // Top under-tank shadow rim & bottom dark plinth
  ctx.fillStyle = '#113445';
  ctx.fillRect(0, 0, 256, 4);
  ctx.fillStyle = '#091822';
  ctx.fillRect(0, 56, 256, 8);

  // 4 cabinet doors with recessed grooves & vertical handles
  const doors = [4, 66, 130, 192];
  for (let i = 0; i < doors.length; i++) {
    const x = doors[i];
    const w = 58;
    ctx.fillStyle = '#2e7596';
    ctx.fillRect(x, 7, w, 46);
    ctx.strokeStyle = '#133a4d';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 7, w, 46);
    // Inner bevel highlight
    ctx.fillStyle = '#479ac0';
    ctx.fillRect(x + 2, 9, w - 4, 2);

    // Chrome/dark handle bar near inner pair seams
    const hx = i % 2 === 0 ? x + w - 8 : x + 5;
    ctx.fillStyle = '#0f2836';
    ctx.fillRect(hx, 22, 3, 12);
    ctx.fillStyle = '#97c9de';
    ctx.fillRect(hx, 23, 2, 10);
  }

  // Taped faded paper maintenance notices on left door (iconic reference detail)
  ctx.fillStyle = '#e5ddc7';
  ctx.fillRect(14, 15, 24, 26);
  ctx.fillStyle = '#9e957d';
  ctx.fillRect(17, 20, 16, 2);
  ctx.fillRect(17, 25, 14, 2);
  ctx.fillRect(17, 30, 11, 2);
  ctx.fillStyle = '#cfc5ab';
  ctx.fillRect(42, 22, 14, 17);
  // Masking tape top
  ctx.fillStyle = '#f0e8d2';
  ctx.fillRect(21, 13, 10, 3);

  // Paint chips & scuffs
  for (let i = 0; i < 45; i++) {
    const px = Math.floor(rand() * 252);
    const py = 46 + Math.floor(rand() * 14);
    ctx.fillStyle = rand() > 0.5 ? '#163b4d' : '#4a98bc';
    ctx.fillRect(px, py, 2, 2);
  }

  return toTex(c, { crisp: true, srgb: true });
}

/**
 * Corrugated rolled shop steel shutter slats.
 */
export function createShutterTex() {
  const { c, ctx } = makeCanvas(256, 64);
  const rand = mulberry32(204);
  ctx.fillStyle = '#1a2d3a';
  ctx.fillRect(0, 0, 256, 64);

  const slatH = 8;
  for (let y = 0; y < 64; y += slatH) {
    ctx.fillStyle = '#2b475a';
    ctx.fillRect(0, y, 256, 2);
    ctx.fillStyle = '#1f3747';
    ctx.fillRect(0, y + 2, 256, 4);
    ctx.fillStyle = '#0d1a24';
    ctx.fillRect(0, y + 6, 256, 2);
  }

  // Vertical guide rails & bottom lock bar
  ctx.fillStyle = '#11222e';
  ctx.fillRect(0, 0, 6, 64);
  ctx.fillRect(250, 0, 6, 64);
  ctx.fillStyle = '#335368';
  ctx.fillRect(0, 58, 256, 6);

  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = 'rgba(8, 16, 24, 0.35)';
    ctx.fillRect(Math.floor(rand() * 252), Math.floor(rand() * 62), 3, 2);
  }

  return toTex(c, { crisp: true, srgb: true });
}

/**
 * Glowing pixelcore "水族" plaque signboard (albedo + emissive).
 */
export function createAquariumSignTex() {
  const { c: cMap, ctx: mCtx } = makeCanvas(256, 96);
  const { c: cEm, ctx: eCtx } = makeCanvas(256, 96);

  // Dark weathered charcoal-slate backing with metal bezel
  mCtx.fillStyle = '#1c252c';
  mCtx.fillRect(0, 0, 256, 96);
  mCtx.strokeStyle = '#4c606e';
  mCtx.lineWidth = 6;
  mCtx.strokeRect(3, 3, 250, 90);
  mCtx.strokeStyle = '#0f161b';
  mCtx.lineWidth = 2;
  mCtx.strokeRect(8, 8, 240, 80);

  // Corner mounting rivets
  const rivets = [[14, 14], [242, 14], [14, 82], [242, 82]];
  for (const [rx, ry] of rivets) {
    mCtx.fillStyle = '#738b9c';
    mCtx.fillRect(rx - 2, ry - 2, 5, 5);
    mCtx.fillStyle = '#141c21';
    mCtx.fillRect(rx, ry, 2, 2);
  }

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 256, 96);

  // Crisp glowing kanji "水族"
  for (const [ctx, color, shadow] of [
    [mCtx, '#c6fafd', null],
    [eCtx, '#84f5fa', '#2ae0ea'],
  ]) {
    ctx.save();
    ctx.font = 'bold 54px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (shadow) {
      ctx.shadowColor = shadow;
      ctx.shadowBlur = 10;
    }
    ctx.fillStyle = color;
    ctx.fillText('水 族', 128, 50);
    ctx.restore();
  }

  return {
    map: toTex(cMap, { crisp: true, srgb: true }),
    emissiveMap: toTex(cEm, { crisp: true, srgb: true }),
  };
}

/**
 * 2nd-floor dark Japanese apartment facade with vertical siding, window frames, blinds & rain streaks.
 */
export function createUpperFacadeTex() {
  const { c, ctx } = makeCanvas(256, 128);
  const rand = mulberry32(309);

  ctx.fillStyle = '#111920';
  ctx.fillRect(0, 0, 256, 128);

  // Subtle vertical metal/wood cladding ribs
  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? '#16202a' : '#0f171e';
    ctx.fillRect(x, 0, 6, 128);
  }

  // Three dark second-floor apartment windows
  const wins = [26, 102, 178];
  for (let i = 0; i < wins.length; i++) {
    const wx = wins[i];
    const wy = 24;
    const ww = 52;
    const wh = 68;

    // Outer sill & shadow frame
    ctx.fillStyle = '#090e13';
    ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
    ctx.fillStyle = '#1e2c38';
    ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

    // Glass interior: faintly cool night reflection, center window slightly warmer
    ctx.fillStyle = i === 1 ? '#1e2a30' : '#142029';
    ctx.fillRect(wx, wy, ww, wh);

    // Venetian blind slats inside
    ctx.fillStyle = i === 1 ? 'rgba(255,210,150,0.08)' : 'rgba(130,190,210,0.07)';
    for (let sy = wy + 6; sy < wy + wh - 12; sy += 6) {
      ctx.fillRect(wx + 3, sy, ww - 6, 3);
    }

    // Center aluminum mullion bar
    ctx.fillStyle = '#0b1117';
    ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
    ctx.fillRect(wx, wy + wh / 2 - 1, ww, 3);

    // Lower sill highlight
    ctx.fillStyle = '#2d404f';
    ctx.fillRect(wx - 4, wy + wh + 2, ww + 8, 3);
  }

  // Rain streaks down plaster
  for (let s = 0; s < 35; s++) {
    const sx = Math.floor(rand() * 252);
    const sy = Math.floor(rand() * 90);
    ctx.fillStyle = 'rgba(6, 10, 14, 0.45)';
    ctx.fillRect(sx, sy, 2, 16 + Math.floor(rand() * 24));
  }

  return toTex(c, { crisp: true, srgb: true });
}

/**
 * Olive-sage kitchen interior tile & backsplash texture.
 */
export function createKitchenWallTex() {
  const { c, ctx } = makeCanvas(128, 128);
  const rand = mulberry32(415);

  ctx.fillStyle = '#474f3b';
  ctx.fillRect(0, 0, 128, 128);

  // Ceramic tile grid
  const t = 16;
  for (let y = 0; y < 128; y += t) {
    for (let x = 0; x < 128; x += t) {
      const jitter = Math.floor((rand() - 0.5) * 12);
      ctx.fillStyle = `rgb(${74 + jitter}, ${82 + jitter}, ${60 + jitter})`;
      ctx.fillRect(x + 1, y + 1, t - 2, t - 2);
      ctx.fillStyle = 'rgba(255, 225, 165, 0.08)';
      ctx.fillRect(x + 2, y + 2, t - 4, 2);
    }
  }

  // Stainless steel lower splash zone
  ctx.fillStyle = '#535c50';
  ctx.fillRect(0, 76, 128, 52);
  ctx.fillStyle = '#687364';
  ctx.fillRect(0, 76, 128, 2);

  return toTex(c, { crisp: true, srgb: true });
}

/**
 * Fine ivory quartz aquarium sand with mossy corners.
 */
export function createAquariumSandTex() {
  const { c, ctx } = makeCanvas(128, 64);
  const rand = mulberry32(512);

  ctx.fillStyle = '#c8c3af';
  ctx.fillRect(0, 0, 128, 64);

  for (let i = 0; i < 650; i++) {
    const x = Math.floor(rand() * 128);
    const y = Math.floor(rand() * 64);
    const d = Math.floor((rand() - 0.5) * 26);
    ctx.fillStyle = `rgb(${198 + d},${192 + d},${172 + d})`;
    ctx.fillRect(x, y, 2, 1);
  }

  // Subtle green-teal algae/plant shadow at back & edges
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(34, 86, 62, 0.55)');
  grad.addColorStop(0.55, 'rgba(54, 100, 72, 0.15)');
  grad.addColorStop(1, 'rgba(20, 48, 36, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);

  return toTex(c, { crisp: true, srgb: true });
}

/**
 * Alpha-cutout underwater botanical foliage cluster card ('emerald' | 'lime' | 'rotala').
 */
export function createBotanicalCardTex(variant = 'emerald') {
  const { c, ctx } = makeCanvas(96, 96);
  const rand = mulberry32(
    variant === 'lime' ? 771 : variant === 'rotala' ? 883 : 661
  );

  ctx.clearRect(0, 0, 96, 96);

  const palettes = {
    emerald: {
      stem: '#1e5b3a',
      dark: '#194d32',
      mid: '#2d9352',
      tip: '#69d477',
    },
    lime: {
      stem: '#3f7f34',
      dark: '#2f6a29',
      mid: '#67be47',
      tip: '#b0eb6b',
    },
    rotala: {
      stem: '#5c4632',
      dark: '#753f2e',
      mid: '#bd653c',
      tip: '#e89356',
    },
  };
  const pal = palettes[variant] || palettes.emerald;

  // Draw 8 delicate tall aquatic stems with crisp alternating pixel-art leaf fronds
  const stems = 8;
  for (let s = 0; s < stems; s++) {
    const baseX = 12 + (s / (stems - 1)) * 72 + (rand() - 0.5) * 6;
    const height = 62 + rand() * 28;
    const lean = (rand() - 0.5) * 18;

    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sx = Math.round(baseX + Math.sin(t * 2.4 + s * 1.1) * 4 + lean * t);
      const sy = Math.round(94 - t * height);
      ctx.fillStyle = pal.stem;
      ctx.fillRect(sx, sy, 2, 3);

      if (i > 2 && i % 2 === 0) {
        const leafLen = (variant === 'emerald' ? 9 : 7) * (1.05 - t * 0.42);
        const lColor = t > 0.72 ? pal.tip : t > 0.35 ? pal.mid : pal.dark;
        ctx.fillStyle = lColor;
        // Left & right staggered blades
        ctx.fillRect(Math.round(sx - leafLen), sy - 1, Math.max(2, Math.round(leafLen)), 3);
        ctx.fillRect(Math.round(sx - leafLen - 1), sy - 2, 2, 2);
        ctx.fillRect(sx + 1, sy - 2, Math.max(2, Math.round(leafLen)), 3);
        ctx.fillRect(Math.round(sx + leafLen), sy - 3, 2, 2);
      }
    }
  }

  return toTex(c, { crisp: true, srgb: true });
}

/**
 * Weathered terracotta & cream striped kitchen/stall awning.
 */
export function createAwningTex() {
  const { c, ctx } = makeCanvas(128, 64);
  const rand = mulberry32(905);

  const stripes = 8;
  const sw = 128 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#783424' : '#b79e82';
    ctx.fillRect(i * sw, 0, sw, 64);
  }

  // Soot & rain shading top-to-bottom + scalloped bottom edge
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(18, 12, 10, 0.55)');
  g.addColorStop(0.7, 'rgba(18, 12, 10, 0.08)');
  g.addColorStop(1, 'rgba(12, 8, 6, 0.52)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 64);

  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = 'rgba(20, 12, 10, 0.28)';
    ctx.fillRect(Math.floor(rand() * 124), Math.floor(rand() * 60), 3, 2);
  }

  return toTex(c, { crisp: true, srgb: true });
}

/**
 * Rice cooker front control bezel with glowing amber LED & LCD timer.
 */
export function createRiceCookerFaceTex() {
  const { c, ctx } = makeCanvas(64, 64);
  ctx.fillStyle = '#ddd7c5';
  ctx.fillRect(0, 0, 64, 64);

  // Dark gray control panel plate
  ctx.fillStyle = '#383d42';
  ctx.fillRect(10, 20, 44, 24);
  ctx.strokeStyle = '#6c7278';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 20, 44, 24);

  // Greenish LCD screen
  ctx.fillStyle = '#73856d';
  ctx.fillRect(18, 24, 22, 10);
  ctx.fillStyle = '#202b1e';
  ctx.fillRect(21, 27, 6, 4);
  ctx.fillRect(30, 27, 6, 4);

  // Red/amber keep-warm LED + tactile buttons
  ctx.fillStyle = '#ff6a33';
  ctx.fillRect(44, 26, 4, 4);
  ctx.fillStyle = '#b9bec2';
  ctx.fillRect(16, 37, 10, 4);
  ctx.fillRect(28, 37, 10, 4);
  ctx.fillRect(40, 37, 10, 4);

  return toTex(c, { crisp: true, srgb: true });
}

/**
 * Japanese beverage vending machine lit display face (albedo + emissive).
 */
export function createVendingFrontTex() {
  const { c: cMap, ctx: mCtx } = makeCanvas(128, 256);
  const { c: cEm, ctx: eCtx } = makeCanvas(128, 256);

  mCtx.fillStyle = '#d4d9de';
  mCtx.fillRect(0, 0, 128, 256);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 128, 256);

  // Lit drink showcase box
  for (const [ctx, bg] of [[mCtx, '#e8f5ff'], [eCtx, '#b5e3ff']]) {
    ctx.fillStyle = bg;
    ctx.fillRect(10, 14, 108, 124);
  }

  // 3 rows of miniature colorful drink cans & price strips
  const canColors = ['#e04538', '#3398dc', '#52b860', '#f0b637', '#b56ae0', '#38d3c9'];
  for (let row = 0; row < 3; row++) {
    const sy = 20 + row * 38;
    // Shelf divider
    mCtx.fillStyle = '#475563';
    mCtx.fillRect(12, sy + 26, 104, 4);
    eCtx.fillStyle = '#18242e';
    eCtx.fillRect(12, sy + 26, 104, 4);

    for (let col = 0; col < 6; col++) {
      const cx = 16 + col * 16;
      const colHex = canColors[(row * 6 + col) % canColors.length];
      mCtx.fillStyle = colHex;
      mCtx.fillRect(cx, sy + 4, 11, 20);
      mCtx.fillStyle = '#ffffff';
      mCtx.fillRect(cx + 2, sy + 8, 7, 3);
      eCtx.fillStyle = colHex;
      eCtx.fillRect(cx + 1, sy + 5, 9, 18);

      // Hot/Cold indicator bar
      const hot = row === 2 && col > 3;
      mCtx.fillStyle = hot ? '#e64d3b' : '#2ea6f5';
      mCtx.fillRect(cx, sy + 27, 11, 3);
      eCtx.fillStyle = hot ? '#ff5f4c' : '#40b8ff';
      eCtx.fillRect(cx, sy + 27, 11, 3);
    }
  }

  // Red brand band & coin bezel
  mCtx.fillStyle = '#c43b31';
  mCtx.fillRect(10, 146, 108, 26);
  mCtx.fillStyle = '#ffffff';
  mCtx.fillRect(20, 155, 42, 6);
  eCtx.fillStyle = '#ff6d5e';
  eCtx.fillRect(20, 155, 42, 6);

  // Coin slot + pickup chute
  mCtx.fillStyle = '#252d36';
  mCtx.fillRect(88, 150, 22, 18);
  mCtx.fillStyle = '#151b21';
  mCtx.fillRect(14, 196, 100, 34);
  mCtx.strokeStyle = '#63717d';
  mCtx.lineWidth = 3;
  mCtx.strokeRect(14, 196, 100, 34);

  return {
    map: toTex(cMap, { crisp: true, srgb: true }),
    emissiveMap: toTex(cEm, { crisp: true, srgb: true }),
  };
}

/**
 * Warm honey-lit frosted shoji & wooden lattice Cat Cafe window (albedo + emissive).
 */
export function createCafeWindowTex() {
  const { c: cMap, ctx: mCtx } = makeCanvas(128, 96);
  const { c: cEm, ctx: eCtx } = makeCanvas(128, 96);

  for (const [ctx, bg] of [[mCtx, '#e8a85c'], [eCtx, '#d68b3c']]) {
    const g = ctx.createLinearGradient(0, 0, 0, 96);
    g.addColorStop(0, '#ffcb7a');
    g.addColorStop(1, bg);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 96);
  }

  // Hanging warm bulb silhouette
  for (const ctx of [mCtx, eCtx]) {
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(61, 14, 6, 8);
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(63, 0, 2, 14);
  }

  // Lounging cat silhouette on sill!
  for (const ctx of [mCtx, eCtx]) {
    ctx.fillStyle = '#2e1d14';
    // Body + arched tail + pointed ears
    ctx.fillRect(30, 74, 24, 14);
    ctx.fillRect(26, 62, 12, 14);
    ctx.fillRect(26, 57, 4, 5);
    ctx.fillRect(34, 57, 4, 5);
    ctx.fillRect(54, 70, 5, 10);
  }

  // Wooden lattice shoji mullions
  for (const ctx of [mCtx, eCtx]) {
    ctx.fillStyle = '#2c1c12';
    ctx.fillRect(0, 0, 128, 6);
    ctx.fillRect(0, 90, 128, 6);
    ctx.fillRect(0, 0, 6, 96);
    ctx.fillRect(122, 0, 6, 96);
    ctx.fillRect(42, 0, 4, 96);
    ctx.fillRect(84, 0, 4, 96);
    ctx.fillRect(0, 46, 128, 4);
  }

  return {
    map: toTex(cMap, { crisp: true, srgb: true }),
    emissiveMap: toTex(cEm, { crisp: true, srgb: true }),
  };
}

/**
 * Dark damp Tokyo asphalt with subtle mineral speckle & oil sheen.
 */
export function createAsphaltTex(repeatX = 10, repeatY = 5) {
  const size = 256;
  const { c: cMap, ctx: mCtx } = makeCanvas(size, size);
  const { c: cRough, ctx: rCtx } = makeCanvas(size, size);
  const rand = mulberry32(991);

  mCtx.fillStyle = '#121820';
  mCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#7c7c7c';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const j = Math.floor((rand() - 0.5) * 14);
    mCtx.fillStyle = `rgb(${18 + j},${24 + j},${32 + j})`;
    mCtx.fillRect(x, y, 2, 2);
  }

  // Wet damp tire tracks / puddles
  for (let p = 0; p < 4; p++) {
    const px = rand() * size;
    const py = rand() * size;
    const g = rCtx.createRadialGradient(px, py, 6, px, py, 48);
    g.addColorStop(0, 'rgba(26,26,26,0.78)');
    g.addColorStop(1, 'rgba(124,124,124,0)');
    rCtx.fillStyle = g;
    rCtx.fillRect(0, 0, size, size);
  }

  return {
    map: toTex(cMap, { crisp: true, srgb: true, repeat: [repeatX, repeatY] }),
    roughnessMap: toTex(cRough, { crisp: false, srgb: false, repeat: [repeatX, repeatY] }),
  };
}

/**
 * Classic Japanese circular cast-iron street manhole cover.
 */
export function createManholeTex() {
  const { c, ctx } = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);

  ctx.fillStyle = '#252f38';
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3d4c59';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(32, 32, 27, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#151c22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(32, 32, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(32, 32, 9, 0, Math.PI * 2);
  ctx.stroke();

  // Geometric radial ribs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(32 + Math.cos(a) * 9, 32 + Math.sin(a) * 9);
    ctx.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26);
    ctx.stroke();
  }

  return toTex(c, { crisp: true, srgb: true });
}
