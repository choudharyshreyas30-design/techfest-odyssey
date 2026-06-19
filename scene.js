/* ════════════════════════════════════════════════════════════
   scene.js — Three.js scene, camera, renderer, lighting setup
   ════════════════════════════════════════════════════════════ */

'use strict';

// ── Global scene state (window-scoped for cross-module access) ──
window.TF = window.TF || {};

(function() {

  /* ── Renderer ─────────────────────────────────────────── */
  const canvas = document.getElementById('canvas');

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.outputEncoding = THREE.sRGBEncoding;

  /* ── Scene ────────────────────────────────────────────── */
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x04060f, 0.0025);

  /* ── Camera ───────────────────────────────────────────── */
  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    3000
  );
  camera.position.set(0, 2, 18);
  camera.lookAt(0, 0, 0);

  /* ── Ambient / fill lights ────────────────────────────── */
  const ambient = new THREE.AmbientLight(0x0a0a1a, 0.8);
  scene.add(ambient);

  // Key light (from front-right)
  const keyLight = new THREE.DirectionalLight(0x00f5ff, 0.6);
  keyLight.position.set(10, 15, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 200;
  scene.add(keyLight);

  // Fill light (cool purple from left)
  const fillLight = new THREE.DirectionalLight(0xa855f7, 0.3);
  fillLight.position.set(-12, 5, 8);
  scene.add(fillLight);

  // Rim light (from back, warm)
  const rimLight = new THREE.DirectionalLight(0xf97316, 0.2);
  rimLight.position.set(0, -10, -20);
  scene.add(rimLight);

  /* ── Starfield ────────────────────────────────────────── */
  function createStarfield(count) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const sizes     = new Float32Array(count);
    const colors    = new Float32Array(count * 3);

    const starColors = [
      new THREE.Color(0xffffff),
      new THREE.Color(0x00f5ff),
      new THREE.Color(0xa855f7),
      new THREE.Color(0xffd700),
      new THREE.Color(0xffa0a0),
    ];

    for (let i = 0; i < count; i++) {
      const r     = 800 + Math.random() * 1200;
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.acos(2 * Math.random() - 1);

      positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      sizes[i] = 0.5 + Math.random() * 2.0;

      const col = starColors[Math.floor(Math.random() * starColors.length)];
      // Mostly white, occasional color
      const blend = Math.random() > 0.85 ? 1 : 0.1;
      colors[i * 3]     = THREE.MathUtils.lerp(1, col.r, blend);
      colors[i * 3 + 1] = THREE.MathUtils.lerp(1, col.g, blend);
      colors[i * 3 + 2] = THREE.MathUtils.lerp(1, col.b, blend);
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color',    new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 1.2,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return new THREE.Points(geo, mat);
  }

  const stars = createStarfield(6000);
  scene.add(stars);

  /* ── Nebula dust ──────────────────────────────────────── */
  function createNebula() {
    const group = new THREE.Group();
    const colors = [0x00f5ff, 0xa855f7, 0xf97316];

    colors.forEach((col, ci) => {
      const geo = new THREE.BufferGeometry();
      const n   = 400;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3]     = (Math.random() - 0.5) * 400;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 200;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 400 - ci * 50;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        size: 8,
        sizeAttenuation: true,
        color: col,
        transparent: true,
        opacity: 0.07,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      group.add(new THREE.Points(geo, mat));
    });

    return group;
  }

  const nebula = createNebula();
  scene.add(nebula);

  /* ── Floating particles (general space dust) ──────────── */
  function createSpaceDust() {
    const geo = new THREE.BufferGeometry();
    const n   = 1200;
    const pos = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3); // store velocity per-particle

    for (let i = 0; i < n; i++) {
      pos[i * 3]     = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 80;

      vel[i * 3]     = (Math.random() - 0.5) * 0.003;
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.002;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.003;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.08,
      sizeAttenuation: true,
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geo, mat);
    points.userData.vel = vel;
    return points;
  }

  const dust = createSpaceDust();
  scene.add(dust);

  /* ── Resize handler ───────────────────────────────────── */
  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', onResize);

  /* ── Shared animation clock ───────────────────────────── */
  const clock = new THREE.Clock();

  /* ── Expose to window.TF ──────────────────────────────── */
  Object.assign(window.TF, {
    renderer,
    scene,
    camera,
    clock,
    stars,
    nebula,
    dust,
    keyLight,
    fillLight,
  });

})();
