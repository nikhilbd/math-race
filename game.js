/**
 * @fileoverview Math Race — Core Game State Machine, Avatar Studio, Race
 * Controller & Local Leaderboard UI Wiring.
 */

/** @param {!Object} root */
(function(root) {
'use strict';

const Avatars = root.MathRaceAvatars ||
    (typeof require === 'function' ? require('./avatars.js') : null);
const MathEngine = root.MathRaceMath ||
    (typeof require === 'function' ? require('./math_engine.js') : null);
const AudioMod = root.MathRaceAudio ||
    (typeof require === 'function' ? require('./audio.js') : null);
const Track = root.MathRaceTrack ||
    (typeof require === 'function' ? require('./track.js') : null);
const Leaderboard = root.MathRaceLeaderboard ||
    (typeof require === 'function' ? require('./leaderboard.js') : null);

const STORAGE_KEY = 'math_race_prefs_v1';
const TURBO_STREAK_THRESHOLD = 3;
const NORMAL_STEP_GAIN = 1;
const TURBO_STEP_GAIN = 1.5;

const DURATION_PRESETS = [
  {sec: 120, label: '2 min', tag: 'Sprint', goalSteps: 10},
  {sec: 180, label: '3 min', tag: 'Classic', goalSteps: 15},
  {sec: 300, label: '5 min', tag: 'Marathon', goalSteps: 24},
];

let raceTimerId = null;
let countdownTimerId = null;
let stumblePoseTimerId = null;
let resultsDelayTimerId = null;
let clearConfirmTimerId = null;
let instantResultsMode = false;

// Wall-clock race timing state (immune to setInterval drift & accurate to 0.1s)
let raceStartMs = 0;
let pausedAccumMs = 0;
let pauseStartMs = null;
let lastWarnedSec = -1;

// Leaderboard modal filter state
const lbFilter = {
  gradeId: '2',
  durationSec: 180,
  confirmClear: false,
};

function goalStepsForDuration(sec) {
  const preset = DURATION_PRESETS.find((p) => p.sec === sec);
  if (preset) return preset.goalSteps;
  return Math.max(5, Math.round(sec / 12));
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function isValidHexColor(hex) {
  return typeof hex === 'string' && HEX_COLOR_RE.test(hex);
}

function isPlainObject(v) {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function escapeHtml(str) {
  return (str == null ? '' : String(str))
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
}

function safeColor(color, fallback) {
  return isValidHexColor(color) ? color : (fallback || '#ffffff');
}

function makeInitialRaceState(overrides) {
  return Object.assign(
      {
        status: 'IDLE',  // 'IDLE' | 'COUNTDOWN' | 'RACING' | 'PAUSED' | 'WON'
                         // | 'TIME_UP'
        timeLeftSec: 180,
        elapsedSec: 0,
        elapsedMs: 0,
        goalSteps: 15,
        progressSteps: 0,
        solvedCount: 0,
        wrongCount: 0,
        streak: 0,
        bestStreak: 0,
        turboActive: false,
        currentProblem: null,
        attemptsOnCurrent: 0,
        hintVisible: false,
        inputBuffer: '',
        pose: 'idle',
        milestonesHit: {25: false, 50: false, 75: false},
        missedProblems: [],
        leaderboardResult: null,
        feedbackMessage: '',
        feedbackKind: '',
      },
      overrides || {},
  );
}

function getAccuracy() {
  const totalAttempts = state.race.solvedCount + state.race.wrongCount;
  return totalAttempts > 0 ?
      Math.round((state.race.solvedCount / totalAttempts) * 100) :
      0;
}

function makeInitialState() {
  const defaultAnimal = 'cheetah';
  return {
    screen: 'STUDIO',  // 'STUDIO' | 'RACE' | 'RESULTS'
    playerName: '',
    avatar: {
      animalId: defaultAnimal,
      colors: Avatars.getDefaultColors(defaultAnimal),
      accessories: Avatars.getDefaultAccessories(),
      selectedColor: Avatars.PALETTE[0].hex,
    },
    gradeId: '2',
    topicId: 'ALL',
    durationSec: 180,
    muted: false,
    race: makeInitialRaceState(),
  };
}

const state = makeInitialState();

function clearAllTimers() {
  if (raceTimerId) {
    clearInterval(raceTimerId);
    raceTimerId = null;
  }
  if (countdownTimerId) {
    clearTimeout(countdownTimerId);
    countdownTimerId = null;
  }
  if (stumblePoseTimerId) {
    clearTimeout(stumblePoseTimerId);
    stumblePoseTimerId = null;
  }
  if (resultsDelayTimerId) {
    clearTimeout(resultsDelayTimerId);
    resultsDelayTimerId = null;
  }
  if (clearConfirmTimerId) {
    clearTimeout(clearConfirmTimerId);
    clearConfirmTimerId = null;
  }
  if (Track && Track.cleanupTrackTimers) {
    Track.cleanupTrackTimers();
  }
}

function savePreferences() {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      playerName: state.playerName,
      animalId: state.avatar.animalId,
      colors: state.avatar.colors,
      accessories: state.avatar.accessories,
      gradeId: state.gradeId,
      topicId: state.topicId,
      durationSec: state.durationSec,
    }));
  } catch (_) {
    // Ignore storage quota / sandbox restrictions.
  }
}

function loadPreferences() {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) return;
    if (typeof parsed.playerName === 'string') {
      state.playerName = parsed.playerName.trim().slice(0, 24);
    }
    if (typeof parsed.animalId === 'string' &&
        Avatars.ANIMALS.some((a) => a.id === parsed.animalId)) {
      state.avatar.animalId = parsed.animalId;
    }
    const baseColors = Avatars.getDefaultColors(state.avatar.animalId);
    if (isPlainObject(parsed.colors)) {
      for (const key of Object.keys(baseColors)) {
        if (isValidHexColor(parsed.colors[key])) {
          baseColors[key] = parsed.colors[key];
        }
      }
    }
    state.avatar.colors = baseColors;

    const baseAcc = Avatars.getDefaultAccessories();
    if (isPlainObject(parsed.accessories)) {
      for (const key of Object.keys(baseAcc)) {
        if (typeof parsed.accessories[key] === 'boolean') {
          baseAcc[key] = parsed.accessories[key];
        }
      }
    }
    state.avatar.accessories = baseAcc;

    if (typeof parsed.gradeId === 'string' &&
        MathEngine.GRADES.some((g) => g.id === parsed.gradeId)) {
      state.gradeId = parsed.gradeId;
    }
    if (typeof parsed.topicId === 'string') {
      const validTopics =
          MathEngine.getTopicsForGrade(state.gradeId).map((t) => t.id);
      state.topicId =
          validTopics.includes(parsed.topicId) ? parsed.topicId : 'ALL';
    }
    if (typeof parsed.durationSec === 'number' &&
        Number.isFinite(parsed.durationSec) && parsed.durationSec >= 30 &&
        parsed.durationSec <= 3600) {
      state.durationSec = Math.round(parsed.durationSec);
    }
  } catch (_) {
    // Fall back to clean defaults.
  }
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

function getElapsedMs() {
  if (!raceStartMs) return state.race.elapsedMs || 0;
  const refNow = pauseStartMs !== null ? pauseStartMs : Date.now();
  return Math.max(0, refNow - raceStartMs - pausedAccumMs);
}

function getProgressRatio() {
  if (state.race.goalSteps <= 0) return 0;
  return Math.min(1, state.race.progressSteps / state.race.goalSteps);
}

function getDisplayPlayerName() {
  const clean = (state.playerName || '').trim();
  if (clean) return clean;
  return Avatars.getAnimal(state.avatar.animalId).racerName;
}

// =========================================================================
// STUDIO ACTIONS
// =========================================================================
function setPlayerName(name) {
  state.playerName = String(name || '').trim().slice(0, 24);
  savePreferences();
}

function selectAnimal(animalId) {
  const animal = Avatars.getAnimal(animalId);
  const prevColors = state.avatar.colors || {};
  const nextColors = Avatars.getDefaultColors(animal.id);
  for (const acc of Avatars.ACCESSORY_DEFS) {
    if (prevColors[acc.id]) {
      nextColors[acc.id] = prevColors[acc.id];
    }
  }
  state.avatar.animalId = animal.id;
  state.avatar.colors = nextColors;
  if (AudioMod) AudioMod.playToggle();
  savePreferences();
  renderStudio();
}

function selectColor(hex) {
  if (!isValidHexColor(hex)) return;
  state.avatar.selectedColor = hex;
  if (AudioMod) AudioMod.playKeyTap();
  renderPaletteSelection();
}

function paintZone(zoneId) {
  if (!zoneId) return;
  state.avatar.colors[zoneId] = state.avatar.selectedColor;
  if (AudioMod) AudioMod.playPaintPop();
  savePreferences();
  renderStudioPreview();
  renderZoneChips();
}

function toggleAccessory(accId) {
  if (!Object.prototype.hasOwnProperty.call(state.avatar.accessories, accId)) {
    return;
  }
  state.avatar.accessories[accId] = !state.avatar.accessories[accId];
  if (AudioMod) AudioMod.playToggle();
  savePreferences();
  renderStudioPreview();
  renderAccessoryButtons();
  renderZoneChips();
}

function randomizeCurrentAvatar() {
  const res = Avatars.randomizeAvatar(state.avatar.animalId);
  state.avatar.colors = res.colors;
  state.avatar.accessories = res.accessories;
  if (AudioMod) AudioMod.playTurboActivate();
  savePreferences();
  renderStudio();
}

function resetAvatarColors() {
  state.avatar.colors = Avatars.getDefaultColors(state.avatar.animalId);
  state.avatar.accessories = Avatars.getDefaultAccessories();
  if (AudioMod) AudioMod.playToggle();
  savePreferences();
  renderStudio();
}

function selectGrade(gradeId) {
  if (!MathEngine.GRADES.some((g) => g.id === gradeId)) return;
  if (state.gradeId !== gradeId) {
    state.gradeId = gradeId;
    state.topicId = 'ALL';
  }
  if (AudioMod) AudioMod.playToggle();
  savePreferences();
  renderGradeSelector();
  renderTopicSelector();
}

function selectTopic(topicId) {
  const valid = MathEngine.getTopicsForGrade(state.gradeId).map((t) => t.id);
  if (!valid.includes(topicId)) return;
  state.topicId = topicId;
  if (AudioMod) AudioMod.playKeyTap();
  savePreferences();
  renderTopicSelector();
}

function selectDuration(seconds) {
  const sec = Number(seconds);
  if (!Number.isFinite(sec) || sec <= 0) return;
  state.durationSec = sec;
  if (AudioMod) AudioMod.playToggle();
  savePreferences();
  renderDurationSelector();
}

function toggleMute() {
  state.muted = !state.muted;
  if (AudioMod) AudioMod.setMuted(state.muted);
  renderSoundButtons();
}

// =========================================================================
// RACE LIFECYCLE, WALL-CLOCK TIMER & PAUSE
// =========================================================================
function startRace(options) {
  const opts = options || {};
  clearAllTimers();
  closeLeaderboardModal();
  instantResultsMode = Boolean(
      opts.instantResults !== undefined ? opts.instantResults :
                                          opts.skipCountdown,
  );

  raceStartMs = 0;
  pausedAccumMs = 0;
  pauseStartMs = null;
  lastWarnedSec = -1;

  const goalSteps = goalStepsForDuration(state.durationSec);
  state.screen = 'RACE';
  state.race = makeInitialRaceState({
    status: opts.skipCountdown ? 'RACING' : 'COUNTDOWN',
    timeLeftSec: state.durationSec,
    goalSteps,
    currentProblem:
        MathEngine.generateProblem(state.gradeId, null, state.topicId),
    pose: opts.skipCountdown ? 'running' : 'idle',
  });

  renderScreenVisibility();
  renderPauseOverlay();
  initRaceStage();
  renderRaceAll();

  if (opts.skipCountdown) {
    hideCountdownOverlay();
    beginRaceClock();
  } else {
    runCountdownSequence();
  }
}

function runCountdownSequence() {
  const steps = ['3', '2', '1', 'GO!'];
  let idx = 0;

  function nextStep() {
    if (state.screen !== 'RACE' || state.race.status !== 'COUNTDOWN') return;
    const label = steps[idx];
    showCountdownOverlay(label);
    if (AudioMod) AudioMod.playCountdownBeep(label === 'GO!');
    idx++;
    if (idx < steps.length) {
      countdownTimerId = setTimeout(nextStep, 520);
    } else {
      countdownTimerId = setTimeout(() => {
        if (state.screen !== 'RACE') return;
        hideCountdownOverlay();
        state.race.status = 'RACING';
        state.race.pose = 'running';
        renderRaceTrack();
        beginRaceClock();
      }, 420);
    }
  }

  nextStep();
}

function syncClockTick() {
  if (state.race.status !== 'RACING') return;
  const totalMs = state.durationSec * 1000;
  const elapsedMs = getElapsedMs();
  const remainingMs = Math.max(0, totalMs - elapsedMs);
  const timeLeftSec = Math.ceil(remainingMs / 1000);

  state.race.elapsedMs = Math.min(totalMs, elapsedMs);
  state.race.elapsedSec = Math.floor(state.race.elapsedMs / 1000);
  state.race.timeLeftSec = timeLeftSec;

  if (timeLeftSec > 0 && timeLeftSec <= 10 && timeLeftSec !== lastWarnedSec) {
    lastWarnedSec = timeLeftSec;
    if (AudioMod) AudioMod.playTickWarning();
  }
  renderRaceHud();

  if (remainingMs <= 0) {
    state.race.elapsedMs = totalMs;
    state.race.elapsedSec = state.durationSec;
    state.race.timeLeftSec = 0;
    finishRace('TIME_UP');
  }
}

function beginRaceClock() {
  raceStartMs = Date.now();
  pausedAccumMs = 0;
  pauseStartMs = null;
  if (raceTimerId) clearInterval(raceTimerId);
  raceTimerId = setInterval(() => {
    if (state.race.status !== 'RACING') return;
    syncClockTick();
  }, 200);
}

function pauseRace() {
  if (state.screen !== 'RACE' || state.race.status !== 'RACING') return;
  if (raceStartMs > 0) {
    syncClockTick();
    if (state.race.status !== 'RACING') return;
  }
  pauseStartMs = Date.now();
  state.race.elapsedMs = Math.min(state.durationSec * 1000, getElapsedMs());
  state.race.status = 'PAUSED';
  state.race.pose = 'idle';
  if (AudioMod) AudioMod.playToggle();
  renderPauseOverlay();
  renderRaceTrack();
}

function resumeRace() {
  if (state.screen !== 'RACE' || state.race.status !== 'PAUSED') return;
  if (pauseStartMs !== null) {
    pausedAccumMs += Math.max(0, Date.now() - pauseStartMs);
    pauseStartMs = null;
  }
  state.race.status = 'RACING';
  state.race.pose = 'running';
  if (AudioMod) AudioMod.playToggle();
  renderPauseOverlay();
  renderRaceTrack();
  if (raceStartMs > 0) {
    syncClockTick();
  } else {
    renderRaceHud();
  }
}

function togglePause() {
  if (state.race.status === 'RACING')
    pauseRace();
  else if (state.race.status === 'PAUSED')
    resumeRace();
}

function recordCurrentRunToLeaderboard(outcome) {
  if (!Leaderboard) return null;
  const accuracy = getAccuracy();
  const topicLabel = state.topicId !== 'ALL' ?
      MathEngine.getTopicLabel(state.gradeId, state.topicId) :
      '';
  return Leaderboard.recordRun({
    playerName: getDisplayPlayerName(),
    gradeId: state.gradeId,
    durationSec: state.durationSec,
    topicId: state.topicId,
    topicLabel,
    won: outcome === 'WON',
    elapsedMs: state.race.elapsedMs,
    accuracy,
    bestStreak: state.race.bestStreak,
    solvedCount: state.race.solvedCount,
    progressPct: Math.round(getProgressRatio() * 100),
    avatar: {
      animalId: state.avatar.animalId,
      colors: state.avatar.colors,
      accessories: state.avatar.accessories,
    },
  });
}

function finishRace(outcome) {
  const totalMs = state.durationSec * 1000;
  const finalElapsedMs =
      outcome === 'TIME_UP' ? totalMs : Math.min(totalMs, getElapsedMs());
  clearAllTimers();
  state.race.elapsedMs = finalElapsedMs;
  state.race.elapsedSec = Math.floor(finalElapsedMs / 1000);
  state.race.timeLeftSec = Math.max(
      0,
      Math.ceil((totalMs - finalElapsedMs) / 1000),
  );
  state.race.status = outcome;
  state.race.pose = outcome === 'WON' ? 'victory' : 'idle';
  state.race.leaderboardResult = recordCurrentRunToLeaderboard(outcome);

  renderPauseOverlay();

  if (outcome === 'WON') {
    if (AudioMod) AudioMod.playVictoryFanfare();
    state.race.feedbackMessage = '🏆 FINISH LINE! YOU DID IT!!';
    state.race.feedbackKind = 'turbo';
    renderRaceHud();
    renderRaceTrack();
    renderRaceFeedback();
    if (Track) {
      Track.spawnPopup('🏆 FINISH!!', 'turbo');
      Track.startConfetti();
    }
    if (!instantResultsMode) {
      resultsDelayTimerId = setTimeout(() => {
        resultsDelayTimerId = null;
        state.screen = 'RESULTS';
        renderScreenVisibility();
        renderResults();
      }, 1450);
      return;
    }
  } else {
    if (AudioMod) AudioMod.playTimeUp();
  }

  state.screen = 'RESULTS';
  renderScreenVisibility();
  renderResults();
}

function returnToStudio() {
  clearAllTimers();
  pauseStartMs = null;
  state.screen = 'STUDIO';
  state.race.status = 'IDLE';
  hideCountdownOverlay();
  renderPauseOverlay();
  renderScreenVisibility();
  renderStudio();
}

// =========================================================================
// ANSWER SUBMISSION, STUMBLE, RECAP & TURBO STREAKS
// =========================================================================
function recordMissedProblem(problem) {
  const existing = state.race.missedProblems.find(
      (m) => m.signature === problem.signature,
  );
  if (existing) {
    existing.misses += 1;
    return;
  }
  state.race.missedProblems.push({
    signature: problem.signature,
    prompt: problem.prompt,
    answer: String(problem.answer),
    topic: problem.topic,
    misses: 1,
  });
}

function submitAnswer(rawOverride) {
  if (state.race.status !== 'RACING' || !state.race.currentProblem) {
    return {ignored: true, correct: false};
  }
  if (raceStartMs > 0) {
    syncClockTick();
    if (state.race.status !== 'RACING') {
      return {ignored: true, correct: false};
    }
  }

  const raw =
      rawOverride !== undefined ? String(rawOverride) : state.race.inputBuffer;
  if (!raw.trim()) {
    return {ignored: true, correct: false};
  }

  const problem = state.race.currentProblem;
  const isCorrect = MathEngine.checkAnswer(raw, problem);

  if (isCorrect) {
    const wasTurbo = state.race.turboActive;
    state.race.solvedCount += 1;
    state.race.streak += 1;
    if (state.race.streak > state.race.bestStreak) {
      state.race.bestStreak = state.race.streak;
    }

    const turboActive = state.race.streak >= TURBO_STREAK_THRESHOLD;
    state.race.turboActive = turboActive;
    const stepGain = turboActive ? TURBO_STEP_GAIN : NORMAL_STEP_GAIN;
    state.race.progressSteps = Math.min(
        state.race.goalSteps,
        Number((state.race.progressSteps + stepGain).toFixed(2)),
    );
    state.race.inputBuffer = '';
    state.race.attemptsOnCurrent = 0;
    state.race.hintVisible = false;
    state.race.pose = 'running';

    if (turboActive && !wasTurbo) {
      state.race.feedbackMessage = '🔥 TURBO BOOST ACTIVATED! Super speed!';
      state.race.feedbackKind = 'turbo';
      if (AudioMod) AudioMod.playTurboActivate();
      if (Track) Track.spawnPopup('🔥 TURBO BOOST! +1.5x', 'turbo');
    } else if (turboActive) {
      state.race.feedbackMessage =
          `⚡ ${state.race.streak} in a row! Blazing fast!`;
      state.race.feedbackKind = 'turbo';
      if (AudioMod) AudioMod.playCorrect(state.race.streak);
      if (Track) Track.spawnPopup('⚡ +1.5 TURBO!', 'turbo');
    } else {
      const cheers =
          ['Awesome!', 'Nice run!', 'Speedy!', 'Great job!', 'Zoom!'];
      state.race.feedbackMessage =
          cheers[state.race.solvedCount % cheers.length];
      state.race.feedbackKind = 'good';
      if (AudioMod) AudioMod.playCorrect(state.race.streak);
      if (Track) Track.spawnPopup('+1 Step! 🐾', 'good');
    }

    const ratio = getProgressRatio();
    if (ratio >= 0.75 && !state.race.milestonesHit[75]) {
      state.race.milestonesHit[75] = true;
      if (Track) Track.spawnPopup('Almost there! 🏁', 'milestone');
    } else if (ratio >= 0.5 && !state.race.milestonesHit[50]) {
      state.race.milestonesHit[50] = true;
      if (Track) Track.spawnPopup('Halfway! 🎉', 'milestone');
    } else if (ratio >= 0.25 && !state.race.milestonesHit[25]) {
      state.race.milestonesHit[25] = true;
    }

    const won = state.race.progressSteps >= state.race.goalSteps;
    if (won) {
      renderRaceAll();
      finishRace('WON');
      return {correct: true, turboActive, stepGain, won: true};
    }

    if (Track) Track.triggerSprintBurst(turboActive);

    state.race.currentProblem = MathEngine.generateProblem(
        state.gradeId,
        problem.signature,
        state.topicId,
    );
    renderRaceAll();
    return {correct: true, turboActive, stepGain, won: false};
  }

  // Wrong answer: gentle stumble & retry (NO backward movement!)
  state.race.wrongCount += 1;
  state.race.attemptsOnCurrent += 1;
  state.race.streak = 0;
  state.race.turboActive = false;
  state.race.inputBuffer = '';
  state.race.pose = 'stumble';
  recordMissedProblem(problem);

  if (state.race.attemptsOnCurrent >= 2) {
    state.race.hintVisible = true;
    state.race.feedbackMessage =
        'Whoops! Check the hint below and give it another go!';
  } else {
    state.race.feedbackMessage =
        'Whoops, little stumble! Keep your spot & try again!';
  }
  state.race.feedbackKind = 'stumble';

  if (AudioMod) AudioMod.playStumble();
  if (Track) {
    Track.triggerStumble();
    Track.spawnPopup('Whoops! Try again! 💫', 'stumble');
  }

  if (stumblePoseTimerId) clearTimeout(stumblePoseTimerId);
  stumblePoseTimerId = setTimeout(() => {
    if (state.race.status === 'RACING') {
      state.race.pose = 'running';
      renderRaceTrack();
    }
  }, 650);

  renderRaceAll();
  return {correct: false, turboActive: false, stepGain: 0, won: false};
}

function showHint() {
  if (state.race.status !== 'RACING') return;
  state.race.hintVisible = true;
  if (AudioMod) AudioMod.playHint();
  renderProblemCard();
}

// =========================================================================
// ANSWER INPUT BUFFER (KEYBOARD + ON-SCREEN KEYPAD)
// =========================================================================
function appendKey(ch) {
  if (state.race.status !== 'RACING') return;
  if (state.race.inputBuffer.length >= 12) return;

  if (ch === '-') {
    if (state.race.inputBuffer.length === 0) {
      state.race.inputBuffer = '-';
    } else if (state.race.inputBuffer.startsWith('-')) {
      state.race.inputBuffer = state.race.inputBuffer.slice(1);
    } else {
      state.race.inputBuffer = '-' + state.race.inputBuffer;
    }
  } else if (ch === '.') {
    if (state.race.inputBuffer.includes('.') ||
        state.race.inputBuffer.includes('/'))
      return;
    state.race.inputBuffer +=
        state.race.inputBuffer === '' || state.race.inputBuffer === '-' ? '0.' :
                                                                          '.';
  } else if (ch === '/') {
    if (!state.race.inputBuffer || state.race.inputBuffer === '-' ||
        state.race.inputBuffer.includes('/') ||
        state.race.inputBuffer.includes('.')) {
      return;
    }
    state.race.inputBuffer += '/';
  } else if (/^\d$/.test(ch)) {
    state.race.inputBuffer += ch;
  } else {
    return;
  }

  if (AudioMod) AudioMod.playKeyTap();
  renderAnswerBox();
}

function backspaceKey() {
  if (state.race.status !== 'RACING') return;
  if (!state.race.inputBuffer) return;
  state.race.inputBuffer = state.race.inputBuffer.slice(0, -1);
  if (AudioMod) AudioMod.playKeyTap();
  renderAnswerBox();
}

function clearInput() {
  if (state.race.status !== 'RACING') return;
  state.race.inputBuffer = '';
  renderAnswerBox();
}

// =========================================================================
// LEADERBOARD MODAL HELPERS
// =========================================================================
function openLeaderboardModal(gradeOverride, durationOverride) {
  lbFilter.gradeId =
      gradeOverride !== undefined ? String(gradeOverride) : state.gradeId;
  lbFilter.durationSec =
      durationOverride !== undefined ? durationOverride : state.durationSec;
  lbFilter.confirmClear = false;
  const modal = $('leaderboard-modal');
  if (modal) modal.classList.add('visible');
  renderLeaderboardModal();
}

function closeLeaderboardModal() {
  lbFilter.confirmClear = false;
  const modal = $('leaderboard-modal');
  if (modal) modal.classList.remove('visible');
}

function renderLeaderboardRows(entries, highlightId, showMetaBadges) {
  if (!Leaderboard) return '';
  if (!entries.length) {
    return `<div class="lb-empty">🏁 No races recorded here yet — finish a race to claim #1!</div>`;
  }
  const medals = ['🥇', '🥈', '🥉'];
  return entries
      .map((e, idx) => {
        const rankLabel = idx < 3 ? medals[idx] : `#${idx + 1}`;
        const isHighlight =
            highlightId && e.id === highlightId ? 'is-current' : '';
        const av = isPlainObject(e.avatar) ? e.avatar : {};
        const miniSvg = Avatars ? Avatars.renderAvatarSVG(
                                      av.animalId || 'cheetah',
                                      av.colors || {},
                                      av.accessories || {},
                                      {
                                        pose: 'idle',
                                        turbo: false,
                                        interactive: false,
                                        className: 'lb-mini-svg'
                                      },
                                      ) :
                                  '';
        const gradeInfo = MathEngine.getGradeInfo(e.gradeId);
        const durMins =
            Math.max(1, Math.round((Number(e.durationSec) || 180) / 60));
        const pct =
            Math.max(0, Math.min(100, Math.round(Number(e.progressPct) || 0)));
        const acc =
            Math.max(0, Math.min(100, Math.round(Number(e.accuracy) || 0)));
        const streak = Math.max(0, Math.round(Number(e.bestStreak) || 0));
        const tags = [];
        if (showMetaBadges) {
          tags.push(`<span class="lb-tag">${
              escapeHtml(gradeInfo.shortLabel)}</span>`);
          tags.push(`<span class="lb-tag">${durMins}m</span>`);
        }
        if (e.topicLabel) {
          tags.push(`<span class="lb-tag lb-tag-topic">${
              escapeHtml(e.topicLabel)}</span>`);
        }
        const timeCell = e.won ?
            `<span class="lb-time won">${
                Leaderboard.formatElapsedMs(e.elapsedMs)}</span>` :
            `<span class="lb-time dnf">${pct}% ran</span>`;
        return `<div class="lb-row ${isHighlight}">
        <span class="lb-rank">${rankLabel}</span>
        <span class="lb-avatar">${miniSvg}</span>
        <div class="lb-who">
          <span class="lb-name">${escapeHtml(e.playerName)}</span>
          ${tags.length ? `<div class="lb-tags">${tags.join('')}</div>` : ''}
        </div>
        ${timeCell}
        <span class="lb-acc">${acc}%</span>
        <span class="lb-streak">${streak}🔥</span>
      </div>`;
      })
      .join('');
}

function renderLeaderboardModal() {
  if (!Leaderboard) return;
  const gradeBar = $('lb-grade-filters');
  const durBar = $('lb-duration-filters');
  const listEl = $('lb-modal-list');
  const clearBtn = $('btn-lb-clear');

  if (gradeBar) {
    const opts = [{id: 'ALL', label: 'All'}].concat(
        MathEngine.GRADES.map((g) => ({id: g.id, label: g.shortLabel})),
    );
    gradeBar.innerHTML =
        opts.map(
                (o) => `
        <button type="button" class="lb-filter-pill ${
                    lbFilter.gradeId === o.id ?
                        'active' :
                        ''}" data-lb-grade="${o.id}">${o.label}</button>
      `).join('');
  }
  if (durBar) {
    const opts = [{sec: 'ALL', label: 'All Timers'}].concat(
        DURATION_PRESETS.map((p) => ({sec: p.sec, label: p.label})),
    );
    durBar.innerHTML =
        opts.map(
                (o) => `
        <button type="button" class="lb-filter-pill ${
                    String(lbFilter.durationSec) === String(o.sec) ?
                        'active' :
                        ''}" data-lb-dur="${o.sec}">${o.label}</button>
      `).join('');
  }
  if (listEl) {
    const entries = Leaderboard.getEntries({
      gradeId: lbFilter.gradeId,
      durationSec: lbFilter.durationSec,
      limit: 15,
    });
    const showMeta =
        lbFilter.gradeId === 'ALL' || lbFilter.durationSec === 'ALL';
    listEl.innerHTML = renderLeaderboardRows(entries, null, showMeta);
  }
  if (clearBtn) {
    clearBtn.textContent =
        lbFilter.confirmClear ? '⚠️ Click again to clear!' : '🗑️ Clear Shown';
    clearBtn.classList.toggle('confirming', lbFilter.confirmClear);
  }
}

// =========================================================================
// DOM RENDERING HELPERS
// =========================================================================
function $(id) {
  return typeof document !== 'undefined' ? document.getElementById(id) : null;
}

function renderScreenVisibility() {
  const studio = $('screen-studio');
  const race = $('screen-race');
  const results = $('screen-results');
  if (studio) studio.classList.toggle('active', state.screen === 'STUDIO');
  if (race) race.classList.toggle('active', state.screen === 'RACE');
  if (results) results.classList.toggle('active', state.screen === 'RESULTS');
}

function renderSoundButtons() {
  const label = state.muted ? '🔇 Muted' : '🔊 Sound';
  const b1 = $('btn-sound-studio');
  const b2 = $('btn-sound-race');
  if (b1) b1.textContent = label;
  if (b2) b2.textContent = label;
}

function renderAnimalPicker() {
  const container = $('animal-picker');
  if (!container) return;
  container.innerHTML =
      Avatars.ANIMALS
          .map((a) => {
            const sel = a.id === state.avatar.animalId ? 'selected' : '';
            return `<button type="button" class="animal-chip ${
                sel}" data-animal="${a.id}" aria-pressed="${
                a.id === state.avatar.animalId}">
        <span class="animal-emoji">${a.emoji}</span>
        <span class="animal-name">${a.name}</span>
      </button>`;
          })
          .join('');
}

function renderStudioPreview() {
  const canvas = $('avatar-canvas');
  const title = $('racer-title');
  if (canvas) {
    canvas.innerHTML = Avatars.renderAvatarSVG(
        state.avatar.animalId,
        state.avatar.colors,
        state.avatar.accessories,
        {
          pose: 'idle',
          turbo: false,
          interactive: true,
          className: 'studio-avatar-svg'
        },
    );
  }
  const animal = Avatars.getAnimal(state.avatar.animalId);
  if (title) {
    title.textContent =
        `${animal.racerName} the ${animal.name} — ${animal.tagline}`;
  }
}

function renderZoneChips() {
  const container = $('zone-chips');
  if (!container) return;
  const animal = Avatars.getAnimal(state.avatar.animalId);
  const items =
      animal.zones.map((z) => ({
                         id: z.id,
                         label: z.label,
                         color: state.avatar.colors[z.id] || z.defaultColor,
                       }));
  for (const acc of Avatars.ACCESSORY_DEFS) {
    if (state.avatar.accessories[acc.id]) {
      items.push({
        id: acc.id,
        label: acc.label,
        color: state.avatar.colors[acc.id] || acc.defaultColor,
      });
    }
  }
  container.innerHTML =
      items
          .map((item) => {
            const safeHex = escapeHtml(safeColor(item.color));
            const safeLabel = escapeHtml(item.label);
            return `
      <button type="button" class="zone-chip" data-zone-chip="${
                escapeHtml(item.id)}" title="Paint ${safeLabel}">
        <span class="zone-dot" style="background:${safeHex}"></span>
        <span>${safeLabel}</span>
      </button>
    `;
          })
          .join('');
}

function renderPalette() {
  const container = $('color-palette');
  if (!container) return;
  const selectedHex =
      safeColor(state.avatar.selectedColor, Avatars.PALETTE[0].hex);
  const swatches =
      Avatars.PALETTE
          .map((c) => {
            const active = c.hex.toLowerCase() === selectedHex.toLowerCase() ?
                'selected' :
                '';
            return `<button type="button" class="crayon-swatch ${
                active}" data-color="${c.hex}" title="${c.name}" aria-label="${
                c.name}" style="background:${c.hex}"></button>`;
          })
          .join('');
  container.innerHTML = `${swatches}
      <label class="crayon-swatch custom-color-swatch" title="Pick any custom color">
        <input type="color" id="custom-color-input" value="${
      escapeHtml(selectedHex)}" aria-label="Custom color picker">
        <span>🌈</span>
      </label>`;
}

function renderPaletteSelection() {
  const container = $('color-palette');
  if (!container || !container.querySelectorAll) return;
  container.querySelectorAll('.crayon-swatch[data-color]').forEach((btn) => {
    btn.classList.toggle(
        'selected',
        (btn.dataset.color || '').toLowerCase() ===
            state.avatar.selectedColor.toLowerCase(),
    );
  });
  const customInput = $('custom-color-input');
  if (customInput) customInput.value = state.avatar.selectedColor;
  const activeSwatch = $('active-crayon-dot');
  if (activeSwatch) activeSwatch.style.background = state.avatar.selectedColor;
}

function renderAccessoryButtons() {
  const container = $('accessory-bar');
  if (!container) return;
  container.innerHTML =
      Avatars.ACCESSORY_DEFS
          .map((acc) => {
            const on = Boolean(state.avatar.accessories[acc.id]);
            return `<button type="button" class="acc-btn ${
                on ? 'active' : ''}" data-acc="${acc.id}" aria-pressed="${on}">
        <span>${acc.icon}</span> ${acc.label}
      </button>`;
          })
          .join('');
}

function renderGradeSelector() {
  const container = $('grade-picker');
  const desc = $('grade-description');
  if (container) {
    container.innerHTML =
        MathEngine.GRADES
            .map((g) => {
              const sel = g.id === state.gradeId ? 'selected' : '';
              return `<button type="button" class="grade-pill ${
                  sel}" data-grade="${g.id}" aria-pressed="${
                  g.id === state.gradeId}">
          <span class="grade-short">${g.shortLabel}</span>
          <span class="grade-ages">${g.ages}</span>
        </button>`;
            })
            .join('');
  }
  const info = MathEngine.getGradeInfo(state.gradeId);
  if (desc) {
    desc.textContent = `${info.label}: ${info.description}`;
  }
}

function renderTopicSelector() {
  const container = $('topic-picker');
  if (!container) return;
  const topics = MathEngine.getTopicsForGrade(state.gradeId);
  container.innerHTML = topics
                            .map((t) => {
                              const sel =
                                  t.id === state.topicId ? 'selected' : '';
                              return `<button type="button" class="topic-pill ${
                                  sel}" data-topic="${t.id}" aria-pressed="${
                                  t.id === state.topicId}">${t.label}</button>`;
                            })
                            .join('');
}

function renderDurationSelector() {
  const container = $('duration-picker');
  if (!container) return;
  container.innerHTML =
      DURATION_PRESETS
          .map((p) => {
            const sel = p.sec === state.durationSec ? 'selected' : '';
            return `<button type="button" class="duration-pill ${
                sel}" data-duration="${p.sec}" aria-pressed="${
                p.sec === state.durationSec}">
        <strong>${p.label}</strong>
        <span>${p.tag} (${p.goalSteps} steps)</span>
      </button>`;
          })
          .join('');
}

function renderStudio() {
  const nameInput = $('player-name-input');
  if (nameInput && nameInput.value !== state.playerName) {
    nameInput.value = state.playerName;
  }
  renderAnimalPicker();
  renderStudioPreview();
  renderZoneChips();
  renderPalette();
  renderPaletteSelection();
  renderAccessoryButtons();
  renderGradeSelector();
  renderTopicSelector();
  renderDurationSelector();
  renderSoundButtons();
}

function initRaceStage() {
  const stage = $('race-stage');
  if (Track && stage) Track.initTrackDOM(stage);
}

function showCountdownOverlay(text) {
  const ov = $('countdown-overlay');
  const num = $('countdown-number');
  if (ov) ov.classList.add('visible');
  if (num) {
    num.textContent = text;
    num.classList.toggle('is-go', text === 'GO!');
    num.classList.remove('pop');
    void num.offsetWidth;
    num.classList.add('pop');
  }
}

function hideCountdownOverlay() {
  const ov = $('countdown-overlay');
  if (ov) ov.classList.remove('visible');
}

function renderPauseOverlay() {
  const raceScreen = $('screen-race');
  const overlay = $('pause-overlay');
  const isPaused = state.race.status === 'PAUSED';
  if (raceScreen) raceScreen.classList.toggle('is-paused', isPaused);
  if (overlay) overlay.classList.toggle('visible', isPaused);
}

function renderRaceHud() {
  const gradeEl = $('hud-grade');
  const timerEl = $('hud-timer');
  const progText = $('hud-progress-text');
  const progBar = $('hud-progress-fill');
  const streakEl = $('hud-streak');

  const info = MathEngine.getGradeInfo(state.gradeId);
  if (gradeEl) {
    gradeEl.textContent = state.topicId !== 'ALL' ?
        `${info.shortLabel} · ${
            MathEngine.getTopicLabel(state.gradeId, state.topicId)}` :
        info.label;
  }

  if (timerEl) {
    timerEl.textContent = formatTime(state.race.timeLeftSec);
    timerEl.classList.toggle(
        'urgent',
        state.race.timeLeftSec <= 20 && state.race.status === 'RACING');
  }

  const pct = Math.round(getProgressRatio() * 100);
  if (progText) progText.textContent = `${pct}% to Finish`;
  if (progBar) progBar.style.width = `${pct}%`;

  if (streakEl) {
    const s = state.race.streak;
    if (state.race.turboActive) {
      streakEl.textContent = `🔥 TURBO ×1.5 (${s} streak!)`;
      streakEl.classList.add('turbo-on');
    } else if (s > 0) {
      streakEl.textContent =
          `⚡ Streak: ${s}/${TURBO_STREAK_THRESHOLD} for Turbo`;
      streakEl.classList.remove('turbo-on');
    } else {
      streakEl.textContent = '⚡ 3 in a row = TURBO!';
      streakEl.classList.remove('turbo-on');
    }
  }
}

function renderVisualAid(visual) {
  if (!visual) return '';
  if (visual.type === 'count') {
    const icons = Array
                      .from(
                          {length: visual.count},
                          () => `<span class="vis-icon">${visual.icon}</span>`)
                      .join('');
    return `<div class="visual-aid visual-count">${icons}</div>`;
  }
  if (visual.type === 'add_groups') {
    const g1 = Array
                   .from(
                       {length: visual.a},
                       () => `<span class="vis-icon">${visual.icon}</span>`)
                   .join('');
    const g2 = Array
                   .from(
                       {length: visual.b},
                       () => `<span class="vis-icon">${visual.icon}</span>`)
                   .join('');
    return `<div class="visual-aid visual-groups">
        <div class="vis-group group-a">${g1}</div>
        <span class="vis-op">+</span>
        <div class="vis-group group-b">${g2}</div>
      </div>`;
  }
  if (visual.type === 'sub_cross') {
    const items = [];
    for (let i = 0; i < visual.a; i++) {
      const crossed = i >= visual.a - visual.b ? 'crossed' : '';
      items.push(`<span class="vis-icon ${crossed}">${visual.icon}</span>`);
    }
    return `<div class="visual-aid visual-count">${items.join('')}</div>`;
  }
  if (visual.type === 'ten_frame') {
    const cells = [];
    for (let i = 0; i < visual.total; i++) {
      const filled = i < visual.filled ? 'filled' : 'empty';
      cells.push(`<div class="ten-cell ${filled}"><span></span></div>`);
    }
    return `<div class="visual-aid ten-frame">${cells.join('')}</div>`;
  }
  if (visual.type === 'array') {
    const rows = [];
    for (let r = 0; r < visual.rows; r++) {
      const dots = Array
                       .from(
                           {length: visual.cols},
                           () => '<span class="array-dot"></span>')
                       .join('');
      rows.push(`<div class="array-row">${dots}</div>`);
    }
    return `<div class="visual-aid dot-array">${rows.join('')}</div>`;
  }
  if (visual.type === 'rect') {
    const w = 110;
    const h = Math.max(46, Math.round((visual.height / visual.width) * w));
    const clampedH = Math.min(72, Math.max(42, h));
    return `<div class="visual-aid visual-rect">
        <svg width="${w + 56}" height="${clampedH + 34}" viewBox="0 0 ${
        w + 56} ${clampedH + 34}">
          <rect x="28" y="20" width="${w}" height="${
        clampedH}" rx="4" fill="#dbeafe" stroke="#2563eb" stroke-width="3"/>
          <text x="${
        28 +
        w / 2}" y="14" text-anchor="middle" font-size="14" font-weight="800" fill="#1e3a8a">${
        visual.width}</text>
          <text x="14" y="${
        20 + clampedH / 2 +
        5}" text-anchor="middle" font-size="14" font-weight="800" fill="#1e3a8a">${
        visual.height}</text>
        </svg>
      </div>`;
  }
  if (visual.type === 'fraction_bar') {
    const segs = [];
    for (let i = 0; i < visual.den; i++) {
      segs.push(
          `<div class="frac-seg ${i < visual.num ? 'shaded' : ''}"></div>`);
    }
    return `<div class="visual-aid frac-bar">${segs.join('')}</div>`;
  }
  return '';
}

function renderProblemCard() {
  const p = state.race.currentProblem;
  if (!p) return;
  const topicEl = $('problem-topic');
  const promptEl = $('problem-prompt');
  const visualEl = $('problem-visual');
  const inputHintEl = $('input-format-hint');
  const hintBox = $('problem-hint-box');

  if (topicEl) topicEl.textContent = p.topic;
  if (promptEl) promptEl.textContent = p.prompt;
  if (visualEl) {
    visualEl.innerHTML = renderVisualAid(p.visual);
    visualEl.classList.toggle('has-visual', Boolean(p.visual));
  }
  if (inputHintEl) {
    inputHintEl.textContent = p.inputHint || '';
    inputHintEl.classList.toggle('visible', Boolean(p.inputHint));
  }
  if (hintBox) {
    hintBox.textContent = `💡 ${p.hint}`;
    hintBox.classList.toggle('visible', state.race.hintVisible);
  }
  renderRaceFeedback();
  renderKeypadExtras();
  renderAnswerBox();
}

function renderRaceFeedback() {
  const feedbackEl = $('race-feedback');
  if (feedbackEl) {
    feedbackEl.textContent = state.race.feedbackMessage || '';
    feedbackEl.className = `race-feedback ${state.race.feedbackKind || ''}`;
  }
}

function renderAnswerBox() {
  const display = $('answer-display');
  const goBtn = $('key-go');
  if (display) {
    display.value = state.race.inputBuffer;
    display.classList.toggle('has-value', state.race.inputBuffer.length > 0);
  }
  if (goBtn) {
    goBtn.disabled = state.race.inputBuffer.trim().length === 0;
  }
}

function renderKeypadExtras() {
  const extras = MathEngine.getGradeKeypadExtras(state.gradeId);
  const extrasRow = $('keypad-extras');
  const minusKey = $('key-minus');
  const dotKey = $('key-dot');
  const slashKey = $('key-slash');
  if (minusKey) minusKey.hidden = !extras.minus;
  if (dotKey) dotKey.hidden = !extras.decimal;
  if (slashKey) slashKey.hidden = !extras.slash;
  if (extrasRow) {
    extrasRow.hidden = !extras.minus && !extras.decimal && !extras.slash;
  }
}

function renderRaceTrack() {
  if (!Track) return;
  Track.updateTrack({
    animalId: state.avatar.animalId,
    colors: state.avatar.colors,
    accessories: state.avatar.accessories,
    progressRatio: getProgressRatio(),
    turbo: state.race.turboActive,
    pose: state.race.pose,
    won: state.race.status === 'WON',
  });
}

function renderRaceAll() {
  renderRaceHud();
  renderRaceTrack();
  renderProblemCard();
  renderSoundButtons();
}

function renderResults() {
  const won = state.race.status === 'WON';
  const animal = Avatars.getAnimal(state.avatar.animalId);
  const grade = MathEngine.getGradeInfo(state.gradeId);
  const playerName = getDisplayPlayerName();
  const accuracy = getAccuracy();
  const pct = Math.round(getProgressRatio() * 100);
  const lbRes = state.race.leaderboardResult;

  const badge = $('results-badge');
  const heading = $('results-heading');
  const sub = $('results-subtitle');
  const avatarBox = $('results-avatar');
  const statsBox = $('results-stats');
  const recapBox = $('results-recap');
  const lbBox = $('results-leaderboard');

  if (badge) {
    if (won && lbRes && lbRes.isNewRecord) {
      badge.textContent = '🎉 NEW #1 RECORD!';
      badge.className = 'results-badge record';
    } else if (won && lbRes && lbRes.isTopThree) {
      badge.textContent = `🏅 TOP 3 FINISH (#${lbRes.rank})!`;
      badge.className = 'results-badge won';
    } else if (won) {
      badge.textContent =
          accuracy >= 90 ? '🏆 GOLD TROPHY' : '🥇 FINISH LINE CHAMPION';
      badge.className = 'results-badge won';
    } else {
      badge.textContent = '⏱️ TIME\'S UP — GREAT HUSTLE!';
      badge.className = 'results-badge timeup';
    }
  }
  if (heading) {
    const who = playerName !== animal.racerName ?
        `${playerName} & ${animal.racerName}` :
        animal.racerName;
    heading.textContent = won ? `${who} Crossed the Finish Line!` :
                                `${who} Ran ${pct}% of the Track!`;
  }
  if (sub) {
    const topicSuffix = state.topicId !== 'ALL' ?
        ` (${MathEngine.getTopicLabel(state.gradeId, state.topicId)})` :
        '';
    sub.textContent = won ?
        `Finished ${grade.label}${topicSuffix} with ${
            formatTime(state.race.timeLeftSec)} still on the clock!` :
        `So close! Give ${animal.racerName} another run to beat the clock!`;
  }
  if (avatarBox) {
    avatarBox.innerHTML = Avatars.renderAvatarSVG(
        state.avatar.animalId,
        state.avatar.colors,
        state.avatar.accessories,
        {
          pose: won ? 'victory' : 'idle',
          turbo: won,
          interactive: false,
          className: 'results-avatar-svg'
        },
    );
  }
  if (statsBox) {
    const formattedTime = Leaderboard ?
        Leaderboard.formatElapsedMs(state.race.elapsedMs) :
        formatTime(state.race.elapsedSec);
    statsBox.innerHTML = `
        <div class="stat-card">
          <div class="stat-val">${state.race.solvedCount}</div>
          <div class="stat-label">Problems Solved</div>
        </div>
        <div class="stat-card">
          <div class="stat-val">${accuracy}%</div>
          <div class="stat-label">Accuracy</div>
        </div>
        <div class="stat-card">
          <div class="stat-val">${state.race.bestStreak} 🔥</div>
          <div class="stat-label">Best Streak</div>
        </div>
        <div class="stat-card">
          <div class="stat-val">${formattedTime}</div>
          <div class="stat-label">Race Time</div>
        </div>
      `;
  }

  // "Problems to Remember" learning recap
  if (recapBox) {
    const missed = state.race.missedProblems || [];
    if (missed.length > 0) {
      const itemsHtml = missed
                            .map(
                                (m) => `
          <div class="recap-item">
            <span class="recap-prompt">${escapeHtml(m.prompt)}</span>
            <span class="recap-answer">→ <strong>${
                                    escapeHtml(m.answer)}</strong></span>
          </div>
        `).join('');
      recapBox.innerHTML = `
          <div class="recap-card">
            <h3>🧠 Problems to Remember</h3>
            <div class="recap-list">${itemsHtml}</div>
          </div>`;
    } else if (state.race.solvedCount > 0) {
      recapBox.innerHTML =
          `<div class="recap-flawless">✨ Flawless Run — Zero Stumbles!</div>`;
    } else {
      recapBox.innerHTML = '';
    }
  }

  // Embedded Top-5 Leaderboard for this Grade + Timer
  if (lbBox && Leaderboard) {
    const top5 = Leaderboard.getEntries({
      gradeId: state.gradeId,
      durationSec: state.durationSec,
      limit: 5,
    });
    const currentId = lbRes && lbRes.entry ? lbRes.entry.id : null;
    const durMins = Math.round(state.durationSec / 60);
    lbBox.innerHTML = `
        <div class="results-lb-header">
          <h3>🏆 ${Leaderboard.escapeHtml(grade.label)} · ${
        durMins} min Leaderboard</h3>
          <button type="button" id="btn-results-full-lb" class="btn-link">All Boards →</button>
        </div>
        <div class="lb-list">
          ${renderLeaderboardRows(top5, currentId, false)}
        </div>
      `;
    const fullBtn = $('btn-results-full-lb');
    if (fullBtn) {
      fullBtn.addEventListener('click', () => {
        openLeaderboardModal(state.gradeId, state.durationSec);
      });
    }
  }
}

// =========================================================================
// DOM EVENT BINDINGS
// =========================================================================
function bindEvents() {
  if (typeof document === 'undefined') return;

  const nameInput = $('player-name-input');
  if (nameInput) {
    nameInput.addEventListener('input', (e) => {
      setPlayerName(e.target.value);
    });
  }

  const animalPicker = $('animal-picker');
  if (animalPicker) {
    animalPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-animal]');
      if (btn) selectAnimal(btn.dataset.animal);
    });
  }

  const avatarCanvas = $('avatar-canvas');
  const zoneHint = $('paint-zone-hint');
  if (avatarCanvas) {
    avatarCanvas.addEventListener('click', (e) => {
      const zoneEl = e.target.closest('[data-zone]');
      if (!zoneEl) return;
      paintZone(zoneEl.dataset.zone);
      avatarCanvas.classList.remove('pop-paint');
      void avatarCanvas.offsetWidth;
      avatarCanvas.classList.add('pop-paint');
    });
    avatarCanvas.addEventListener('mousemove', (e) => {
      const zoneEl = e.target.closest('[data-zone]');
      if (zoneHint) {
        zoneHint.textContent = zoneEl ?
            `🎨 Tap to color: ${zoneEl.dataset.label || zoneEl.dataset.zone}` :
            '👆 Tap any part of your animal to color it!';
      }
    });
    avatarCanvas.addEventListener('mouseleave', () => {
      if (zoneHint) {
        zoneHint.textContent = '👆 Tap any part of your animal to color it!';
      }
    });
  }

  const zoneChips = $('zone-chips');
  if (zoneChips) {
    zoneChips.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-zone-chip]');
      if (chip) paintZone(chip.dataset.zoneChip);
    });
  }

  const palette = $('color-palette');
  if (palette) {
    palette.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-color]');
      if (btn) selectColor(btn.dataset.color);
    });
    palette.addEventListener('input', (e) => {
      if (e.target && e.target.id === 'custom-color-input') {
        selectColor(e.target.value);
      }
    });
  }

  const accBar = $('accessory-bar');
  if (accBar) {
    accBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-acc]');
      if (btn) toggleAccessory(btn.dataset.acc);
    });
  }

  const btnRandom = $('btn-randomize');
  if (btnRandom) btnRandom.addEventListener('click', randomizeCurrentAvatar);
  const btnReset = $('btn-reset-colors');
  if (btnReset) btnReset.addEventListener('click', resetAvatarColors);
  const btnStart = $('btn-start-race');
  if (btnStart) btnStart.addEventListener('click', () => startRace());

  const gradePicker = $('grade-picker');
  if (gradePicker) {
    gradePicker.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-grade]');
      if (btn) selectGrade(btn.dataset.grade);
    });
  }
  const topicPicker = $('topic-picker');
  if (topicPicker) {
    topicPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-topic]');
      if (btn) selectTopic(btn.dataset.topic);
    });
  }
  const durationPicker = $('duration-picker');
  if (durationPicker) {
    durationPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-duration]');
      if (btn) selectDuration(Number(btn.dataset.duration));
    });
  }

  const s1 = $('btn-sound-studio');
  const s2 = $('btn-sound-race');
  if (s1)
    s1.addEventListener('click', (e) => {
      toggleMute();
      e.currentTarget.blur();
    });
  if (s2)
    s2.addEventListener('click', (e) => {
      toggleMute();
      e.currentTarget.blur();
    });

  const btnOpenLb = $('btn-open-leaderboard');
  if (btnOpenLb) {
    btnOpenLb.addEventListener('click', () => {
      openLeaderboardModal(state.gradeId, state.durationSec);
    });
  }
  const btnCloseLb = $('btn-close-leaderboard');
  if (btnCloseLb) btnCloseLb.addEventListener('click', closeLeaderboardModal);
  const lbModal = $('leaderboard-modal');
  if (lbModal) {
    lbModal.addEventListener('click', (e) => {
      if (e.target === lbModal) closeLeaderboardModal();
    });
  }
  const lbGradeFilters = $('lb-grade-filters');
  if (lbGradeFilters) {
    lbGradeFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lb-grade]');
      if (!btn) return;
      lbFilter.gradeId = btn.dataset.lbGrade;
      lbFilter.confirmClear = false;
      renderLeaderboardModal();
    });
  }
  const lbDurFilters = $('lb-duration-filters');
  if (lbDurFilters) {
    lbDurFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lb-dur]');
      if (!btn) return;
      const val = btn.dataset.lbDur;
      lbFilter.durationSec = val === 'ALL' ? 'ALL' : Number(val);
      lbFilter.confirmClear = false;
      renderLeaderboardModal();
    });
  }
  const btnLbClear = $('btn-lb-clear');
  if (btnLbClear) {
    btnLbClear.addEventListener('click', () => {
      if (!lbFilter.confirmClear) {
        lbFilter.confirmClear = true;
        renderLeaderboardModal();
        if (clearConfirmTimerId) clearTimeout(clearConfirmTimerId);
        clearConfirmTimerId = setTimeout(() => {
          lbFilter.confirmClear = false;
          renderLeaderboardModal();
        }, 4000);
      } else {
        if (Leaderboard) {
          Leaderboard.clearBucket({
            gradeId: lbFilter.gradeId,
            durationSec: lbFilter.durationSec,
          });
        }
        lbFilter.confirmClear = false;
        renderLeaderboardModal();
        if (state.screen === 'RESULTS') renderResults();
      }
    });
  }

  // Race HUD & Pause buttons (blur after click so Space never re-triggers)
  const btnQuit = $('btn-quit-race');
  if (btnQuit) btnQuit.addEventListener('click', returnToStudio);
  const btnPause = $('btn-pause-race');
  if (btnPause)
    btnPause.addEventListener('click', (e) => {
      togglePause();
      e.currentTarget.blur();
    });
  const btnResume = $('btn-resume-race');
  if (btnResume) btnResume.addEventListener('click', resumeRace);
  const btnPauseRestart = $('btn-pause-restart');
  if (btnPauseRestart)
    btnPauseRestart.addEventListener('click', () => startRace());
  const btnPauseStudio = $('btn-pause-studio');
  if (btnPauseStudio) btnPauseStudio.addEventListener('click', returnToStudio);
  const btnHint = $('btn-hint');
  if (btnHint)
    btnHint.addEventListener('click', (e) => {
      showHint();
      e.currentTarget.blur();
    });

  const keypad = $('race-keypad');
  if (keypad) {
    keypad.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      btn.blur();
      if (btn.dataset.key) {
        appendKey(btn.dataset.key);
      } else if (btn.id === 'key-back') {
        backspaceKey();
      } else if (btn.id === 'key-go') {
        submitAnswer();
      }
    });
  }

  const btnAgain = $('btn-race-again');
  if (btnAgain) btnAgain.addEventListener('click', () => startRace());
  const btnBackStudio = $('btn-back-studio');
  if (btnBackStudio) btnBackStudio.addEventListener('click', returnToStudio);

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    // Close leaderboard modal on Escape
    const modal = $('leaderboard-modal');
    if (modal && modal.classList.contains('visible')) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLeaderboardModal();
      }
      return;
    }

    if (state.screen !== 'RACE') return;

    if (state.race.status === 'PAUSED') {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Enter' ||
          e.key === 'Escape') {
        e.preventDefault();
        resumeRace();
      }
      return;
    }

    if (state.race.status !== 'RACING') return;

    const k = e.key;
    const extras = MathEngine.getGradeKeypadExtras(state.gradeId);

    if (/^\d$/.test(k)) {
      e.preventDefault();
      appendKey(k);
    } else if (k === '-' && extras.minus) {
      e.preventDefault();
      appendKey('-');
    } else if (k === '.' && extras.decimal) {
      e.preventDefault();
      appendKey('.');
    } else if (k === '/' && extras.slash) {
      e.preventDefault();
      appendKey('/');
    } else if (k === 'Backspace') {
      e.preventDefault();
      backspaceKey();
    } else if (k === 'Escape' || k === 'Delete') {
      e.preventDefault();
      clearInput();
    } else if (k === 'Enter') {
      e.preventDefault();
      submitAnswer();
    } else if (k === 'h' || k === 'H') {
      e.preventDefault();
      showHint();
    } else if (k === 'p' || k === 'P') {
      e.preventDefault();
      pauseRace();
    }
  });
}

function init() {
  loadPreferences();
  bindEvents();
  renderScreenVisibility();
  renderStudio();
}

function resetForTesting() {
  clearAllTimers();
  raceStartMs = 0;
  pausedAccumMs = 0;
  pauseStartMs = null;
  lastWarnedSec = -1;
  lbFilter.gradeId = '2';
  lbFilter.durationSec = 180;
  lbFilter.confirmClear = false;
  const fresh = makeInitialState();
  state.screen = fresh.screen;
  state.playerName = fresh.playerName;
  state.avatar = fresh.avatar;
  state.gradeId = fresh.gradeId;
  state.topicId = fresh.topicId;
  state.durationSec = fresh.durationSec;
  state.muted = fresh.muted;
  state.race = fresh.race;
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'complete' ||
      document.readyState === 'interactive') {
    init();
  } else if (window.addEventListener) {
    window.addEventListener('DOMContentLoaded', init);
  }
}

const api = {
  state,
  DURATION_PRESETS,
  TURBO_STREAK_THRESHOLD,
  init,
  loadPreferences,
  setPlayerName,
  selectAnimal,
  selectColor,
  paintZone,
  toggleAccessory,
  randomizeCurrentAvatar,
  resetAvatarColors,
  selectGrade,
  selectTopic,
  selectDuration,
  toggleMute,
  startRace,
  pauseRace,
  resumeRace,
  togglePause,
  submitAnswer,
  showHint,
  appendKey,
  backspaceKey,
  clearInput,
  openLeaderboardModal,
  closeLeaderboardModal,
  returnToStudio,
  formatTime,
  getProgressRatio,
  resetForTesting,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
root.MathRaceGame = api;
})(typeof window !== 'undefined' ? window : globalThis);
