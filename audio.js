/**
 * @fileoverview Math Race — Procedural Web Audio Synthesizer.
 *
 * Generates crisp, cheerful, kid-friendly sound effects with zero external
 * audio assets. Safe to load in Node tests (gracefully no-ops without Web
 * Audio).
 */

/** @param {!Object} root */
(function(root) {
'use strict';

let ctx = null;
let muted = false;

function ensureContext() {
  if (muted) return null;
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function playTone(freq, startOffset, duration, type, volume, slideTo) {
  const c = ensureContext();
  if (!c) return;
  const now = c.currentTime + (startOffset || 0);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume || 0.14, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playPaintPop() {
  playTone(360, 0, 0.09, 'sine', 0.13, 620);
}

function playToggle() {
  playTone(520, 0, 0.06, 'triangle', 0.1, 680);
}

function playKeyTap() {
  playTone(440, 0, 0.04, 'sine', 0.06, 480);
}

function playCountdownBeep(isGo) {
  if (isGo) {
    playTone(587.33, 0, 0.12, 'triangle', 0.18);
    playTone(880, 0.08, 0.28, 'triangle', 0.2);
  } else {
    playTone(440, 0, 0.14, 'triangle', 0.15);
  }
}

function playCorrect(streak) {
  const step = Math.min(streak || 1, 8);
  const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5];
  const base = scale[step - 1] || 523.25;
  playTone(base, 0, 0.12, 'triangle', 0.15);
  playTone(base * 1.25, 0.07, 0.18, 'sine', 0.16);
}

function playTurboActivate() {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((n, idx) => {
    playTone(n, idx * 0.055, 0.16, 'triangle', 0.15);
  });
}

function playStumble() {
  // Gentle playful cartoon boing-wobble (never harsh!)
  playTone(280, 0, 0.14, 'sine', 0.14, 190);
  playTone(220, 0.11, 0.16, 'sine', 0.12, 165);
}

function playHint() {
  playTone(660, 0, 0.1, 'sine', 0.1);
  playTone(880, 0.09, 0.18, 'sine', 0.11);
}

function playTickWarning() {
  playTone(740, 0, 0.05, 'sine', 0.07);
}

function playVictoryFanfare() {
  const melody = [
    [523.25, 0.0, 0.13],
    [659.25, 0.12, 0.13],
    [783.99, 0.24, 0.13],
    [1046.5, 0.36, 0.32],
    [783.99, 0.58, 0.14],
    [1046.5, 0.72, 0.45],
  ];
  melody.forEach(([f, t, d]) => playTone(f, t, d, 'triangle', 0.18));
}

function playTimeUp() {
  playTone(440, 0, 0.18, 'triangle', 0.13);
  playTone(392, 0.17, 0.18, 'triangle', 0.13);
  playTone(349.23, 0.34, 0.35, 'triangle', 0.14);
}

function setMuted(val) {
  muted = Boolean(val);
}

function isMuted() {
  return muted;
}

const api = {
  playPaintPop,
  playToggle,
  playKeyTap,
  playCountdownBeep,
  playCorrect,
  playTurboActivate,
  playStumble,
  playHint,
  playTickWarning,
  playVictoryFanfare,
  playTimeUp,
  setMuted,
  isMuted,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
root.MathRaceAudio = api;
})(typeof window !== 'undefined' ? window : globalThis);
