/* ════════════════════════════════════════════════════════════
   main.js — Master render loop, per-frame planet animations,
             camera smooth follow, dust/star animation
   ════════════════════════════════════════════════════════════ */

'use strict';

(function() {
  const T = window.THREE;
  const {
    renderer, scene, camera, clock,
    stars, nebula, dust,
    ship, thrustCone, thrustOuter, thrustLight,
    planets, earth, neuralNet, core, coreWire,
    botGroup, aeroGroup, cyberGroup, nexusGroup, finalGroup,
    camTarget, lerpMouse, updateMouseParallax,
    SECTION_Z, CAM_OFFSETS,
  } = window.TF;

  /* ── Camera smooth position ────────────────────────────────── */
  const camPos = {
    x: camera.position.x,
    y: camera.position.y,
    z: camera.position.z,
  };

  /* ── Look-at target (camera looks slightly ahead) ────────── */
  const lookAtVec = new T.Vector3(0, 0, camera.position.z - 20);

  /* ── Per-frame planet-specific animations ──────────────────── */

  // Drones (robotics planet)
  const drones = [];
  if (botGroup) {
    botGroup.children.forEach(child => {
      if (child.userData.orbitS !== undefined && child.geometry instanceof T.OctahedronGeometry) {
        drones.push(child);
      }
    });
  }

  // Asteroid belt objects (aero planet)
  const asteroids = [];
  if (aeroGroup) {
    aeroGroup.children.forEach(child => {
      if (child.userData.orbitS !== undefined && child.geometry instanceof T.DodecahedronGeometry) {
        asteroids.push(child);
      }
    });
  }

  // Code planes (cyber planet)
  const codePlanes = [];
  if (cyberGroup) {
    cyberGroup.children.forEach(child => {
      if (child.userData.floatOffset !== undefined) codePlanes.push(child);
    });
  }

  // Matrix rain lines (cyber planet)
  const rainLines = [];
  if (cyberGroup) {
    cyberGroup.children.forEach(child => {
      if (child.userData.flashOffset !== undefined) rainLines.push(child);
    });
  }

  // Satellites (dock + aero)
  const satellites = [];
  function gatherSats(group) {
    if (!group) return;
    group.children.forEach(child => {
      if (child.userData.speed !== undefined) satellites.push(child);
    });
  }
  gatherSats(window.TF.dockGroup);
  gatherSats(aeroGroup);

  // Neural net nodes (ai)
  const nnNodes = [];
  if (neuralNet) {
    neuralNet.children.forEach(child => {
      if (child.userData.pulseOffset !== undefined) nnNodes.push(child);
    });
  }

  // Nexus rings
  const nexusRings = [];
  if (nexusGroup) {
    nexusGroup.children.forEach(child => {
      if (child.userData.rotAxis) nexusRings.push(child);
    });
  }

  // Final city window dots
  const windowDots = [];
  if (finalGroup) {
    finalGroup.children.forEach(child => {
      if (child.userData.flashOffset !== undefined) windowDots.push(child);
    });
  }

  // Mech arms (robotics)
  const mechArms = [];
  if (botGroup) {
    botGroup.children.forEach(child => {
      if (child.userData.armIndex !== undefined) mechArms.push(child);
    });
  }

  /* ══════════════════════════════════════════════════
     RENDER LOOP
  ══════════════════════════════════════════════════ */
  function animate() {
    requestAnimationFrame(animate);

    const dt    = clock.getDelta();
    const elaps = clock.elapsedTime;

    /* ── Smooth camera follow ───────────────────────────── */
    const lerpSpeed = 1.8;
    camPos.x += (camTarget.x - camPos.x) * lerpSpeed * dt;
    camPos.y += (camTarget.y - camPos.y) * lerpSpeed * dt;
    camPos.z += (camTarget.z - camPos.z) * lerpSpeed * dt;

    camera.position.set(camPos.x, camPos.y, camPos.z);

    // Look slightly ahead of camera position
    const lookZ = camPos.z - 15;
    lookAtVec.set(camPos.x * 0.1, camPos.y * 0.05, lookZ);
    camera.lookAt(lookAtVec);

    /* ── Mouse parallax ─────────────────────────────────── */
    updateMouseParallax(dt);

    /* ── Starfield slow rotation ────────────────────────── */
    if (stars) {
      stars.rotation.y += 0.00004;
      stars.rotation.x += 0.00001;
    }
    if (nebula) {
      nebula.rotation.y += 0.00006;
    }

    /* ── Space dust drift ────────────────────────────────── */
    if (dust) {
      const pos = dust.geometry.attributes.position;
      const vel = dust.userData.vel;
      for (let i = 0; i < pos.count; i++) {
        pos.setX(i, pos.getX(i) + vel[i * 3]);
        pos.setY(i, pos.getY(i) + vel[i * 3 + 1]);
        pos.setZ(i, pos.getZ(i) + vel[i * 3 + 2]);

        // Wrap within bounds
        if (Math.abs(pos.getX(i)) > 30) vel[i * 3] *= -1;
        if (Math.abs(pos.getY(i)) > 20) vel[i * 3 + 1] *= -1;
        if (Math.abs(pos.getZ(i)) > 40) vel[i * 3 + 2] *= -1;
      }
      pos.needsUpdate = true;
    }

    /* ── Planet rotations ───────────────────────────────── */
    planets.forEach(({ planet }) => {
      if (planet && planet.userData.rotSpeed) {
        planet.rotation.y += planet.userData.rotSpeed;
      }
    });

    /* ── Ship hover animation ────────────────────────────── */
    if (ship) {
      ship.position.y = Math.sin(elaps * 0.7) * 0.18;
      ship.rotation.z = Math.sin(elaps * 0.4) * 0.04 + (window.TF.lerpMouse ? window.TF.lerpMouse.x * -0.1 : 0);

      // Thruster pulse
      if (thrustCone) thrustCone.material.opacity = 0.6 + Math.sin(elaps * 6) * 0.2;
      if (thrustLight) thrustLight.intensity        = 2 + Math.sin(elaps * 5) * 0.8;
    }

    /* ── Satellites orbit ───────────────────────────────── */
    satellites.forEach(sat => {
      sat.rotation.y += sat.userData.speed;
    });

    /* ── Drones orbit (robotics) ─────────────────────────── */
    drones.forEach(drone => {
      drone.userData.phase = (drone.userData.phase || 0) + drone.userData.orbitS;
      drone.position.x = Math.cos(drone.userData.phase) * drone.userData.orbitR;
      drone.position.z = Math.sin(drone.userData.phase) * drone.userData.orbitR;
      drone.position.y = drone.userData.orbitY + Math.sin(elaps * 2 + drone.userData.phase) * 0.5;
      drone.rotation.y += 0.03;
    });

    /* ── Mech arm sway (robotics) ───────────────────────── */
    mechArms.forEach((arm, i) => {
      const sway = Math.sin(elaps * 0.8 + i * 1.5) * 0.12;
      arm.rotation.z = sway;
      arm.rotation.x = Math.cos(elaps * 0.6 + i) * 0.08;
    });

    /* ── Neural net node pulse (AI) ─────────────────────── */
    nnNodes.forEach(node => {
      const s = 0.85 + 0.35 * Math.abs(Math.sin(elaps * 2 + node.userData.pulseOffset));
      node.scale.setScalar(s);
      node.material.opacity = 0.5 + 0.5 * Math.abs(Math.sin(elaps * 1.5 + node.userData.pulseOffset));
    });

    /* ── Asteroids orbit (aero) ──────────────────────────── */
    asteroids.forEach(ast => {
      ast.userData.phase = (ast.userData.phase || 0) + ast.userData.orbitS;
      ast.position.x = Math.cos(ast.userData.phase) * ast.userData.orbitR;
      ast.position.z = Math.sin(ast.userData.phase) * ast.userData.orbitR;
      ast.rotation.y += 0.01;
      ast.rotation.x += 0.007;
    });

    /* ── Code planes orbit (cyber) ───────────────────────── */
    codePlanes.forEach(plane => {
      plane.userData.phase = (plane.userData.phase || 0) + plane.userData.orbitS;
      plane.position.x = Math.cos(plane.userData.phase) * plane.userData.orbitR;
      plane.position.z = Math.sin(plane.userData.phase) * plane.userData.orbitR;
      // Floating bob
      plane.position.y += Math.sin(elaps * 1.2 + plane.userData.floatOffset) * 0.003;
      // Face camera
      plane.lookAt(camera.position);
    });

    /* ── Matrix rain opacity flash ───────────────────────── */
    rainLines.forEach(line => {
      line.material.opacity = 0.04 + 0.08 * Math.abs(Math.sin(elaps * 3 + line.userData.flashOffset));
    });

    /* ── Nexus core pulse ────────────────────────────────── */
    if (core) {
      const pulse = 1 + 0.08 * Math.sin(elaps * 3);
      core.scale.setScalar(pulse);
      if (core.material) core.material.emissiveIntensity = 0.8 + 0.4 * Math.sin(elaps * 4);
    }
    if (coreWire) {
      coreWire.rotation.y += 0.008;
      coreWire.rotation.x += 0.004;
    }

    /* ── Nexus orbit rings ───────────────────────────────── */
    nexusRings.forEach(ring => {
      ring.rotateOnAxis(ring.userData.rotAxis, ring.userData.rotSpeed);
    });

    /* ── Final city window flicker ──────────────────────── */
    windowDots.forEach(dot => {
      const flicker = Math.abs(Math.sin(elaps * 4 + dot.userData.flashOffset));
      dot.material.opacity = 0.3 + 0.7 * flicker;
    });

    /* ── Key light slow orbit ───────────────────────────── */
    if (window.TF.keyLight) {
      window.TF.keyLight.position.x = Math.cos(elaps * 0.15) * 15;
      window.TF.keyLight.position.z = Math.sin(elaps * 0.15) * 15;
    }

    /* ── Render ─────────────────────────────────────────── */
    renderer.render(scene, camera);
  }

  /* ── Wait for UI loader to finish (or just start) ─────────── */
  function startWhenReady() {
    animate();
  }

  // Start immediately; loader is CSS overlay
  startWhenReady();

})();
