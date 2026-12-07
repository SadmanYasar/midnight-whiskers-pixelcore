import * as THREE from 'three';

const SPLAT_VERTEX = /* glsl */ `
precision highp float;

attribute vec4 aPosAlpha;
attribute vec3 aCovA;   // c00, c01, c02
attribute vec3 aCovB;   // c11, c12, c22
attribute float aRgb;

uniform vec2 uViewport;
uniform float uTime;
uniform float uSplatScale;
uniform float uSwayAmp;
uniform float uEmissive;
uniform float uOpacity;
uniform vec3 uTint;

// Scene dynamic point lights (x, y, z, range) & colors (r, g, b, intensity)
uniform vec4 uLightPos[4];
uniform vec4 uLightCol[4];

varying vec2 vOffset;
varying vec3 vConic;
varying vec3 vColor;

void main() {
  vec3 localPos = aPosAlpha.xyz;
  float alpha = aPosAlpha.w;

  // Optional gentle underwater / breeze sway for aquatic plants & foliage
  if (uSwayAmp > 0.0001) {
    float h = max(0.0, localPos.y - 0.15);
    float phase = localPos.x * 2.4 + localPos.z * 1.9;
    localPos.x += sin(uTime * 1.7 + phase) * uSwayAmp * h;
    localPos.z += cos(uTime * 1.4 + phase * 0.8) * uSwayAmp * 0.6 * h;
  }

  vec4 worldPos4 = modelMatrix * vec4(localPos, 1.0);
  vec4 mvPos = viewMatrix * worldPos4;
  vec4 clipPos = projectionMatrix * mvPos;

  // Unpack Ink Studio's packedRGB (r + g*256 + b*65536) and decode sRGB -> linear for HDR EffectComposer + OutputPass
  vec3 srgbCol = vec3(
    mod(aRgb, 256.0),
    mod(floor(aRgb / 256.0), 256.0),
    floor(aRgb / 65536.0)
  ) / 255.0;
  vec3 baseCol = pow(srgbCol, vec3(2.2));

  // Dynamic nocturnal point-light shading with soft Reinhard compression so bright splats keep full detail
  vec3 lit = baseCol * (0.56 + uEmissive * 0.44);
  for (int i = 0; i < 4; i++) {
    vec3 toL = uLightPos[i].xyz - worldPos4.xyz;
    float d = length(toL);
    float r = uLightPos[i].w;
    if (d < r) {
      float att = 1.0 - (d / r);
      att = att * att;
      lit += baseCol * uLightCol[i].rgb * (uLightCol[i].a * att);
    }
  }
  lit = lit / (1.0 + lit * 0.28);
  vColor = min(lit * uTint, vec3(0.96));

  // Project 3D symmetric Gaussian covariance into 2D orthographic screen space
  mat3 cov = mat3(
    aCovA.x, aCovA.y, aCovA.z,
    aCovA.y, aCovB.x, aCovB.y,
    aCovA.z, aCovB.y, aCovB.z
  );
  mat3 mv3 = mat3(modelViewMatrix);
  mat3 covV = mv3 * cov * transpose(mv3);

  float sx = projectionMatrix[0][0] * uViewport.x * 0.5;
  float sy = projectionMatrix[1][1] * uViewport.y * 0.5;
  float s2 = uSplatScale * uSplatScale;

  // Low-pass filter variance (+0.28 px^2) keeps pixelcore splats crisp & gap-free
  float A = covV[0][0] * sx * sx * s2 + 0.28;
  float B = covV[0][1] * sx * sy * s2;
  float C = covV[1][1] * sy * sy * s2 + 0.28;

  float det = A * C - B * B;
  if (det <= 1e-6 || alpha <= 0.01) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec2 ext = min(2.05 * sqrt(vec2(A, C)), vec2(34.0));
  vec2 corner = position.xy; // [-1, 1] quad
  vOffset = corner * ext;
  vConic = vec3(C, -B, A) / det;

  vec2 ndc = clipPos.xy / clipPos.w;
  // Snap splat center to pixel grid for authentic pixelcore stability
  vec2 snappedPx = floor((ndc * 0.5 + 0.5) * uViewport) + 0.5;
  vec2 snappedNdc = (snappedPx / uViewport) * 2.0 - 1.0;

  vec2 offsetNdc = (vOffset * 2.0) / uViewport;
  gl_Position = vec4(snappedNdc + offsetNdc, clipPos.z / clipPos.w, 1.0);
}
`;

const SPLAT_FRAGMENT = /* glsl */ `
precision highp float;

uniform float uOpacity;
varying vec2 vOffset;
varying vec3 vConic;
varying vec3 vColor;

float bayer4(vec2 p) {
  vec2 m = mod(floor(p), 4.0);
  float x0 = mod(m.x, 2.0);
  float y0 = mod(m.y, 2.0);
  float x1 = floor(m.x * 0.5);
  float y1 = floor(m.y * 0.5);
  float bit0 = abs(x0 - y0);
  float bit1 = y0;
  float bit2 = abs(x1 - y1);
  float bit3 = y1;
  return (bit0 * 8.0 + bit1 * 4.0 + bit2 * 2.0 + bit3) / 16.0;
}

void main() {
  vec2 d = vOffset;
  float q = vConic.x * d.x * d.x + 2.0 * vConic.y * d.x * d.y + vConic.z * d.y * d.y;
  if (q > 4.6) discard;

  float g = exp(-0.5 * q);
  // Ordered dithered edge cutoff + crisp pixelcore screen-door fade when building is occluded
  float b = bayer4(gl_FragCoord.xy);
  if (uOpacity < 0.98 && b > uOpacity * 1.15) discard;
  float thresh = 0.32 + b * 0.16;
  if (g < thresh) discard;

  // Subtle center-to-rim shading on each splat dab
  vec3 col = vColor * (0.90 + 0.14 * g);
  gl_FragColor = vec4(col, 1.0);
}
`;

const sharedQuadGeo = new THREE.PlaneGeometry(2, 2);

/**
 * Shared uniforms updated once per frame for all Ink Studio Gaussian splat meshes.
 */
export const splatSharedUniforms = {
  uViewport: { value: new THREE.Vector2(640, 360) },
  uTime: { value: 0 },
  uLightPos: {
    value: [
      new THREE.Vector4(-1.4, 2.3, -2.5, 11.5), // Aquarium glowing cyan-aqua light
      new THREE.Vector4(2.8, 2.4, -3.2, 9.5),   // Warm olive-amber kitchen pendant
      new THREE.Vector4(-9.0, 2.5, -2.2, 8.5),  // Cat cafe warm glow
      new THREE.Vector4(6.6, 2.8, -3.5, 9.0)    // Yokocho alley lantern / vending glow
    ]
  },
  uLightCol: {
    value: [
      new THREE.Vector4(0.32, 0.94, 0.96, 0.56), // Cyan-aqua
      new THREE.Vector4(1.0, 0.72, 0.42, 0.56),  // Warm olive-amber
      new THREE.Vector4(1.0, 0.72, 0.42, 0.42),  // Cafe peach-gold
      new THREE.Vector4(0.95, 0.45, 0.38, 0.45)  // Lantern red-orange
    ]
  }
};

const geometryCache = new Map();

/**
 * Loads a binary `.splat` file baked by `scripts/build-ink-splats.mjs` into an InstancedBufferGeometry.
 */
export async function loadSplatGeometry(url) {
  if (geometryCache.has(url)) return geometryCache.get(url);

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch splat ${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  const data = new Float32Array(buf);
  const count = Math.floor(data.length / 12);

  const posAlpha = new Float32Array(count * 4);
  const covA = new Float32Array(count * 3);
  const covB = new Float32Array(count * 3);
  const rgb = new Float32Array(count);

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (let i = 0; i < count; i++) {
    const si = i * 12;
    const x = data[si], y = data[si + 1], z = data[si + 2];
    posAlpha[i * 4] = x;
    posAlpha[i * 4 + 1] = y;
    posAlpha[i * 4 + 2] = z;
    posAlpha[i * 4 + 3] = data[si + 3];

    covA[i * 3] = data[si + 4];
    covA[i * 3 + 1] = data[si + 5];
    covA[i * 3 + 2] = data[si + 6];

    covB[i * 3] = data[si + 7];
    covB[i * 3 + 1] = data[si + 8];
    covB[i * 3 + 2] = data[si + 9];

    rgb[i] = data[si + 10];

    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }

  const geo = new THREE.InstancedBufferGeometry();
  geo.index = sharedQuadGeo.index;
  geo.attributes.position = sharedQuadGeo.attributes.position;
  geo.instanceCount = count;

  geo.setAttribute('aPosAlpha', new THREE.InstancedBufferAttribute(posAlpha, 4));
  geo.setAttribute('aCovA', new THREE.InstancedBufferAttribute(covA, 3));
  geo.setAttribute('aCovB', new THREE.InstancedBufferAttribute(covB, 3));
  geo.setAttribute('aRgb', new THREE.InstancedBufferAttribute(rgb, 1));

  // Generous bounding sphere so frustum culling never clips animated splat objects
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const rad = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * 0.65 + 0.5;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), rad);

  geometryCache.set(url, geo);
  return geo;
}

/**
 * Creates a Three.js Mesh that renders an Ink Studio Gaussian splat asset.
 */
export function createSplatMesh(geometry, opts = {}) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: SPLAT_VERTEX,
    fragmentShader: SPLAT_FRAGMENT,
    uniforms: {
      uViewport: splatSharedUniforms.uViewport,
      uTime: splatSharedUniforms.uTime,
      uLightPos: splatSharedUniforms.uLightPos,
      uLightCol: splatSharedUniforms.uLightCol,
      uSplatScale: { value: opts.splatScale ?? 1.25 },
      uSwayAmp: { value: opts.swayAmp ?? 0.0 },
      uEmissive: { value: opts.emissive ?? 0.0 },
      uOpacity: { value: 1.0 },
      uTint: { value: new THREE.Color(opts.tint ?? 0xffffff) }
    },
    depthTest: true,
    depthWrite: true,
    side: THREE.DoubleSide
  });

  const mesh = new THREE.Mesh(geometry, mat);
  mesh.layers.set(1); // Isolate Gaussian splats on Layer 1 so RenderPixelatedPass normal pass skips them
  mesh.frustumCulled = true;
  return mesh;
}
