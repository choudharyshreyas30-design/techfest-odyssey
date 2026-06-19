/* ════════════════════════════════════════════════════════════
   planets.js — Procedural planet + orbital object generation
   ════════════════════════════════════════════════════════════ */

'use strict';

(function() {
  const { scene, THREE: _THREE } = window;
  const T = window.THREE; // shorthand

  /* ── Helper: build a sphere with noise-like surface ──────── */
  function makePlanet({ radius = 6, color = 0x3366ff, emissive = 0x000000,
                         emissiveIntensity = 0, roughness = 0.8, metalness = 0.1,
                         wireframe = false, glow = null }) {
    const geo = new T.SphereGeometry(radius, 64, 64);
    // Perturb vertices for rough terrain feel
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(pos, i).normalize();
      const noise = 0.04 * (
        Math.sin(v.x * 8 + 1.3) * Math.cos(v.y * 7) +
        Math.sin(v.z * 9 - 0.7) * Math.cos(v.x * 6) +
        Math.sin(v.y * 5 + v.z * 4)
      );
      v.multiplyScalar(radius + noise * radius);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();

    const mat = new T.MeshStandardMaterial({
      color,
      emissive,
      emissiveIntensity,
      roughness,
      metalness,
      wireframe,
    });

    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Atmospheric glow shell
    if (glow) {
      const glowGeo = new T.SphereGeometry(radius * 1.12, 32, 32);
      const glowMat = new T.MeshBasicMaterial({
        color: glow,
        side: T.BackSide,
        transparent: true,
        opacity: 0.18,
        blending: T.AdditiveBlending,
        depthWrite: false,
      });
      const glowMesh = new T.Mesh(glowGeo, glowMat);
      mesh.add(glowMesh);
      mesh.userData.glowMesh = glowMesh;
    }

    return mesh;
  }

  /* ── Helper: build orbit ring ─────────────────────────────── */
  function makeOrbitRing(radius, color = 0x00f5ff) {
    const geo = new T.TorusGeometry(radius, 0.05, 4, 128);
    const mat = new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.2,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new T.Mesh(geo, mat);
    ring.rotation.x = Math.PI / 2;
    return ring;
  }

  /* ── Helper: point light halo around planet ───────────────── */
  function makePlanetLight(color, intensity = 1.5, distance = 40) {
    return new T.PointLight(color, intensity, distance);
  }

  /* ── Helper: procedural ring system (Saturn-style) ───────── */
  function makeRings(innerR, outerR, color = 0xaaaaaa) {
    const geo = new T.RingGeometry(innerR, outerR, 128);
    // make rings look translucent
    const mat = new T.MeshBasicMaterial({
      color,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.35,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.rotation.x = Math.PI / 2.5;
    return mesh;
  }

  /* ── Helper: particle cloud around a planet ──────────────── */
  function makeParticleCloud(count, spread, color, size = 0.1) {
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.acos(2 * Math.random() - 1);
      const r     = spread * (0.5 + Math.random() * 0.5);
      pos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
    }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const mat = new T.PointsMaterial({
      size,
      color,
      transparent: true,
      opacity: 0.7,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    return new T.Points(geo, mat);
  }

  /* ── Helper: orbiting satellite ───────────────────────────── */
  function makeSatellite(orbitRadius, speed, color = 0x00f5ff) {
    const pivot = new T.Object3D();
    pivot.rotation.x = (Math.random() - 0.5) * 0.8;
    pivot.rotation.z = (Math.random() - 0.5) * 0.4;

    const geo = new T.BoxGeometry(0.18, 0.06, 0.3);
    const mat = new T.MeshStandardMaterial({ color: 0x888899, metalness: 0.9, roughness: 0.2 });
    const body = new T.Mesh(geo, mat);

    // Solar panels
    const panelGeo = new T.PlaneGeometry(0.35, 0.12);
    const panelMat = new T.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.5 });
    const panelL   = new T.Mesh(panelGeo, panelMat);
    const panelR   = new T.Mesh(panelGeo, panelMat);
    panelL.position.x = -0.28;
    panelR.position.x =  0.28;
    body.add(panelL, panelR);

    body.position.x = orbitRadius;
    pivot.add(body);

    pivot.userData.speed  = speed;
    pivot.userData.body   = body;
    return pivot;
  }

  /* ── Helper: floating code text plane (cyber planet) ─────── */
  function makeCodePlane(x, y, z) {
    const canvas = document.createElement('canvas');
    canvas.width  = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'transparent';
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = '#22d3a4';
    ctx.font = '10px monospace';

    const snippets = [
      'if (future) solve();',
      'while(alive) { hack(); }',
      'const AI = new Mind();',
      '01100110 01110101',
      'sudo make future',
      'git commit -m "launch"',
      'import universe from "∞"',
      'def explore(): pass',
    ];
    ctx.fillText(snippets[Math.floor(Math.random() * snippets.length)], 8, 38);

    const tex = new T.CanvasTexture(canvas);
    const geo = new T.PlaneGeometry(2.2, 0.55);
    const mat = new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.75,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.userData.floatOffset = Math.random() * Math.PI * 2;
    return mesh;
  }

  /* ── Helper: neural network node cluster (AI planet) ─────── */
  function makeNeuralNet(count, spread) {
    const group = new T.Group();

    // Nodes
    const nodeGeo = new T.SphereGeometry(0.1, 8, 8);
    const nodeMat = new T.MeshBasicMaterial({ color: 0x00f5ff, blending: T.AdditiveBlending });
    const positions = [];

    for (let i = 0; i < count; i++) {
      const mesh = new T.Mesh(nodeGeo, nodeMat);
      const x = (Math.random() - 0.5) * spread;
      const y = (Math.random() - 0.5) * spread * 0.6;
      const z = (Math.random() - 0.5) * spread;
      mesh.position.set(x, y, z);
      mesh.userData.pulseOffset = Math.random() * Math.PI * 2;
      positions.push(new T.Vector3(x, y, z));
      group.add(mesh);
    }

    // Connections (edges)
    const lineMat = new T.LineBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.15,
      blending: T.AdditiveBlending,
    });
    const maxEdges = count * 2;
    let edgeCount  = 0;
    for (let i = 0; i < count && edgeCount < maxEdges; i++) {
      for (let j = i + 1; j < count && edgeCount < maxEdges; j++) {
        if (positions[i].distanceTo(positions[j]) < spread * 0.45) {
          const lineGeo = new T.BufferGeometry().setFromPoints([positions[i], positions[j]]);
          group.add(new T.Line(lineGeo, lineMat));
          edgeCount++;
        }
      }
    }

    return group;
  }

  /* ── Helper: mechanical arm (robotics) ───────────────────── */
  function makeMechArm() {
    const group = new T.Group();
    const mat   = new T.MeshStandardMaterial({ color: 0xcc7733, metalness: 0.85, roughness: 0.2 });

    // Base
    const base = new T.Mesh(new T.CylinderGeometry(0.4, 0.5, 0.3, 8), mat);
    group.add(base);

    // Segment 1
    const seg1 = new T.Mesh(new T.CylinderGeometry(0.12, 0.15, 1.4, 8), mat);
    seg1.position.y = 0.85;
    seg1.rotation.z = 0.3;
    group.add(seg1);

    // Joint
    const joint = new T.Mesh(new T.SphereGeometry(0.18, 8, 8), mat);
    joint.position.set(Math.sin(0.3) * 0.7, 1.6, 0);
    group.add(joint);

    // Segment 2
    const seg2 = new T.Mesh(new T.CylinderGeometry(0.09, 0.12, 1.0, 8), mat);
    seg2.position.set(Math.sin(0.3) * 1.2, 2.0, 0);
    seg2.rotation.z = -0.5;
    group.add(seg2);

    // Claw
    const clawMat = new T.MeshStandardMaterial({ color: 0xeeeeee, metalness: 1, roughness: 0 });
    [-0.12, 0.12].forEach(off => {
      const c = new T.Mesh(new T.BoxGeometry(0.06, 0.25, 0.06), clawMat);
      c.position.set(Math.sin(0.3) * 1.7 + off, 2.5, 0);
      group.add(c);
    });

    return group;
  }

  /* ════════════════════════════════════════════════
     BUILD ALL PLANET GROUPS
     Each planet is placed along the Z-axis camera path
  ════════════════════════════════════════════════ */

  const planets = [];

  // ── 0: SPACE DOCK (Earth + Station) ──────────────────────── //
  const dockGroup = new T.Group();
  dockGroup.position.set(8, -2, 0);

  // Earth
  const earth = makePlanet({
    radius: 4.5,
    color: 0x1a4a8a,
    emissive: 0x0a1530,
    emissiveIntensity: 0.3,
    roughness: 0.6,
    metalness: 0.0,
    glow: 0x3399ff,
  });
  earth.userData.rotSpeed = 0.0012;
  dockGroup.add(earth);

  // Ocean layer (slightly larger, partial)
  const oceanGeo = new T.SphereGeometry(4.52, 32, 32);
  const oceanMat = new T.MeshStandardMaterial({
    color: 0x0066cc,
    transparent: true,
    opacity: 0.3,
    metalness: 0.9,
    roughness: 0.1,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  earth.add(new T.Mesh(oceanGeo, oceanMat));

  // Orbit ring
  dockGroup.add(makeOrbitRing(7, 0x00f5ff));

  // Satellites
  for (let i = 0; i < 3; i++) {
    const sat = makeSatellite(7, 0.008 + i * 0.003, 0x00f5ff);
    sat.rotation.y = (i / 3) * Math.PI * 2;
    dockGroup.add(sat);
  }

  const dockLight = makePlanetLight(0x3399ff, 1.2, 50);
  dockGroup.add(dockLight);

  window.TF.scene.add(dockGroup);
  planets.push({ group: dockGroup, planet: earth, z: 0 });

  // ── 1: AI PLANET ─────────────────────────────────────────── //
  const aiGroup = new T.Group();
  aiGroup.position.set(-7, 1, -60);

  const aiPlanet = makePlanet({
    radius: 5,
    color: 0x001133,
    emissive: 0x002244,
    emissiveIntensity: 0.5,
    roughness: 0.9,
    metalness: 0.3,
    glow: 0x00f5ff,
  });
  aiPlanet.userData.rotSpeed = 0.0008;
  aiGroup.add(aiPlanet);

  // Circuit-like wireframe overlay
  const circuitGeo = new T.IcosahedronGeometry(5.2, 3);
  const circuitMat = new T.MeshBasicMaterial({
    color: 0x00f5ff,
    wireframe: true,
    transparent: true,
    opacity: 0.06,
    blending: T.AdditiveBlending,
  });
  aiGroup.add(new T.Mesh(circuitGeo, circuitMat));

  // Neural network cloud
  const neuralNet = makeNeuralNet(35, 14);
  aiGroup.add(neuralNet);

  // Particle cloud
  aiGroup.add(makeParticleCloud(300, 12, 0x00f5ff, 0.12));

  const aiLight = makePlanetLight(0x00f5ff, 1.5, 55);
  aiGroup.add(aiLight);

  window.TF.scene.add(aiGroup);
  planets.push({ group: aiGroup, planet: aiPlanet, z: -60 });

  // ── 2: ROBOTICS PLANET ───────────────────────────────────── //
  const botGroup = new T.Group();
  botGroup.position.set(7, -1, -120);

  const botPlanet = makePlanet({
    radius: 5.5,
    color: 0x2a1500,
    emissive: 0x3d2000,
    emissiveIntensity: 0.4,
    roughness: 0.3,
    metalness: 0.8,
    glow: 0xf97316,
  });
  botPlanet.userData.rotSpeed = 0.001;
  botGroup.add(botPlanet);

  // Mechanical ring (hexagonal)
  const hexRingGeo = new T.TorusGeometry(7.5, 0.12, 6, 60);
  const hexRingMat = new T.MeshStandardMaterial({ color: 0xf97316, metalness: 1, roughness: 0.1 });
  const hexRing    = new T.Mesh(hexRingGeo, hexRingMat);
  hexRing.rotation.x = 0.5;
  botGroup.add(hexRing);

  // Mech arms around planet
  for (let i = 0; i < 4; i++) {
    const arm = makeMechArm();
    arm.scale.setScalar(0.65);
    const angle = (i / 4) * Math.PI * 2;
    arm.position.set(Math.cos(angle) * 6.5, Math.sin(angle) * 2, Math.sin(angle) * 6.5);
    arm.rotation.y = -angle;
    arm.userData.armIndex = i;
    botGroup.add(arm);
  }

  // Drones (small octahedrons flying around)
  for (let i = 0; i < 8; i++) {
    const droneGeo = new T.OctahedronGeometry(0.2);
    const droneMat = new T.MeshStandardMaterial({ color: 0xf97316, metalness: 0.8, roughness: 0.2, emissive: 0xf97316, emissiveIntensity: 0.4 });
    const drone = new T.Mesh(droneGeo, droneMat);
    drone.userData.orbitR = 7.5 + Math.random() * 2;
    drone.userData.orbitS = (0.008 + Math.random() * 0.01) * (Math.random() > 0.5 ? 1 : -1);
    drone.userData.orbitY = (Math.random() - 0.5) * 4;
    drone.userData.phase  = Math.random() * Math.PI * 2;
    botGroup.add(drone);
  }

  botGroup.add(makeParticleCloud(200, 10, 0xf97316, 0.1));

  const botLight = makePlanetLight(0xf97316, 1.5, 60);
  botGroup.add(botLight);

  window.TF.scene.add(botGroup);
  planets.push({ group: botGroup, planet: botPlanet, z: -120 });

  // ── 3: AEROSPACE PLANET ──────────────────────────────────── //
  const aeroGroup = new T.Group();
  aeroGroup.position.set(-8, 2, -180);

  const aeroPlanet = makePlanet({
    radius: 6,
    color: 0x1a0033,
    emissive: 0x220044,
    emissiveIntensity: 0.5,
    roughness: 0.7,
    metalness: 0.2,
    glow: 0xa855f7,
  });
  aeroPlanet.userData.rotSpeed = 0.0006;
  aeroGroup.add(aeroPlanet);

  // Asteroid belt
  const asteroidCount = 80;
  for (let i = 0; i < asteroidCount; i++) {
    const size    = 0.05 + Math.random() * 0.2;
    const astGeo  = new T.DodecahedronGeometry(size, 0);
    const astMat  = new T.MeshStandardMaterial({ color: 0x888880, metalness: 0.3, roughness: 0.9 });
    const ast     = new T.Mesh(astGeo, astMat);
    const angle   = (i / asteroidCount) * Math.PI * 2;
    const r       = 10 + Math.random() * 3;
    ast.position.set(Math.cos(angle) * r, (Math.random() - 0.5) * 2, Math.sin(angle) * r);
    ast.userData.orbitS = 0.002 + Math.random() * 0.003;
    ast.userData.orbitR = r;
    ast.userData.phase  = angle;
    aeroGroup.add(ast);
  }

  // Saturn-like rings
  aeroGroup.add(makeRings(8.5, 12, 0xa855f7));

  // Orbiting satellites
  for (let i = 0; i < 3; i++) {
    const sat = makeSatellite(8, 0.006 + i * 0.002, 0xa855f7);
    sat.rotation.y = (i / 3) * Math.PI * 2;
    aeroGroup.add(sat);
  }

  // Small rocket
  const rocketGroup = new T.Group();
  const rocketBody  = new T.Mesh(
    new T.CylinderGeometry(0.15, 0.25, 1.2, 8),
    new T.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.7, roughness: 0.3 })
  );
  const noseCone    = new T.Mesh(
    new T.ConeGeometry(0.15, 0.5, 8),
    new T.MeshStandardMaterial({ color: 0xa855f7, metalness: 0.8, roughness: 0.2 })
  );
  noseCone.position.y = 0.85;
  rocketBody.add(noseCone);
  rocketGroup.add(rocketBody);
  rocketGroup.position.set(9, 3, 3);
  rocketGroup.userData.orbitR = 9;
  rocketGroup.userData.orbitS = 0.004;
  rocketGroup.userData.phase  = 1.0;
  aeroGroup.add(rocketGroup);

  aeroGroup.add(makeParticleCloud(250, 11, 0xa855f7, 0.1));

  const aeroLight = makePlanetLight(0xa855f7, 1.5, 60);
  aeroGroup.add(aeroLight);

  window.TF.scene.add(aeroGroup);
  planets.push({ group: aeroGroup, planet: aeroPlanet, z: -180 });

  // ── 4: CYBER PLANET ──────────────────────────────────────── //
  const cyberGroup = new T.Group();
  cyberGroup.position.set(7, -2, -240);

  const cyberPlanet = makePlanet({
    radius: 5,
    color: 0x001a12,
    emissive: 0x002a1c,
    emissiveIntensity: 0.6,
    roughness: 0.8,
    metalness: 0.5,
    glow: 0x22d3a4,
  });
  cyberPlanet.userData.rotSpeed = 0.0015;
  cyberGroup.add(cyberPlanet);

  // Grid overlay
  const gridGeo = new T.SphereGeometry(5.3, 18, 18);
  const gridMat = new T.MeshBasicMaterial({
    color: 0x22d3a4,
    wireframe: true,
    transparent: true,
    opacity: 0.08,
    blending: THREE.AdditiveBlending,
  });
  cyberGroup.add(new T.Mesh(gridGeo, gridMat));

  // Floating code planes
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const r     = 8 + Math.random() * 3;
    const plane = makeCodePlane(
      Math.cos(angle) * r,
      (Math.random() - 0.5) * 6,
      Math.sin(angle) * r
    );
    plane.userData.orbitS = 0.003 + Math.random() * 0.002;
    plane.userData.orbitR = r;
    plane.userData.phase  = angle;
    cyberGroup.add(plane);
  }

  // Matrix rain columns (vertical lines)
  for (let i = 0; i < 15; i++) {
    const lineGeo = new T.BufferGeometry();
    const pts = [
      new T.Vector3((Math.random() - 0.5) * 18, 8, (Math.random() - 0.5) * 18),
      new T.Vector3((Math.random() - 0.5) * 18, -8, (Math.random() - 0.5) * 18),
    ];
    lineGeo.setFromPoints(pts);
    const lineMat = new T.LineBasicMaterial({
      color: 0x22d3a4, transparent: true, opacity: 0.1,
      blending: T.AdditiveBlending,
    });
    const line = new T.Line(lineGeo, lineMat);
    line.userData.flashOffset = Math.random() * Math.PI * 2;
    cyberGroup.add(line);
  }

  cyberGroup.add(makeParticleCloud(300, 11, 0x22d3a4, 0.12));

  const cyberLight = makePlanetLight(0x22d3a4, 1.5, 55);
  cyberGroup.add(cyberLight);

  window.TF.scene.add(cyberGroup);
  planets.push({ group: cyberGroup, planet: cyberPlanet, z: -240 });

  // ── 5: INNOVATION NEXUS ──────────────────────────────────── //
  const nexusGroup = new T.Group();
  nexusGroup.position.set(0, 0, -300);

  // Energy core (pulsing dodecahedron)
  const coreGeo = new T.DodecahedronGeometry(3, 1);
  const coreMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x00f5ff,
    emissiveIntensity: 1,
    roughness: 0,
    metalness: 1,
    wireframe: false,
  });
  const core = new T.Mesh(coreGeo, coreMat);
  core.userData.isCoreGeo = true;
  nexusGroup.add(core);

  // Wireframe overlay on core
  const coreWire = new T.Mesh(
    new T.DodecahedronGeometry(3.05, 1),
    new T.MeshBasicMaterial({ color: 0xa855f7, wireframe: true, transparent: true, opacity: 0.5, blending: T.AdditiveBlending })
  );
  nexusGroup.add(coreWire);

  // Orbiting rings in three planes
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((axis, i) => {
    const ring = makeOrbitRing(6 + i * 1.5, [0x00f5ff, 0xa855f7, 0xf97316][i]);
    ring.rotation.set(axis[0] * Math.PI / 2, axis[1] * Math.PI / 2, axis[2] * Math.PI / 2);
    ring.userData.rotAxis  = new T.Vector3(...axis);
    ring.userData.rotSpeed = 0.003 + i * 0.002;
    nexusGroup.add(ring);
  });

  // Light beams from planets converging
  const beamColors = [0x00f5ff, 0xf97316, 0xa855f7, 0x22d3a4];
  beamColors.forEach((col, i) => {
    const angle   = (i / 4) * Math.PI * 2;
    const lineGeo = new T.BufferGeometry().setFromPoints([
      new T.Vector3(Math.cos(angle) * 20, Math.sin(angle) * 8, 0),
      new T.Vector3(0, 0, 0),
    ]);
    const lineMat = new T.LineBasicMaterial({ color: col, transparent: true, opacity: 0.3, blending: T.AdditiveBlending });
    nexusGroup.add(new T.Line(lineGeo, lineMat));
  });

  nexusGroup.add(makeParticleCloud(600, 18, 0x00f5ff, 0.14));

  const nexusLight = new T.PointLight(0xffffff, 3, 80);
  nexusGroup.add(nexusLight);

  window.TF.scene.add(nexusGroup);
  planets.push({ group: nexusGroup, planet: core, z: -300 });

  // ── 6: FINAL DESTINATION (Techfest City) ─────────────────── //
  const finalGroup = new T.Group();
  finalGroup.position.set(0, -3, -370);

  // Giant ringed planet (the "city")
  const finalPlanet = makePlanet({
    radius: 7,
    color: 0x0a0020,
    emissive: 0x110033,
    emissiveIntensity: 0.8,
    roughness: 0.8,
    metalness: 0.1,
    glow: 0x7c3aed,
  });
  finalPlanet.userData.rotSpeed = 0.0005;
  finalGroup.add(finalPlanet);

  // City towers on surface (cylinders + box tops)
  const towerMat = new T.MeshStandardMaterial({ color: 0x220055, emissive: 0x440088, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.2 });
  const windowMat = new T.MeshBasicMaterial({ color: 0x00f5ff, blending: T.AdditiveBlending });

  for (let i = 0; i < 24; i++) {
    const theta = (i / 24) * Math.PI * 2;
    const phi   = Math.PI / 2 + (Math.random() - 0.5) * 0.4; // equatorial band
    const r     = 7.3;
    const base  = new T.Vector3(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi)
    );
    const h = 0.5 + Math.random() * 1.2;
    const tower = new T.Mesh(new T.CylinderGeometry(0.06, 0.1, h, 6), towerMat);
    tower.position.copy(base);
    tower.lookAt(new T.Vector3(0, 0, 0));
    tower.rotateX(Math.PI / 2);
    finalGroup.add(tower);

    // Window glow dot on top
    const dot = new T.Mesh(new T.SphereGeometry(0.06, 4, 4), windowMat);
    const topPos = base.clone().normalize().multiplyScalar(r + h);
    dot.position.copy(topPos);
    dot.userData.flashOffset = Math.random() * Math.PI * 2;
    finalGroup.add(dot);
  }

  // Multi-layer rings
  finalGroup.add(makeRings(9.5, 13, 0x7c3aed));
  finalGroup.add(makeRings(14, 16.5, 0x00f5ff));

  // Grand orbit ring
  finalGroup.add(makeOrbitRing(11, 0xffd700));

  // Celebration particles
  finalGroup.add(makeParticleCloud(800, 22, 0x7c3aed, 0.15));
  finalGroup.add(makeParticleCloud(400, 14, 0xffd700, 0.1));

  const finalLight1 = new T.PointLight(0x7c3aed, 2.5, 80);
  const finalLight2 = new T.PointLight(0x00f5ff, 1.5, 60);
  finalLight2.position.set(10, 10, 0);
  finalGroup.add(finalLight1, finalLight2);

  window.TF.scene.add(finalGroup);
  planets.push({ group: finalGroup, planet: finalPlanet, z: -370 });

  /* ── Expose planet data ─────────────────────────────────── */
  window.TF.planets    = planets;
  window.TF.dockGroup  = dockGroup;
  window.TF.earth      = earth;
  window.TF.aiGroup    = aiGroup;
  window.TF.neuralNet  = neuralNet;
  window.TF.botGroup   = botGroup;
  window.TF.aeroGroup  = aeroGroup;
  window.TF.cyberGroup = cyberGroup;
  window.TF.nexusGroup = nexusGroup;
  window.TF.core       = core;
  window.TF.coreWire   = coreWire;
  window.TF.finalGroup = finalGroup;

})();
