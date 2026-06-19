/* ════════════════════════════════════════════════════════════
   spaceship.js — Procedural spaceship geometry + hover/fly FX
   ════════════════════════════════════════════════════════════ */

'use strict';

(function() {
  const T = window.THREE;
  const { scene } = window.TF;

  /* ── Materials ────────────────────────────────────────────── */
  const hullMat   = new T.MeshStandardMaterial({ color: 0x223355, metalness: 0.9, roughness: 0.15 });
  const accentMat = new T.MeshStandardMaterial({ color: 0x00f5ff, emissive: 0x00f5ff, emissiveIntensity: 0.8, metalness: 0.8, roughness: 0.1 });
  const glassMat  = new T.MeshStandardMaterial({ color: 0x8ad4ff, transparent: true, opacity: 0.35, metalness: 1, roughness: 0 });
  const thrustMat = new T.MeshBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, side: T.BackSide });
  const thrustGlowMat = new T.MeshBasicMaterial({ color: 0x00aaff, transparent: true, opacity: 0.3, blending: T.AdditiveBlending });

  /* ── Ship group ──────────────────────────────────────────── */
  const ship = new T.Group();

  // --- Fuselage (main body)
  const fuselage = new T.Mesh(
    new T.CapsuleGeometry(0.45, 2.8, 8, 16),
    hullMat
  );
  fuselage.rotation.x = Math.PI / 2;
  ship.add(fuselage);

  // --- Nose cone
  const nose = new T.Mesh(
    new T.ConeGeometry(0.45, 1.2, 12),
    hullMat
  );
  nose.position.z = -2.2;
  nose.rotation.x = -Math.PI / 2;
  ship.add(nose);

  // --- Cockpit glass
  const cockpit = new T.Mesh(
    new T.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    glassMat
  );
  cockpit.position.set(0, 0.38, -1.0);
  cockpit.rotation.x = -0.2;
  ship.add(cockpit);

  // --- Wings (left + right)
  function makeWing(side) {
    const wingGroup = new T.Group();

    // Main wing
    const wingGeo = new T.BufferGeometry();
    const vertices = new Float32Array([
      // Front tip, back root, back tip
      0,    0.05,  -0.8,  // nose-side edge
      0,    0.02,   1.2,  // tail-side inner
      side * 2.8, 0, 0.6, // wingtip back
      side * 2.2, 0, -0.5, // wingtip front
    ]);
    const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);
    wingGeo.setAttribute('position', new T.BufferAttribute(vertices, 3));
    wingGeo.setIndex(new T.BufferAttribute(indices, 1));
    wingGeo.computeVertexNormals();

    const wing = new T.Mesh(wingGeo, hullMat);
    wingGroup.add(wing);

    // Wing accent stripe
    const stripeGeo = new T.BufferGeometry();
    const stripeVerts = new Float32Array([
      side * 0.3, 0.06,  -0.3,
      side * 0.3, 0.06,   0.8,
      side * 2.2, 0.02,   0.4,
      side * 1.8, 0.02,  -0.25,
    ]);
    stripeGeo.setAttribute('position', new T.BufferAttribute(stripeVerts, 3));
    stripeGeo.setIndex(new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
    stripeGeo.computeVertexNormals();
    wingGroup.add(new T.Mesh(stripeGeo, accentMat));

    // Wingtip engine pod
    const pod = new T.Mesh(
      new T.CylinderGeometry(0.12, 0.1, 0.9, 8),
      hullMat
    );
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 2.6, 0, 0.4);
    wingGroup.add(pod);

    // Pod thruster glow
    const podGlow = new T.Mesh(
      new T.CylinderGeometry(0.1, 0.18, 0.4, 8, 1, true),
      thrustMat
    );
    podGlow.rotation.x = Math.PI / 2;
    podGlow.position.set(side * 2.6, 0, 0.95);
    wingGroup.add(podGlow);

    return wingGroup;
  }

  ship.add(makeWing(1));
  ship.add(makeWing(-1));

  // --- Tail fins
  function makeTailFin(side) {
    const geo = new T.BufferGeometry();
    const v   = new Float32Array([
      side * 0.05, 0,     0.8,
      side * 0.05, 0.6,   0.8,
      side * 0.05, 0.3,   1.6,
      side * 0.05, 0,     1.6,
    ]);
    geo.setAttribute('position', new T.BufferAttribute(v, 3));
    geo.setIndex(new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
    geo.computeVertexNormals();
    return new T.Mesh(geo, hullMat);
  }
  ship.add(makeTailFin(1));
  ship.add(makeTailFin(-1));

  // --- Main thruster (rear)
  const thrusterHousing = new T.Mesh(
    new T.CylinderGeometry(0.38, 0.28, 0.6, 12),
    hullMat
  );
  thrusterHousing.rotation.x = Math.PI / 2;
  thrusterHousing.position.z = 1.7;
  ship.add(thrusterHousing);

  // Thruster inner glow (cone, open back)
  const thrustCone = new T.Mesh(
    new T.CylinderGeometry(0.28, 0.6, 1.2, 12, 1, true),
    thrustMat
  );
  thrustCone.rotation.x = Math.PI / 2;
  thrustCone.position.z = 2.2;
  ship.add(thrustCone);

  // Thruster outer glow shell
  const thrustOuter = new T.Mesh(
    new T.CylinderGeometry(0.35, 0.75, 1.5, 12),
    thrustGlowMat
  );
  thrustOuter.rotation.x = Math.PI / 2;
  thrustOuter.position.z = 2.35;
  ship.add(thrustOuter);

  // Point light inside thruster
  const thrustLight = new T.PointLight(0x00aaff, 2.5, 6);
  thrustLight.position.z = 2.0;
  ship.add(thrustLight);

  // --- Hull accent lights (running lights)
  [[-0.5, 0.5, -1.5], [0.5, 0.5, -1.5], [0, -0.1, -0.5]].forEach(([x, y, z]) => {
    const dotGeo = new T.SphereGeometry(0.04, 4, 4);
    const dotMat = new T.MeshBasicMaterial({ color: 0x00f5ff, blending: T.AdditiveBlending });
    const dot    = new T.Mesh(dotGeo, dotMat);
    dot.position.set(x, y, z);
    ship.add(dot);
  });

  // --- Initial ship position
  ship.position.set(0, 0, 12);
  ship.rotation.y = Math.PI; // face forward (into scene)

  scene.add(ship);

  /* ── Speed lines (DOM, managed here) ────────────────────── */
  const speedLineContainer = document.createElement('div');
  speedLineContainer.id    = 'speedLines';
  document.body.appendChild(speedLineContainer);

  function buildSpeedLines(count) {
    speedLineContainer.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const line = document.createElement('div');
      line.className = 'speed-line';

      const angle  = Math.random() * 360;
      const length = 60 + Math.random() * 220;
      const dist   = 80 + Math.random() * 300; // from center in px
      const cx     = window.innerWidth  / 2;
      const cy     = window.innerHeight / 2;

      const rad = (angle * Math.PI) / 180;
      const tx  = cx + Math.cos(rad) * dist;
      const ty  = cy + Math.sin(rad) * dist;

      line.style.cssText = `
        left: ${tx}px;
        top:  ${ty}px;
        width: ${length}px;
        transform: rotate(${angle}deg) translateX(-${length / 2}px);
        opacity: ${0.2 + Math.random() * 0.5};
      `;
      speedLineContainer.appendChild(line);
    }
  }
  buildSpeedLines(60);
  window.addEventListener('resize', () => buildSpeedLines(60));

  /* ── Expose ───────────────────────────────────────────────── */
  Object.assign(window.TF, {
    ship,
    thrustCone,
    thrustOuter,
    thrustLight,
    speedLineContainer,
    buildSpeedLines,
  });

})();
