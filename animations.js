/* ════════════════════════════════════════════════════════════
   animations.js — GSAP ScrollTrigger camera path + planet FX
   ════════════════════════════════════════════════════════════ */

'use strict';

(function() {
  const T    = window.THREE;
  const { camera, scene, ship, thrustCone, thrustOuter, thrustLight,
          speedLineContainer, planets, core, coreWire } = window.TF;

  /* ── Register GSAP plugins ────────────────────────────────── */
  gsap.registerPlugin(ScrollTrigger);

  /* ── Section Z positions (must match planet z in planets.js) */
  const SECTION_Z = [18, -60, -120, -180, -240, -300, -370];
  // Camera offsets relative to each planet center
  const CAM_OFFSETS = [
    { x:  0, y:  2, z: 18  },   // Dock     — looking at earth
    { x: -4, y:  1, z: -47 },   // AI       — slightly left
    { x:  4, y: -1, z: -107 },  // Robotics — slightly right
    { x: -4, y:  2, z: -165 },  // Aero
    { x:  4, y: -1, z: -226 },  // Cyber
    { x:  0, y:  0, z: -285 },  // Nexus
    { x:  0, y: -2, z: -352 },  // Final
  ];

  /* ── Camera follow target (lerped each frame) ─────────────── */
  const camTarget = { x: CAM_OFFSETS[0].x, y: CAM_OFFSETS[0].y, z: CAM_OFFSETS[0].z };
  window.TF.camTarget = camTarget;

  let currentSection = 0;
  window.TF.currentSection = 0;

  /* ── Build per-section ScrollTriggers ─────────────────────── */
  const sections = document.querySelectorAll('.scene-section');

  sections.forEach((sec, i) => {
    ScrollTrigger.create({
      trigger: sec,
      start: 'top center',
      end: 'bottom center',
      onEnter: () => enterSection(i),
      onEnterBack: () => enterSection(i),
    });
  });

  function enterSection(i) {
    if (currentSection === i) return;
    currentSection = i;
    window.TF.currentSection = i;

    const target = CAM_OFFSETS[i];

    // Animate camera position
    gsap.to(camTarget, {
      x: target.x,
      y: target.y,
      z: target.z,
      duration: 2.2,
      ease: 'power3.inOut',
    });

    updateHUD(i);
    updateNavDots(i);
    updateSpeed(i);
    animateSectionContent(i);
  }

  /* ── Scroll-driven camera Z interpolation ─────────────────── */
  ScrollTrigger.create({
    trigger: '#scrollContainer',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: self => {
      const p      = self.progress;
      const totalZ = Math.abs(SECTION_Z[SECTION_Z.length - 1]) + Math.abs(SECTION_Z[0]);
      const zPos   = SECTION_Z[0] - p * totalZ;

      // Drive camera Z via camTarget z (blended with per-section offset)
      // This is handled in main.js render loop — progress is stored here
      window.TF.scrollProgress = p;

      // Speed lines intensity
      const speed = Math.abs(self.getVelocity()) / 1000;
      gsap.to(speedLineContainer, { opacity: Math.min(speed * 0.8, 0.85), duration: 0.3 });

      // Thrust glow scales with scroll speed
      const tScale = 1 + speed * 0.8;
      gsap.to(thrustCone.scale, { x: tScale, y: tScale, z: tScale * 1.3, duration: 0.3 });
      gsap.to(thrustOuter.scale, { x: tScale * 0.8, y: tScale * 0.8, z: tScale * 1.5, duration: 0.3 });

      // HUD velocity
      document.getElementById('hudSpeed').textContent =
        (speed * 12).toFixed(1) + ' ';

      // HUD coordinates
      document.getElementById('hudCoords').textContent =
        `X:${(camera.position.x).toFixed(2)} Z:${(camera.position.z).toFixed(1)}`;

      // Progress bar
      document.getElementById('hudProgress').style.width = (p * 100) + '%';
    }
  });

  /* ── Section content fade-in observer ───────────────────────── */
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
      } else {
        entry.target.classList.remove('in-view');
      }
    });
  }, { threshold: 0.2 });

  document.querySelectorAll('.section-content').forEach(el => observer.observe(el));

  /* ── Animate section entrance ─────────────────────────────── */
  function animateSectionContent(i) {
    const sec     = sections[i];
    const content = sec.querySelector('.section-content');
    if (!content) return;

    gsap.fromTo(content.querySelectorAll('.event-card, .stat-card'),
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, stagger: 0.08, duration: 0.5, ease: 'power2.out', delay: 0.3 }
    );
  }

  /* ── Counter animation (Section 5 — Nexus) ───────────────── */
  ScrollTrigger.create({
    trigger: '#sec-nexus',
    start: 'top center',
    once: true,
    onEnter: () => animateCounters(),
  });

  function animateCounters() {
    document.querySelectorAll('.stat-number').forEach(el => {
      const target = parseInt(el.dataset.target, 10);
      const obj    = { val: 0 };
      gsap.to(obj, {
        val: target,
        duration: 2,
        ease: 'power2.out',
        onUpdate() {
          el.textContent = Math.round(obj.val).toLocaleString() + (target >= 10000 ? '+' : '');
        },
      });
    });
  }

  /* ── Celebration particles on final section ───────────────── */
  ScrollTrigger.create({
    trigger: '#sec-final',
    start: 'top center',
    once: true,
    onEnter: () => triggerCelebration(),
  });

  function triggerCelebration() {
    const colors = ['#00f5ff', '#a855f7', '#f97316', '#ffd700', '#22d3a4', '#ffffff'];
    const count  = 60;

    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const el = document.createElement('div');
        el.className = 'celebration-particle';
        const size   = 4 + Math.random() * 8;
        el.style.cssText = `
          width: ${size}px;
          height: ${size}px;
          left: ${Math.random() * 100}vw;
          top: -10px;
          background: ${colors[Math.floor(Math.random() * colors.length)]};
          animation-duration: ${1.5 + Math.random() * 2}s;
          animation-delay: ${Math.random() * 0.5}s;
        `;
        document.body.appendChild(el);
        el.addEventListener('animationend', () => el.remove());
      }, i * 60);
    }
  }

  /* ── Launch button countdown ──────────────────────────────── */
  const btnLaunch = document.getElementById('btnLaunch');
  if (btnLaunch) {
    btnLaunch.addEventListener('click', () => {
      triggerLaunchCountdown();
    });
  }

  function triggerLaunchCountdown() {
    // Create overlay
    const overlay = document.createElement('div');
    overlay.id    = 'countdownOverlay';
    overlay.className = 'active';

    const numEl   = document.createElement('div');
    numEl.className = 'countdown-number';

    const labelEl = document.createElement('div');
    labelEl.className = 'countdown-label';
    labelEl.textContent = 'LAUNCH SEQUENCE INITIATED';

    overlay.appendChild(numEl);
    overlay.appendChild(labelEl);
    document.body.appendChild(overlay);

    const counts = ['3', '2', '1', 'GO'];
    let ci = 0;

    function nextCount() {
      if (ci >= counts.length) {
        // Dismiss and scroll to next section
        gsap.to(overlay, { opacity: 0, duration: 0.5, onComplete: () => overlay.remove() });

        // Scroll to AI section
        setTimeout(() => {
          document.getElementById('sec-ai').scrollIntoView({ behavior: 'smooth' });
        }, 200);

        // Camera shake
        cameraShake(0.6);
        return;
      }

      numEl.textContent = counts[ci];
      numEl.style.animation = 'none';
      void numEl.offsetWidth;
      numEl.style.animation = 'countPulse 0.9s ease-out';

      ci++;
      setTimeout(nextCount, 900);
    }
    nextCount();
  }

  /* ── Camera shake utility ─────────────────────────────────── */
  function cameraShake(intensity = 0.3) {
    const origin = camera.position.clone();
    const dur    = 0.8;
    const steps  = 12;

    for (let i = 0; i < steps; i++) {
      gsap.to(camera.position, {
        x: origin.x + (Math.random() - 0.5) * intensity,
        y: origin.y + (Math.random() - 0.5) * intensity,
        duration: dur / steps,
        delay: i * (dur / steps),
        ease: 'power1.inOut',
      });
    }
    gsap.to(camera.position, {
      x: origin.x,
      y: origin.y,
      duration: 0.2,
      delay: dur,
    });
  }
  window.TF.cameraShake = cameraShake;

  /* ── Nav dot click → smooth scroll ───────────────────────── */
  document.querySelectorAll('.hud-nav-dot').forEach((dot, i) => {
    dot.addEventListener('click', () => {
      const targetSec = sections[i];
      if (targetSec) targetSec.scrollIntoView({ behavior: 'smooth' });
    });
  });

  /* ── HUD update helpers ───────────────────────────────────── */
  const MISSION_NAMES = [
    'SPACE DOCK', 'NEURAL SPHERE', 'MECH FORGE',
    'ORBITAL STATION', 'CIPHER GRID', 'INNOVATION NEXUS', 'FINAL DESTINATION'
  ];

  function updateHUD(i) {
    const el = document.getElementById('hudMission');
    if (el) {
      gsap.fromTo(el, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.4 });
      el.textContent = MISSION_NAMES[i] || '—';
    }
  }

  function updateNavDots(i) {
    document.querySelectorAll('.hud-nav-dot').forEach((d, idx) => {
      d.classList.toggle('active', idx === i);
    });
  }

  function updateSpeed(i) {
    // Simulated inter-planet speed
    const speeds = ['0.0', '12.4', '18.7', '24.1', '31.8', '44.2', '55.0'];
    const el     = document.getElementById('hudSpeed');
    if (el) el.innerHTML = `${speeds[i] || '0.0'} <small>AU/s</small>`;
  }

  /* ── Expose ──────────────────────────────────────────────────*/
  window.TF.enterSection       = enterSection;
  window.TF.triggerCelebration = triggerCelebration;
  window.TF.currentSection     = currentSection;
  window.TF.SECTION_Z          = SECTION_Z;
  window.TF.CAM_OFFSETS        = CAM_OFFSETS;

})();
