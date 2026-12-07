import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

/**
 * Sets up Three.js physical nocturnal lighting:
 * - Procedural PMREMGenerator environment map (IBL) for realistic metallic & wet-tile sheen
 * - Physically accurate RectAreaLights for the glowing Aquarium & Warm Olive Kitchen
 * - 1 focused DirectionalLight casting 512x512 PCFSoftShadowMap grounded shadows
 * - Low-cost outer PointLights for Cat Cafe, Yokocho Alley, and open doorway shelves
 */
export function setupNocturnalLighting(renderer, scene) {
  RectAreaLightUniformsLib.init();

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Bake lightweight procedural nocturnal IBL environment map once
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x04080e);

  const envGeos = [];
  const envMats = [];
  const addEnvPanel = (w, h, col, x, y, z, rx = 0, ry = 0) => {
    const g = new THREE.PlaneGeometry(w, h);
    const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    envScene.add(mesh);
    envGeos.push(g);
    envMats.push(m);
  };

  // Midnight indigo upper sky, faint cyan street bounce, warm amber right-side kitchen fill
  addEnvPanel(24, 24, 0x081322, 0, 8, 0, Math.PI / 2, 0);
  addEnvPanel(24, 24, 0x04080e, 0, -8, 0, -Math.PI / 2, 0);
  addEnvPanel(16, 10, 0x163a4d, -3, 2, -9, 0, 0);
  addEnvPanel(12, 10, 0x2e1f12, 6, 2, -8, 0, -0.35);
  addEnvPanel(16, 8, 0x0b1c2b, 0, 1, 9, 0, Math.PI);

  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.45;

  pmrem.dispose();
  envGeos.forEach((g) => g.dispose());
  envMats.forEach((m) => m.dispose());

  // Soft nocturnal sky/ground bounce
  scene.add(new THREE.HemisphereLight(0x3a6485, 0x0b1520, 0.72));
  scene.add(new THREE.AmbientLight(0x142434, 0.35));

  // Focused DirectionalLight with tight 512x512 PCFSoftShadowMap frustum
  const moonLight = new THREE.DirectionalLight(0x7eb8e6, 0.55);
  moonLight.position.set(10, 18, 14);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(512, 512);
  moonLight.shadow.camera.left = -10;
  moonLight.shadow.camera.right = 10;
  moonLight.shadow.camera.top = 8;
  moonLight.shadow.camera.bottom = -8;
  moonLight.shadow.camera.near = 4;
  moonLight.shadow.camera.far = 42;
  moonLight.shadow.bias = -0.0006;
  moonLight.shadow.normalBias = 0.025;
  scene.add(moonLight);

  // Physical RectAreaLight 1: Aquarium Cyan Window (true rectangular wet-tile reflection!)
  const aqArea = new THREE.RectAreaLight(0x52f2f5, 6.4, 4.3, 1.95);
  aqArea.position.set(-1.8, 2.08, -2.88);
  aqArea.lookAt(-1.8, 1.4, 2.0);
  scene.add(aqArea);

  // Physical RectAreaLight 2: Warm Olive-Amber Kitchen
  const kitchenArea = new THREE.RectAreaLight(0xffb566, 3.9, 2.9, 2.1);
  kitchenArea.position.set(2.95, 2.15, -3.75);
  kitchenArea.lookAt(2.95, 0.8, -1.5);
  scene.add(kitchenArea);

  // Outer wing PointLights + open doorway interior shelf fill
  const addPoint = (col, inten, dist, x, y, z) => {
    const l = new THREE.PointLight(col, inten, dist, 1.0);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };
  addPoint(0xffb463, 4.2, 8.5, -9.0, 2.5, -2.2); // Cat Cafe warm glow
  addPoint(0xff6b57, 4.5, 9.0, 6.6, 2.8, -3.5);  // Yokocho Alley lanterns
  addPoint(0x44d8e8, 4.5, 5.5, 0.95, 1.9, -3.5); // Open right doorway shelves

  return {
    envRT,
    dispose() {
      envRT.dispose();
    }
  };
}
