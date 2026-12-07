import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPixelatedPass } from 'three/examples/jsm/postprocessing/RenderPixelatedPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Layer-aware RenderPixelatedPass subclass:
 * - Beauty pass renders Layer 0 (Forma/world meshes) + Layer 1 (Ink Studio Gaussian Splats, glass, motes).
 * - Normal pass isolates Layer 0 only (skipping 13k splats & transparents) and temporarily hides faded
 *   building occluders so faded walls never stamp dark silhouette edges over the cat behind them!
 */
class PixelatedSplatPass extends RenderPixelatedPass {
  constructor(pixelSize, scene, camera, options = {}) {
    super(pixelSize, scene, camera, options);
    this.occludables = [];
    this._hiddenFadedMeshes = [];
  }

  render(renderer, writeBuffer) {
    const uniforms = this.fsQuad.material.uniforms;
    uniforms.normalEdgeStrength.value = this.normalEdgeStrength;
    uniforms.depthEdgeStrength.value = this.depthEdgeStrength;

    // 1. Beauty pass: render ALL layers (Forma meshes + Gaussian splats + glass + motes)
    this.camera.layers.enableAll();
    renderer.setRenderTarget(this.beautyRenderTarget);
    renderer.render(this.scene, this.camera);

    // 2. Normal pass: Layer 0 solid opaque meshes only (skip splats & faded occluders)
    this.camera.layers.set(0);
    const hidden = this._hiddenFadedMeshes;
    hidden.length = 0;

    for (let i = 0; i < this.occludables.length; i++) {
      const oc = this.occludables[i];
      if (oc.faded) {
        for (let j = 0; j < oc.meshes.length; j++) {
          const m = oc.meshes[j];
          if (m.layers.isEnabled(0)) {
            m.layers.set(1);
            hidden.push(m);
          }
        }
      }
    }

    const oldOverride = this.scene.overrideMaterial;
    renderer.setRenderTarget(this.normalRenderTarget);
    this.scene.overrideMaterial = this.normalMaterial;
    renderer.render(this.scene, this.camera);
    this.scene.overrideMaterial = oldOverride;

    for (let i = 0; i < hidden.length; i++) {
      hidden[i].layers.set(0);
    }
    this.camera.layers.enableAll();

    // 3. Edge-enhanced pixelated resolve
    uniforms.tDiffuse.value = this.beautyRenderTarget.texture;
    uniforms.tDepth.value = this.beautyRenderTarget.depthTexture;
    uniforms.tNormal.value = this.normalRenderTarget.texture;

    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
    } else {
      renderer.setRenderTarget(writeBuffer);
      if (this.clear) renderer.clear();
    }

    this.fsQuad.render(renderer);
  }
}

const PixelcoreGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uPixelRes: { value: new THREE.Vector2(320, 240) },
    uTexelSize: { value: new THREE.Vector2(1 / 320, 1 / 240) },
    uHaloStrength: { value: 0.18 },
    uDitherStrength: { value: 0.006 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform vec2 uPixelRes;
    uniform vec2 uTexelSize;
    uniform float uHaloStrength;
    uniform float uDitherStrength;
    varying vec2 vUv;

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

    vec3 emissiveTap(vec2 uv) {
      vec3 c = texture2D(tDiffuse, uv).rgb;
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      return c * smoothstep(0.85, 1.35, luma);
    }

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // Tight 4-neighbor pixel-art halo on HDR emissives ("水族", LED tube, kitchen pendant)
      vec3 halo = (
        emissiveTap(vUv + vec2(uTexelSize.x, 0.0)) +
        emissiveTap(vUv - vec2(uTexelSize.x, 0.0)) +
        emissiveTap(vUv + vec2(0.0, uTexelSize.y)) +
        emissiveTap(vUv - vec2(0.0, uTexelSize.y))
      ) * 0.25;
      col += halo * uHaloStrength;

      // Gentle nocturnal chiaroscuro vignette
      vec2 dv = (vUv - 0.5) * vec2(1.12, 1.06);
      float vig = smoothstep(0.98, 0.26, dot(dv, dv));
      col *= mix(0.48, 1.02, vig);

      // Subtle branchless 4x4 Bayer dithering
      vec2 pxCoord = floor(vUv * uPixelRes);
      float b = bayer4(pxCoord) - 0.5;
      col = max(vec3(0.0), col + b * uDitherStrength);

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

export class PixelcoreComposer {
  constructor(renderer, scene, camera, pixelSize = 3) {
    this.renderer = renderer;
    this.pixelSize = pixelSize;

    const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter
    });
    this.composer = new EffectComposer(renderer, rt);

    this.pixelatedPass = new PixelatedSplatPass(pixelSize, scene, camera, {
      normalEdgeStrength: 0.16,
      depthEdgeStrength: 0.28
    });
    this.gradePass = new ShaderPass(PixelcoreGradeShader);
    this.outputPass = new OutputPass();

    this.composer.addPass(this.pixelatedPass);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(this.outputPass);

    this.resize(window.innerWidth, window.innerHeight);
  }

  get pixelW() {
    return Math.max(1, this.pixelatedPass.renderResolution.x);
  }

  get pixelH() {
    return Math.max(1, this.pixelatedPass.renderResolution.y);
  }

  setOccludables(occludables) {
    this.pixelatedPass.occludables = occludables || [];
  }

  setPixelSize(px) {
    this.pixelSize = px;
    this.pixelatedPass.setPixelSize(px);
    this._syncGradeUniforms();
  }

  resize(viewW, viewH) {
    this.composer.setSize(Math.max(1, viewW), Math.max(1, viewH));
    this._syncGradeUniforms();
  }

  _syncGradeUniforms() {
    const rw = Math.max(1, this.pixelatedPass.renderResolution.x);
    const rh = Math.max(1, this.pixelatedPass.renderResolution.y);
    this.gradePass.uniforms.uPixelRes.value.set(rw, rh);
    this.gradePass.uniforms.uTexelSize.value.set(1 / rw, 1 / rh);
  }

  render() {
    this.composer.render();
  }

  dispose() {
    this.pixelatedPass.dispose();
    this.gradePass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
  }
}
