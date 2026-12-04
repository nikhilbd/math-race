/**
 * @fileoverview Math Race — Local Browser Leaderboard (localStorage).
 *
 * Stores race records locally per browser, ranked by fastest finish time
 * within each (gradeId, durationSec) bucket, including each racer's custom
 * painted avatar snapshot and optional player name.
 */

/** @param {!Object} root */
(function(root) {
'use strict';

const STORAGE_KEY = 'math_race_leaderboard_v1';
const MAX_PER_BUCKET = 15;
const MAX_TOTAL_ENTRIES = 200;

let idSeq = 1;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function isPlainObject(v) {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function normalizeEntry(raw) {
  if (!isPlainObject(raw)) return null;
  const dur = Number(raw.durationSec);
  const created = Number(raw.createdAt);
  return {
    id: raw.id ? String(raw.id) : `${Date.now()}-${idSeq++}`,
    playerName: sanitizeName(raw.playerName),
    gradeId: String(raw.gradeId || '2'),
    durationSec: Number.isFinite(dur) && dur > 0 ? Math.round(dur) : 180,
    topicId: String(raw.topicId || 'ALL'),
    topicLabel: String(raw.topicLabel || ''),
    won: Boolean(raw.won),
    elapsedMs: Math.max(0, Math.round(Number(raw.elapsedMs) || 0)),
    accuracy: Math.max(0, Math.min(100, Math.round(Number(raw.accuracy) || 0))),
    bestStreak: Math.max(0, Math.round(Number(raw.bestStreak) || 0)),
    solvedCount: Math.max(0, Math.round(Number(raw.solvedCount) || 0)),
    progressPct:
        Math.max(0, Math.min(100, Math.round(Number(raw.progressPct) || 0))),
    avatar: cloneAvatar(raw.avatar),
    createdAt: Number.isFinite(created) && created > 0 ? created : 0,
  };
}

function loadRaw() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const entries = [];
    for (const item of parsed) {
      const normalized = normalizeEntry(item);
      if (normalized) entries.push(normalized);
    }
    return entries;
  } catch (_) {
    return [];
  }
}

function saveRaw(entries) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (_) {
    // Ignore storage quota or private browsing errors.
  }
}

function compareEntries(a, b) {
  if (Boolean(a.won) !== Boolean(b.won)) {
    return a.won ? -1 : 1;
  }
  if (a.won && b.won) {
    if (a.elapsedMs !== b.elapsedMs) return a.elapsedMs - b.elapsedMs;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    if (b.bestStreak !== a.bestStreak) return b.bestStreak - a.bestStreak;
    return (a.createdAt || 0) - (b.createdAt || 0);
  }
  if (b.progressPct !== a.progressPct) return b.progressPct - a.progressPct;
  if (b.solvedCount !== a.solvedCount) return b.solvedCount - a.solvedCount;
  if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
  return (a.createdAt || 0) - (b.createdAt || 0);
}

function cloneAvatar(avatar) {
  if (!isPlainObject(avatar)) {
    return {animalId: 'cheetah', colors: {}, accessories: {}};
  }
  const cleanColors = {};
  if (isPlainObject(avatar.colors)) {
    for (const [k, v] of Object.entries(avatar.colors)) {
      if (typeof v === 'string' && HEX_COLOR_RE.test(v)) {
        cleanColors[k] = v;
      }
    }
  }
  const cleanAccessories = {};
  if (isPlainObject(avatar.accessories)) {
    for (const [k, v] of Object.entries(avatar.accessories)) {
      cleanAccessories[k] = Boolean(v);
    }
  }
  return {
    animalId: String(avatar.animalId || 'cheetah'),
    colors: cleanColors,
    accessories: cleanAccessories,
  };
}

function sanitizeName(name) {
  const clean = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  return clean || 'Racer';
}

function trimEntries(entries) {
  const buckets = new Map();
  for (const e of entries) {
    const key = `${e.gradeId}:${e.durationSec}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(e);
  }
  const kept = [];
  for (const list of buckets.values()) {
    list.sort(compareEntries);
    kept.push(...list.slice(0, MAX_PER_BUCKET));
  }
  if (kept.length > MAX_TOTAL_ENTRIES) {
    kept.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return kept.slice(0, MAX_TOTAL_ENTRIES);
  }
  return kept;
}

function recordRun(run) {
  const now = Date.now();
  const entry = {
    id: `${now}-${idSeq++}`,
    playerName: sanitizeName(run.playerName),
    gradeId: String(run.gradeId || '2'),
    durationSec: Number(run.durationSec) || 180,
    topicId: String(run.topicId || 'ALL'),
    topicLabel: String(run.topicLabel || ''),
    won: Boolean(run.won),
    elapsedMs: Math.max(0, Math.round(Number(run.elapsedMs) || 0)),
    accuracy: Math.max(0, Math.min(100, Math.round(Number(run.accuracy) || 0))),
    bestStreak: Math.max(0, Math.round(Number(run.bestStreak) || 0)),
    solvedCount: Math.max(0, Math.round(Number(run.solvedCount) || 0)),
    progressPct:
        Math.max(0, Math.min(100, Math.round(Number(run.progressPct) || 0))),
    avatar: cloneAvatar(run.avatar),
    createdAt: now,
  };

  const all = loadRaw();
  all.push(entry);
  const trimmed = trimEntries(all);
  saveRaw(trimmed);

  const bucket = trimmed
                     .filter(
                         (e) => e.gradeId === entry.gradeId &&
                             e.durationSec === entry.durationSec)
                     .sort(compareEntries);
  const rankIdx = bucket.findIndex((e) => e.id === entry.id);
  const rank = rankIdx >= 0 ? rankIdx + 1 : null;

  return {
    entry,
    rank,
    bucketSize: bucket.length,
    isNewRecord: Boolean(entry.won && rank === 1),
    isTopThree: Boolean(entry.won && rank !== null && rank <= 3),
  };
}

function getEntries(filter) {
  const f = filter || {};
  const gradeId = f.gradeId !== undefined ? String(f.gradeId) : 'ALL';
  const durationSec = f.durationSec !== undefined ? f.durationSec : 'ALL';
  const limit = typeof f.limit === 'number' ? f.limit : 50;

  const all = loadRaw();
  const filtered = all.filter((e) => {
    if (gradeId !== 'ALL' && String(e.gradeId) !== gradeId) return false;
    if (durationSec !== 'ALL' &&
        Number(e.durationSec) !== Number(durationSec)) {
      return false;
    }
    return true;
  });
  filtered.sort(compareEntries);
  return filtered.slice(0, limit);
}

function clearBucket(filter) {
  const f = filter || {};
  const gradeId = f.gradeId !== undefined ? String(f.gradeId) : 'ALL';
  const durationSec = f.durationSec !== undefined ? f.durationSec : 'ALL';
  if (gradeId === 'ALL' && durationSec === 'ALL') {
    clearAll();
    return;
  }
  const kept = loadRaw().filter((e) => {
    const gradeMatch = gradeId === 'ALL' || String(e.gradeId) === gradeId;
    const durMatch =
        durationSec === 'ALL' || Number(e.durationSec) === Number(durationSec);
    return !(gradeMatch && durMatch);
  });
  saveRaw(kept);
}

function clearAll() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch (_) {
    // Ignore storage errors.
  }
}

function formatElapsedMs(ms) {
  const safe = Math.max(0, Math.round(Number(ms) || 0));
  const totalTenths = Math.round(safe / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  if (totalSec < 60) {
    return `${totalSec}.${tenths}s`;
  }
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}.${tenths}`;
}

function escapeHtml(str) {
  return (str == null ? '' : String(str))
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
}

const api = {
  STORAGE_KEY,
  MAX_PER_BUCKET,
  recordRun,
  getEntries,
  clearBucket,
  clearAll,
  formatElapsedMs,
  escapeHtml,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
root.MathRaceLeaderboard = api;
})(typeof window !== 'undefined' ? window : globalThis);
