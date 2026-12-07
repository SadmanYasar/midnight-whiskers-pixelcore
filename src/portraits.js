/**
 * Hand-crafted 48x48 Pixelcore Dialogue & HUD Portraits.
 * Each portrait renders onto an offscreen 48x48 canvas with nocturnal bokeh backdrops,
 * multi-shade fur/skin/cloth ramps, cyan & amber rim highlights, and glossy dual-catchlight eyes.
 */

function makePortraitCanvas(drawFn) {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx);
  return `<img src="${c.toDataURL()}" alt="portrait" style="width:100%;height:100%;image-rendering:pixelated;display:block" />`;
}

function px(ctx, x, y, w, h, col) {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
}

function dot(ctx, x, y, col) {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, 1, 1);
}

function drawBokehBackdrop(ctx, topCol, botCol, bokehCols) {
  for (let y = 0; y < 48; y++) {
    const t = y / 47;
    ctx.fillStyle = t < 0.5 ? topCol : botCol;
    ctx.fillRect(0, y, 48, 1);
  }
  // Subtle dither transition band around middle
  for (let y = 16; y < 32; y++) {
    for (let x = 0; x < 48; x++) {
      if ((x + y) % 2 === 0 && y > 22) {
        dot(ctx, x, y, botCol);
      } else if ((x + y) % 2 === 1 && y <= 22) {
        dot(ctx, x, y, topCol);
      }
    }
  }
  // Soft pixel bokeh specks
  const spots = [[6, 8, 3], [40, 10, 2], [11, 34, 2], [38, 28, 3], [4, 22, 2], [43, 38, 2]];
  spots.forEach(([bx, by, r], i) => {
    const col = bokehCols[i % bokehCols.length];
    px(ctx, bx, by, r, r, col);
    dot(ctx, bx + Math.floor(r / 2), by - 1, col);
  });
}

function drawKawaiiCatEye(ctx, cx, cy, irisCol, hiCol) {
  // 5x6 glossy dark eye + bright lower iris + dual white catchlights
  px(ctx, cx - 2, cy - 2, 5, 6, '#0b1526');
  px(ctx, cx - 3, cy - 1, 7, 4, '#0b1526');
  // Glowing iris crescent at bottom
  px(ctx, cx - 2, cy + 1, 5, 2, irisCol);
  px(ctx, cx - 1, cy + 3, 3, 1, hiCol);
  // Large upper-left pure white catchlight
  px(ctx, cx - 2, cy - 2, 2, 2, '#ffffff');
  // Lower-right sparkle
  dot(ctx, cx + 2, cy + 2, '#ffffff');
}

export function createPixelPortraits() {
  // 1. Snowy White Persian Cat (Player)
  const player = makePortraitCanvas((ctx) => {
    drawBokehBackdrop(ctx, '#071b29', '#0d3445', ['rgba(92,245,248,0.28)', 'rgba(130,255,235,0.20)']);

    // Pointed fluffy ears + pink inner shells
    for (let i = 0; i < 8; i++) {
      px(ctx, 11 + Math.floor(i * 0.4), 7 + i, 7 - Math.floor(i * 0.3), 1, '#dce8f2');
      px(ctx, 30 - Math.floor(i * 0.1), 7 + i, 7 - Math.floor(i * 0.3), 1, '#dce8f2');
    }
    px(ctx, 13, 10, 3, 5, '#f49bb8');
    px(ctx, 32, 10, 3, 5, '#f49bb8');
    dot(ctx, 11, 7, '#72f5f0'); dot(ctx, 36, 7, '#72f5f0'); // Cyan rim tips

    // Fluffy chest + red collar + golden bell
    px(ctx, 12, 36, 24, 12, '#d4e2ed');
    px(ctx, 14, 38, 20, 10, '#edf4fa');
    px(ctx, 16, 40, 16, 8, '#ffffff');
    // Red collar
    px(ctx, 15, 36, 18, 3, '#c92a3e');
    px(ctx, 16, 36, 16, 1, '#ff596d');
    // Golden bell
    px(ctx, 22, 38, 4, 4, '#f2b029');
    px(ctx, 23, 39, 2, 2, '#fff099');
    dot(ctx, 23, 41, '#7a4b00');

    // Plump rounded snowy head & fluffy cheek tufts
    px(ctx, 11, 15, 26, 21, '#b8cde0');
    px(ctx, 10, 19, 28, 15, '#dce9f5');
    px(ctx, 12, 16, 24, 18, '#f0f7fc');
    px(ctx, 14, 17, 20, 15, '#ffffff');
    // Cheek fluff pixels
    px(ctx, 9, 24, 2, 6, '#e3eff8');
    px(ctx, 37, 24, 2, 6, '#e3eff8');
    // Cyan nocturnal rim highlight on left edge
    px(ctx, 10, 19, 1, 11, '#8ef5f5');

    // Big glossy blue kawaii eyes
    drawKawaiiCatEye(ctx, 17, 24, '#38bdf8', '#99ecff');
    drawKawaiiCatEye(ctx, 30, 24, '#38bdf8', '#99ecff');

    // Rosy cheek blushes
    px(ctx, 12, 29, 4, 2, '#f7a8be');
    px(ctx, 32, 29, 4, 2, '#f7a8be');

    // Tiny pink triangle nose & cute :3 mouth
    px(ctx, 23, 28, 2, 1, '#f48fb1');
    dot(ctx, 23, 29, '#e06b92');
    dot(ctx, 22, 31, '#5a728a');
    dot(ctx, 25, 31, '#5a728a');
    px(ctx, 23, 30, 2, 1, '#5a728a');

    // Delicate pale whiskers
    px(ctx, 5, 27, 5, 1, '#c5deed');
    px(ctx, 4, 30, 6, 1, '#c5deed');
    px(ctx, 38, 27, 5, 1, '#c5deed');
    px(ctx, 38, 30, 6, 1, '#c5deed');
  });

  // 2. Mikan (Cat Cafe Ginger Tabby)
  const mikan = makePortraitCanvas((ctx) => {
    drawBokehBackdrop(ctx, '#26140c', '#452414', ['rgba(255,180,90,0.30)', 'rgba(255,220,140,0.20)']);

    // Ears
    px(ctx, 11, 8, 6, 8, '#c96224');
    px(ctx, 31, 8, 6, 8, '#c96224');
    px(ctx, 13, 10, 3, 5, '#f49bb8');
    px(ctx, 32, 10, 3, 5, '#f49bb8');

    // Body + cream chest bib
    px(ctx, 12, 36, 24, 12, '#d46f2a');
    px(ctx, 18, 37, 12, 11, '#fff1dc');

    // Ginger head
    px(ctx, 11, 15, 26, 21, '#b8531b');
    px(ctx, 10, 19, 28, 15, '#e07a34');
    px(ctx, 13, 17, 22, 16, '#f29c4b');
    // Tabby forehead 'M' stripes
    px(ctx, 23, 16, 2, 4, '#8a3910');
    px(ctx, 19, 17, 2, 3, '#8a3910');
    px(ctx, 27, 17, 2, 3, '#8a3910');
    // Cheek stripes
    px(ctx, 11, 24, 3, 1, '#8a3910');
    px(ctx, 34, 24, 3, 1, '#8a3910');
    // Cream muzzle
    px(ctx, 19, 27, 10, 6, '#fff1dc');

    // Glossy emerald-green eyes
    drawKawaiiCatEye(ctx, 17, 24, '#45b876', '#9cf2ba');
    drawKawaiiCatEye(ctx, 30, 24, '#45b876', '#9cf2ba');

    // Blush, pink nose, smile & whiskers
    px(ctx, 12, 29, 4, 2, '#f5989d');
    px(ctx, 32, 29, 4, 2, '#f5989d');
    px(ctx, 23, 28, 2, 1, '#f48fb1');
    dot(ctx, 22, 31, '#7a4526');
    dot(ctx, 25, 31, '#7a4526');
    px(ctx, 5, 28, 5, 1, '#ffd4a3');
    px(ctx, 38, 28, 5, 1, '#ffd4a3');
  });

  // 3. Kuro (Yokocho Tuxedo Boss)
  const kuro = makePortraitCanvas((ctx) => {
    drawBokehBackdrop(ctx, '#120b1c', '#291428', ['rgba(255,92,138,0.28)', 'rgba(92,245,248,0.22)']);

    // Sleek pointed ears
    px(ctx, 11, 8, 6, 8, '#1a2230');
    px(ctx, 31, 8, 6, 8, '#1a2230');
    px(ctx, 13, 10, 3, 5, '#4b556b');
    px(ctx, 32, 10, 3, 5, '#4b556b');

    // Tuxedo chest
    px(ctx, 12, 36, 24, 12, '#141a26');
    px(ctx, 19, 37, 10, 11, '#eef4fa');

    // Sleek dark charcoal-indigo head with pink/cyan rim edges
    px(ctx, 11, 15, 26, 21, '#141b29');
    px(ctx, 10, 19, 28, 15, '#1f293d');
    px(ctx, 13, 17, 22, 16, '#27344c');
    px(ctx, 10, 19, 1, 12, '#5ce1e6'); // Cyan rim left
    px(ctx, 37, 19, 1, 12, '#ff5c8a'); // Lantern pink rim right

    // White tuxedo chin/muzzle
    px(ctx, 19, 28, 10, 6, '#eef4fa');
    px(ctx, 21, 27, 6, 2, '#dce6f2');

    // Sharp glowing golden-amber eyes
    drawKawaiiCatEye(ctx, 17, 24, '#f2b029', '#ffe875');
    drawKawaiiCatEye(ctx, 30, 24, '#f2b029', '#ffe875');

    // Pink nose & confident smirk
    px(ctx, 23, 28, 2, 1, '#f48fb1');
    px(ctx, 22, 31, 5, 1, '#3b4a61');
    dot(ctx, 27, 30, '#3b4a61');

    // Whiskers
    px(ctx, 5, 28, 5, 1, '#7c90ab');
    px(ctx, 38, 28, 5, 1, '#7c90ab');
  });

  // 4. Kenji (Aquarium Watcher — Pixelcore 2000s Portrait)
  const kenji = makePortraitCanvas((ctx) => {
    drawBokehBackdrop(ctx, '#081b26', '#0f3d4d', ['rgba(82,242,245,0.28)', 'rgba(130,220,160,0.22)']);
    // Subtle background aquarium tank glow silhouette
    px(ctx, 4, 24, 40, 24, 'rgba(36, 173, 184, 0.22)');
    px(ctx, 4, 24, 40, 1, 'rgba(143, 252, 244, 0.45)');

    // Collared pale white-cyan shirt
    px(ctx, 10, 36, 28, 12, '#8da8ba');
    px(ctx, 12, 37, 24, 11, '#c9dde8');
    px(ctx, 15, 38, 18, 10, '#e8f3f8');
    // Collar V-neck
    px(ctx, 18, 35, 4, 5, '#b2cad9');
    px(ctx, 26, 35, 4, 5, '#b2cad9');
    px(ctx, 21, 36, 6, 4, '#d4a486');

    // Neck & head
    px(ctx, 21, 32, 6, 5, '#ba8b6e');
    px(ctx, 15, 16, 18, 17, '#d9ab8e');
    px(ctx, 17, 17, 14, 15, '#f0c7aa');
    // Cyan rim highlight on face & shirt
    px(ctx, 15, 18, 1, 12, '#84f5f5');
    px(ctx, 10, 37, 1, 11, '#84f5f5');

    // Tousled dark hair with cyan edge highlights
    px(ctx, 13, 10, 22, 10, '#10141c');
    px(ctx, 12, 14, 24, 8, '#191f2b');
    px(ctx, 15, 12, 18, 5, '#222b3b');
    // Bangs
    px(ctx, 15, 18, 4, 3, '#141a24');
    px(ctx, 21, 17, 5, 3, '#141a24');
    px(ctx, 28, 18, 5, 3, '#141a24');
    px(ctx, 14, 10, 3, 1, '#52c4d4');

    // Gentle dark eyes & relaxed smile
    px(ctx, 18, 24, 3, 3, '#131a26');
    dot(ctx, 18, 24, '#ffffff');
    px(ctx, 27, 24, 3, 3, '#131a26');
    dot(ctx, 27, 24, '#ffffff');
    px(ctx, 23, 27, 2, 1, '#c48f72');
    px(ctx, 21, 30, 5, 1, '#9c674e');
  });

  // 5. Chef Taro (Night Kitchen Master)
  const taro = makePortraitCanvas((ctx) => {
    drawBokehBackdrop(ctx, '#1c1810', '#3d3320', ['rgba(255,181,102,0.32)', 'rgba(255,220,160,0.22)']);

    // Indigo happi coat + white apron collar
    px(ctx, 9, 36, 30, 12, '#182b45');
    px(ctx, 12, 37, 24, 11, '#26446b');
    px(ctx, 19, 36, 10, 12, '#eae4d7');

    // Head & warm skin
    px(ctx, 21, 32, 6, 5, '#b58467');
    px(ctx, 15, 16, 18, 17, '#cf9f82');
    px(ctx, 17, 18, 14, 14, '#edc2a4');
    // Warm amber right rim highlight
    px(ctx, 32, 18, 1, 12, '#ffbe6b');

    // Hair & crisp white knotted hachimaki headband
    px(ctx, 14, 11, 20, 7, '#18181c');
    px(ctx, 14, 15, 20, 3, '#f0ece1');
    px(ctx, 14, 16, 20, 1, '#c9c2b2');
    // Knot on right side
    px(ctx, 34, 14, 3, 4, '#ffffff');

    // Warm friendly eyes & cheerful smile
    px(ctx, 18, 24, 3, 2, '#1c1917');
    dot(ctx, 18, 24, '#ffffff');
    px(ctx, 27, 24, 3, 2, '#1c1917');
    dot(ctx, 27, 24, '#ffffff');
    px(ctx, 17, 21, 4, 1, '#18181c'); // thick brows
    px(ctx, 27, 21, 4, 1, '#18181c');
    px(ctx, 23, 27, 2, 1, '#b58064');
    px(ctx, 20, 30, 8, 1, '#965c44');
    px(ctx, 21, 31, 6, 1, '#ffffff');
  });

  return { player, mikan, kuro, kenji, taro };
}
