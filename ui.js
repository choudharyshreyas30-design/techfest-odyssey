/* ════════════════════════════════════════════════════════════
   ui.js — Mouse parallax, hover effects, tooltip, mobile touch
   ════════════════════════════════════════════════════════════ */

'use strict';

(function() {
  const T = window.THREE;
  const { camera, ship, scene } = window.TF;

  /* ── Mouse state ──────────────────────────────────────────── */
  const mouse   = { x: 0, y: 0, nx: 0, ny: 0 }; // nx/ny = normalized -1..1
  const lerpMouse = { x: 0, y: 0 };

  window.TF.mouse     = mouse;
  window.TF.lerpMouse = lerpMouse;

  window.addEventListener('mousemove', e => {
    mouse.x  = e.clientX;
    mouse.y  = e.clientY;
    mouse.nx = (e.clientX / window.innerWidth)  * 2 - 1;
    mouse.ny = (e.clientY / window.innerHeight) * 2 - 1;

    // Update tooltip if visible
    const tt = document.getElementById('tooltip');
    if (tt && tt.classList.contains('show')) {
      tt.style.left = (e.clientX + 16) + 'px';
      tt.style.top  = (e.clientY - 8)  + 'px';
    }
  });

  /* ── Touch → mouse mapping ────────────────────────────────── */
  window.addEventListener('touchmove', e => {
    const t   = e.touches[0];
    mouse.nx  = (t.clientX / window.innerWidth)  * 2 - 1;
    mouse.ny  = (t.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  /* ── Tooltip ──────────────────────────────────────────────── */
  const tooltip = document.createElement('div');
  tooltip.id    = 'tooltip';
  document.body.appendChild(tooltip);

  function showTooltip(text, x, y) {
    tooltip.textContent = text;
    tooltip.style.left  = (x + 16) + 'px';
    tooltip.style.top   = (y - 8)  + 'px';
    tooltip.classList.add('show');
  }

  function hideTooltip() {
    tooltip.classList.remove('show');
  }

  /* ── Event card hover tooltips ────────────────────────────── */
  document.querySelectorAll('.event-card').forEach(card => {
    card.addEventListener('mouseenter', e => {
      const label = card.querySelector('.event-name');
      if (label) showTooltip('Click to learn more → ' + label.textContent, mouse.x, mouse.y);
    });
    card.addEventListener('mouseleave', hideTooltip);
    card.addEventListener('click', () => {
      hideTooltip();
      // Pulse animation on click
      gsap.fromTo(card, { scale: 0.96 }, { scale: 1, duration: 0.25, ease: 'back.out(2)' });
    });
  });

  /* ── Raycaster for 3D hover (satellites, nodes) ───────────── */
  const raycaster = new T.Raycaster();
  const mouseVec  = new T.Vector2();

  function onCanvasMouseMove(e) {
    mouseVec.x = (e.clientX / window.innerWidth)  *  2 - 1;
    mouseVec.y = (e.clientY / window.innerHeight) * -2 + 1;

    raycaster.setFromCamera(mouseVec, camera);
    const hits = raycaster.intersectObjects(scene.children, true);

    if (hits.length > 0) {
      const obj = hits[0].object;
      if (obj.userData.label) {
        document.body.style.cursor = 'pointer';
        showTooltip(obj.userData.label, e.clientX, e.clientY);
        return;
      }
    }
    document.body.style.cursor = 'crosshair';
  }

  document.getElementById('canvas').addEventListener('mousemove', onCanvasMouseMove);

  /* ── CTA button ripple effect ─────────────────────────────── */
  document.querySelectorAll('.cta-primary, .cta-secondary').forEach(btn => {
    btn.addEventListener('click', function(e) {
      const rect   = this.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.style.cssText = `
        position: absolute;
        border-radius: 50%;
        background: rgba(0,245,255,0.35);
        pointer-events: none;
        width: 10px; height: 10px;
        left: ${e.clientX - rect.left - 5}px;
        top:  ${e.clientY - rect.top  - 5}px;
        transform: scale(0);
        transition: transform 0.5s ease, opacity 0.5s;
      `;
      this.style.position = 'relative';
      this.style.overflow = 'hidden';
      this.appendChild(ripple);
      requestAnimationFrame(() => {
        ripple.style.transform = 'scale(35)';
        ripple.style.opacity   = '0';
      });
      setTimeout(() => ripple.remove(), 600);
    });
  });

  /* ── Camera parallax (called each frame by main.js) ──────── */
  function updateMouseParallax(dt) {
    const lerpSpeed = 3 * dt;
    lerpMouse.x += (mouse.nx - lerpMouse.x) * lerpSpeed;
    lerpMouse.y += (mouse.ny - lerpMouse.y) * lerpSpeed;

    // Subtle camera tilt
    camera.rotation.y = lerpMouse.x * -0.04;
    camera.rotation.x = lerpMouse.y * -0.025;

    // Ship subtle tilt following mouse
    if (ship) {
      ship.rotation.z  = lerpMouse.x * -0.1;
      ship.rotation.x += (lerpMouse.y * 0.08 - ship.rotation.x) * lerpSpeed;
    }
  }
  window.TF.updateMouseParallax = updateMouseParallax;

  /* ── Keyboard navigation ──────────────────────────────────── */
  const sections = document.querySelectorAll('.scene-section');
  let activeIdx  = 0;

  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      activeIdx = Math.min(activeIdx + 1, sections.length - 1);
      sections[activeIdx].scrollIntoView({ behavior: 'smooth' });
    }
    if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      activeIdx = Math.max(activeIdx - 1, 0);
      sections[activeIdx].scrollIntoView({ behavior: 'smooth' });
    }
    // Number keys 1-7
    const num = parseInt(e.key, 10);
    if (num >= 1 && num <= sections.length) {
      activeIdx = num - 1;
      sections[activeIdx].scrollIntoView({ behavior: 'smooth' });
    }
  });

  /* ── Scroll section tracker (for keyboard nav sync) ─────── */
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        activeIdx = parseInt(entry.target.dataset.index, 10) || 0;
      }
    });
  }, { threshold: 0.5 });

  sections.forEach(s => sectionObserver.observe(s));

  /* ── Loader animation ─────────────────────────────────────── */
  const statusMessages = [
    'INITIALIZING SYSTEMS...',
    'CALIBRATING THRUSTERS...',
    'LOADING STELLAR MAPS...',
    'SYNCHRONIZING ORBITS...',
    'CHARGING PLASMA CORE...',
    'ALL SYSTEMS NOMINAL.',
  ];

  let loadPct  = 0;
  let msgIdx   = 0;

  const loaderBar     = document.getElementById('loaderBar');
  const loaderStatus  = document.getElementById('loaderStatus');
  const loaderPercent = document.getElementById('loaderPercent');
  const loaderEl      = document.getElementById('loader');

  function stepLoader() {
    if (loadPct >= 100) {
      // Done — hide loader
      loaderStatus.textContent = 'LAUNCH READY';
      setTimeout(() => {
        loaderEl.style.opacity = '0';
        setTimeout(() => {
          loaderEl.style.display = 'none';
          window.TF.loaded = true;
          // Brief camera shake on reveal
          if (window.TF.cameraShake) window.TF.cameraShake(0.15);
        }, 600);
      }, 400);
      return;
    }

    const increment = 8 + Math.random() * 15;
    loadPct = Math.min(loadPct + increment, 100);

    if (loaderBar)     loaderBar.style.width = loadPct + '%';
    if (loaderPercent) loaderPercent.textContent = Math.round(loadPct) + '%';

    if (loadPct > (msgIdx + 1) * (100 / statusMessages.length)) {
      msgIdx = Math.min(msgIdx + 1, statusMessages.length - 1);
      if (loaderStatus) loaderStatus.textContent = statusMessages[msgIdx];
    }

    setTimeout(stepLoader, 120 + Math.random() * 200);
  }

  // Start after a brief delay
  setTimeout(stepLoader, 400);

})();
