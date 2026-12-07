import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Low-poly 3D Cat Paw Loader & Menu Mascot Widget.
 * Renders `cat-paw.glb` (with instant procedural low-poly fallback on frame 1)
 * onto a crisp pixelated 160x160 Three.js mini-canvas with cyan & sakura-amber lighting.
 * Pauses cleanly (`stop()`) during gameplay for zero background GPU cost.
 */
export function createPawLoader(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: 'low-power'
  });
  renderer.setPixelRatio(1);
  renderer.setSize(120, 120, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(0, 0.2, 3.2);
  camera.lookAt(0, 0.05, 0);

  // Moody cyan-aqua key light + warm sakura-amber rim light matching the diorama
  scene.add(new THREE.HemisphereLight(0xaadfff, 0x1e2c3d, 1.05));
  const keyLight = new THREE.DirectionalLight(0x72f5f0, 1.35);
  keyLight.position.set(-2.2, 2.5, 2.8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffb463, 1.15);
  rimLight.position.set(2.5, -1.2, 1.8);
  scene.add(rimLight);

  const pawPivot = new THREE.Group();
  scene.add(pawPivot);

  // Instant low-poly procedural fallback paw so frame 1 is never empty
  const fallbackGrp = new THREE.Group();
  const furMat = new THREE.MeshLambertMaterial({ color: 0xf4f8fc, flatShading: true });
  const padMat = new THREE.MeshLambertMaterial({ color: 0xf592b6, flatShading: true });

  const palm = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), furMat);
  palm.scale.set(1.1, 1.0, 0.65);
  fallbackGrp.add(palm);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.42, 8), furMat);
  wrist.scale.set(1.05, 1.0, 0.68);
  wrist.position.set(0, -0.38, 0);
  fallbackGrp.add(wrist);

  const mainPad = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 1), padMat);
  mainPad.scale.set(1.15, 0.95, 0.45);
  mainPad.position.set(0, -0.04, 0.22);
  fallbackGrp.add(mainPad);

  [[-0.36, 0.24], [-0.13, 0.42], [0.13, 0.42], [0.36, 0.24]].forEach(([tx, ty]) => {
    const toe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.145, 1), furMat);
    toe.scale.set(0.95, 1.15, 0.72);
    toe.position.set(tx, ty, 0.04);
    fallbackGrp.add(toe);

    const bean = new THREE.Mesh(new THREE.IcosahedronGeometry(0.082, 1), padMat);
    bean.scale.set(0.9, 1.15, 0.5);
    bean.position.set(tx, ty, 0.13);
    fallbackGrp.add(bean);
  });
  pawPivot.add(fallbackGrp);

  // Async upgrade to the Forma-sculpted `cat-paw.glb`
  const loader = new GLTFLoader();
  loader.loadAsync('./assets/forma/cat-paw.glb').then((gltf) => {
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const old = obj.material;
        obj.material = new THREE.MeshLambertMaterial({
          color: old.color ? old.color.clone() : new THREE.Color(0xffffff),
          flatShading: true
        });
        old.dispose();
      }
    });
    // Orient Forma Z-up paw (-Y pad face) upright facing camera (+Z)
    model.rotation.x = -Math.PI / 2;
    model.position.set(0, -0.08, 0);
    model.scale.setScalar(1.08);
    pawPivot.remove(fallbackGrp);
    pawPivot.add(model);
  }).catch(() => {
    // Keep procedural fallback if GLB fails
  });

  let mode = 'loading'; // 'loading' | 'idle'
  let running = true;
  let rafId = 0;
  const clock = new THREE.Clock();

  function tick() {
    if (!running) return;
    rafId = requestAnimationFrame(tick);
    const t = clock.getElapsedTime();

    if (mode === 'loading') {
      // Energetic rhythmic tap-bounce & wave while loading
      const bounce = Math.abs(Math.sin(t * 5.2));
      pawPivot.position.y = -0.06 + bounce * 0.16;
      pawPivot.rotation.z = Math.sin(t * 4.4) * 0.28;
      pawPivot.rotation.y = Math.sin(t * 2.6) * 0.35;
      pawPivot.rotation.x = -0.15 + bounce * 0.22;
      const sq = 1.0 - bounce * 0.08;
      pawPivot.scale.set(1.0 / sq, sq, 1.0);
    } else {
      // Gentle floating bob & friendly tilt beside the title
      pawPivot.position.y = Math.sin(t * 2.2) * 0.07;
      pawPivot.rotation.z = Math.sin(t * 1.6) * 0.16 + 0.10;
      pawPivot.rotation.y = Math.sin(t * 1.1) * 0.26;
      pawPivot.rotation.x = Math.cos(t * 1.8) * 0.08;
      pawPivot.scale.set(1, 1, 1);
    }

    renderer.render(scene, camera);
  }
  tick();

  return {
    setMode(nextMode) {
      mode = nextMode;
    },
    start() {
      if (running) return;
      running = true;
      clock.start();
      tick();
    },
    stop() {
      running = false;
      cancelAnimationFrame(rafId);
    },
    dispose() {
      this.stop();
      renderer.dispose();
    }
  };
}
