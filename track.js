/**
 * @fileoverview Math Race — Animated Racetrack Stage, Parallax Scenery &
 * Confetti Effects.
 */

/** @param {!Object} root */
(function(root) {
'use strict';

const Avatars = root.MathRaceAvatars ||
    (typeof require === 'function' ? require('./avatars.js') : null);

let burstTimer = null;
let stumbleTimer = null;
let confettiRaf = null;
let confettiParticles = [];
let lastAvatarRenderKey = null;
const ephemeralTimers = new Set();

function scheduleEphemeral(fn, ms) {
  const id = setTimeout(() => {
    ephemeralTimers.delete(id);
    fn();
  }, ms);
  ephemeralTimers.add(id);
  return id;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Renders the full track scenery markup inside the given stage container.
 */
function initTrackDOM(stageEl) {
  if (!stageEl) return;
  lastAvatarRenderKey = null;
  stageEl.innerHTML = `
      <div class="track-sky">
        <div class="track-sun"></div>
        <div class="track-clouds" id="track-clouds">
          <span class="cloud c1"></span>
          <span class="cloud c2"></span>
          <span class="cloud c3"></span>
          <span class="cloud c4"></span>
        </div>
        <div class="turbo-speedlines" id="turbo-speedlines" aria-hidden="true">
          <span></span><span></span><span></span><span></span><span></span>
        </div>
      </div>

      <div class="track-hills" id="track-hills" aria-hidden="true"></div>

      <div class="track-fence" id="track-fence" aria-hidden="true">
        <div class="track-trees">
          <span class="tree t1">🌳</span>
          <span class="tree t2">🌲</span>
          <span class="tree t3">🌸</span>
          <span class="tree t4">🌳</span>
          <span class="tree t5">🌻</span>
          <span class="tree t6">🌲</span>
          <span class="tree t7">🌳</span>
        </div>
      </div>

      <div class="track-surface">
        <div class="track-lane-dashes" id="track-dashes"></div>
        <div class="track-start-line" aria-hidden="true"><span>START</span></div>

        <div class="track-milestones" aria-hidden="true">
          <div class="milestone" style="left: 25.25%" data-pct="25"><span class="flag">🚩</span><span>25%</span></div>
          <div class="milestone" style="left: 44.5%" data-pct="50"><span class="flag">🚩</span><span>50%</span></div>
          <div class="milestone" style="left: 63.75%" data-pct="75"><span class="flag">🚩</span><span>75%</span></div>
        </div>

        <div class="finish-arch" id="finish-arch" aria-hidden="true">
          <div class="finish-banner">FINISH</div>
          <div class="finish-post left"></div>
          <div class="finish-post right"></div>
          <div class="finish-checker"></div>
          <div class="finish-ribbon" id="finish-ribbon">
            <span class="ribbon-half left"></span>
            <span class="ribbon-half right"></span>
          </div>
        </div>

        <div class="runner-wrap" id="runner-wrap">
          <div class="rainbow-trail" id="rainbow-trail" aria-hidden="true"></div>
          <div class="runner-dust" id="runner-dust" aria-hidden="true"></div>
          <div class="runner-avatar" id="runner-avatar"></div>
          <div class="runner-popup-layer" id="runner-popup-layer"></div>
        </div>
      </div>

      <canvas class="confetti-canvas" id="confetti-canvas" aria-hidden="true"></canvas>
    `;
}

function updateTrack(opts) {
  if (typeof document === 'undefined') return;
  const stage = document.getElementById('race-stage');
  const runnerWrap = document.getElementById('runner-wrap');
  const runnerAvatar = document.getElementById('runner-avatar');
  const clouds = document.getElementById('track-clouds');
  const hills = document.getElementById('track-hills');
  const dashes = document.getElementById('track-dashes');
  const arch = document.getElementById('finish-arch');
  if (!stage || !runnerWrap || !runnerAvatar) return;

  const pct = clamp(opts.progressRatio || 0, 0, 1);
  const turbo = Boolean(opts.turbo);
  const pose = opts.pose || 'running';

  // Map progress [0..1] onto horizontal track span [6%..83%] (and burst
  // right through the finish ribbon to 88% on victory!).
  const leftPct = opts.won ? 88 : (6 + pct * 77);
  runnerWrap.style.left = `${leftPct.toFixed(2)}%`;

  // Parallax scenery shift proportional to race distance.
  if (clouds)
    clouds.style.transform = `translateX(${(-pct * 90).toFixed(1)}px)`;
  if (hills) hills.style.backgroundPosition = `${(-pct * 260).toFixed(1)}px 0`;
  if (dashes)
    dashes.style.backgroundPosition = `${(-pct * 520).toFixed(1)}px 0`;

  stage.classList.toggle('turbo-mode', turbo);
  stage.classList.toggle('ribbon-broken', Boolean(opts.won));
  if (arch) {
    arch.classList.toggle('near-finish', pct >= 0.78 && !opts.won);
  }

  if (Avatars) {
    const renderKey = JSON.stringify([
      opts.animalId,
      pose,
      turbo,
      opts.colors || {},
      opts.accessories || {},
    ]);
    if (renderKey !== lastAvatarRenderKey || !runnerAvatar.innerHTML) {
      lastAvatarRenderKey = renderKey;
      runnerAvatar.innerHTML = Avatars.renderAvatarSVG(
          opts.animalId,
          opts.colors,
          opts.accessories,
          {pose, turbo, interactive: false, className: 'track-runner-svg'},
      );
    }
  }

  // Highlight passed milestone flags
  const milestones = stage.querySelectorAll('.milestone');
  if (milestones && milestones.forEach) {
    milestones.forEach((m) => {
      const threshold = Number(m.dataset.pct || 0) / 100;
      m.classList.toggle('passed', pct >= threshold);
    });
  }
}

function spawnPopup(text, variant) {
  if (typeof document === 'undefined') return;
  const layer = document.getElementById('runner-popup-layer');
  if (!layer || !layer.appendChild) return;
  const el = document.createElement('div');
  el.className = `track-popup ${variant || 'good'}`;
  el.textContent = text;
  layer.appendChild(el);
  scheduleEphemeral(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 950);
}

function triggerSprintBurst(turbo) {
  if (typeof document === 'undefined') return;
  const wrap = document.getElementById('runner-wrap');
  const dust = document.getElementById('runner-dust');
  if (!wrap) return;
  wrap.classList.remove('is-stumbling');
  wrap.classList.remove('is-bursting');
  // Force reflow safely in real browsers
  void wrap.offsetWidth;
  wrap.classList.add('is-bursting');

  if (dust && dust.appendChild) {
    const count = turbo ? 6 : 3;
    const icons = turbo ? ['✨', '⚡', '🌟', '💨'] : ['💨', '✨'];
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'dust-puff';
      p.textContent = icons[i % icons.length];
      p.style.top = `${20 + Math.random() * 48}%`;
      p.style.animationDelay = `${i * 45}ms`;
      dust.appendChild(p);
      scheduleEphemeral(() => {
        if (p.parentNode) p.parentNode.removeChild(p);
      }, 700);
    }
  }

  if (burstTimer) clearTimeout(burstTimer);
  burstTimer = setTimeout(() => {
    burstTimer = null;
    wrap.classList.remove('is-bursting');
  }, 620);
}

function triggerStumble() {
  if (typeof document === 'undefined') return;
  const wrap = document.getElementById('runner-wrap');
  if (!wrap) return;
  wrap.classList.remove('is-bursting');
  wrap.classList.remove('is-stumbling');
  void wrap.offsetWidth;
  wrap.classList.add('is-stumbling');
  if (stumbleTimer) clearTimeout(stumbleTimer);
  stumbleTimer = setTimeout(() => {
    stumbleTimer = null;
    wrap.classList.remove('is-stumbling');
  }, 650);
}

function startConfetti() {
  if (typeof document === 'undefined') return;
  const canvas = document.getElementById('confetti-canvas');
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = canvas.clientWidth || 800;
  canvas.height = canvas.clientHeight || 280;

  const palette = [
    '#ff4d5a', '#ffd43b', '#2ecc71', '#3b82f6', '#a855f7', '#ec4899', '#22d3ee'
  ];
  confettiParticles = [];
  for (let i = 0; i < 85; i++) {
    confettiParticles.push({
      x: canvas.width * (0.2 + Math.random() * 0.7),
      y: canvas.height * (0.15 + Math.random() * 0.45),
      vx: (Math.random() - 0.5) * 9,
      vy: -Math.random() * 8 - 2,
      w: 6 + Math.random() * 7,
      h: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      color: palette[i % palette.length],
    });
  }

  stopConfetti();
  function step() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = 0;
    for (const p of confettiParticles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.24;
      p.vx *= 0.99;
      p.rot += p.vrot;
      if (p.y < canvas.height + 20) alive++;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (alive > 0 && typeof requestAnimationFrame === 'function') {
      confettiRaf = requestAnimationFrame(step);
    } else {
      confettiRaf = null;
    }
  }
  if (typeof requestAnimationFrame === 'function') {
    confettiRaf = requestAnimationFrame(step);
  }
}

function stopConfetti() {
  if (confettiRaf && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(confettiRaf);
  }
  confettiRaf = null;
  if (typeof document !== 'undefined') {
    const canvas = document.getElementById('confetti-canvas');
    if (canvas && typeof canvas.getContext === 'function') {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width || 0, canvas.height || 0);
    }
  }
}

function cleanupTrackTimers() {
  if (burstTimer) clearTimeout(burstTimer);
  if (stumbleTimer) clearTimeout(stumbleTimer);
  burstTimer = null;
  stumbleTimer = null;
  for (const id of Array.from(ephemeralTimers)) {
    clearTimeout(id);
  }
  ephemeralTimers.clear();
  if (typeof document !== 'undefined') {
    const wrap = document.getElementById('runner-wrap');
    if (wrap) {
      wrap.classList.remove('is-bursting');
      wrap.classList.remove('is-stumbling');
    }
    const popups = document.getElementById('runner-popup-layer');
    if (popups) popups.innerHTML = '';
    const dust = document.getElementById('runner-dust');
    if (dust) dust.innerHTML = '';
  }
  stopConfetti();
}

const api = {
  initTrackDOM,
  updateTrack,
  spawnPopup,
  triggerSprintBurst,
  triggerStumble,
  startConfetti,
  stopConfetti,
  cleanupTrackTimers,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
root.MathRaceTrack = api;
})(typeof window !== 'undefined' ? window : globalThis);
