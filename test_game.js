/**
 * @fileoverview Automated unit tests for Math Race avatars, K-7 math engine,
 * local leaderboard, track rendering, and race state machine.
 */

const assert = require('assert');

/**
 * Creates a lightweight mock DOMTokenList.
 * @return {!Object}
 */
function makeClassList() {
  const classes = new Set();
  return {
    add(...names) {
      names.forEach((n) => classes.add(n));
    },
    remove(...names) {
      names.forEach((n) => classes.delete(n));
    },
    toggle(name, force) {
      if (force === undefined) {
        if (classes.has(name))
          classes.delete(name);
        else
          classes.add(name);
      } else if (force) {
        classes.add(name);
      } else {
        classes.delete(name);
      }
    },
    contains(name) {
      return classes.has(name);
    },
  };
}

const elements = {};
/**
 * Creates a mock DOM element tracking innerHTML updates and child nodes.
 * @param {string} id Element id or tag name.
 * @return {!Object}
 */
function makeEl(id) {
  let innerHtmlVal = '';
  let innerHtmlSets = 0;
  const children = [];
  return {
    id,
    get innerHTML() {
      return innerHtmlVal;
    },
    set innerHTML(val) {
      innerHtmlVal = String(val);
      innerHtmlSets += 1;
      children.length = 0;
    },
    get _innerHTMLSets() {
      return innerHtmlSets;
    },
    _resetInnerHTMLSets() {
      innerHtmlSets = 0;
    },
    children,
    parentNode: null,
    appendChild(child) {
      child.parentNode = this;
      children.push(child);
      return child;
    },
    removeChild(child) {
      const idx = children.indexOf(child);
      if (idx >= 0) children.splice(idx, 1);
      child.parentNode = null;
      return child;
    },
    textContent: '',
    value: '',
    disabled: false,
    hidden: false,
    offsetWidth: 100,
    style: {},
    dataset: {},
    classList: makeClassList(),
    listeners: {},
    addEventListener(ev, fn) {
      if (!this.listeners[ev]) this.listeners[ev] = [];
      this.listeners[ev].push(fn);
    },
    dispatchEvent(ev, payload) {
      const list = this.listeners[ev] || [];
      for (const fn of list) fn(payload || {});
    },
    focus() {},
    blur() {},
    select() {},
    querySelectorAll() {
      return [];
    },
    querySelector() {
      return null;
    },
    setAttribute(k, v) {
      this[k] = v;
    },
    getAttribute(k) {
      return this[k] ?? null;
    },
  };
}

const storageData = {};
let storageThrowMode = false;
global.localStorage = {
  getItem(k) {
    if (storageThrowMode) throw new Error('Storage denied');
    return Object.prototype.hasOwnProperty.call(storageData, k) ?
        storageData[k] :
        null;
  },
  setItem(k, v) {
    if (storageThrowMode) throw new Error('Quota exceeded');
    storageData[k] = String(v);
  },
  removeItem(k) {
    if (storageThrowMode) throw new Error('Storage denied');
    delete storageData[k];
  },
  clear() {
    for (const k of Object.keys(storageData)) delete storageData[k];
  },
};

let fakeNowMs = 1700000000000;
const RealDateNow = Date.now;
/**
 * Mock wall clock for deterministic timer tests.
 * @return {number}
 */
Date.now = () => fakeNowMs;
/**
 * Advances the mock wall clock.
 * @param {number} ms Milliseconds to advance.
 */
function advanceClockMs(ms) {
  fakeNowMs += ms;
}

let nextTimerId = 1;
const activeIntervals = new Map();
const activeTimeouts = new Map();

/**
 * Registers a mock interval callback.
 * @param {function()} cb Interval callback.
 * @param {number} ms Interval period.
 * @return {number} Timer id.
 */
global.setInterval = (cb, ms) => {
  const id = nextTimerId++;
  activeIntervals.set(id, {cb, ms});
  return id;
};
/**
 * Clears a mock interval.
 * @param {number} id Timer id.
 */
global.clearInterval = (id) => {
  activeIntervals.delete(id);
};
/**
 * Registers a mock timeout callback.
 * @param {function()} cb Timeout callback.
 * @param {number} ms Timeout delay.
 * @return {number} Timer id.
 */
global.setTimeout = (cb, ms) => {
  const id = nextTimerId++;
  activeTimeouts.set(id, {cb, ms});
  return id;
};
/**
 * Clears a mock timeout.
 * @param {number} id Timer id.
 */
global.clearTimeout = (id) => {
  activeTimeouts.delete(id);
};

/** Flushes one wave of pending mock timeouts. */
function flushTimeouts() {
  const pending = Array.from(activeTimeouts.entries());
  activeTimeouts.clear();
  for (const [, t] of pending) {
    t.cb();
  }
}

/**
 * Advances the mock clock and invokes all active intervals.
 * @param {number=} times Number of ticks.
 * @param {number=} stepMs Milliseconds per tick.
 */
function tickIntervals(times = 1, stepMs = 1000) {
  for (let i = 0; i < times; i++) {
    advanceClockMs(stepMs);
    for (const [, t] of Array.from(activeIntervals.entries())) {
      t.cb();
    }
  }
}

const docListeners = {};
global.window = {
  addEventListener() {},
  AudioContext: null,
  webkitAudioContext: null,
};

global.document = {
  readyState: 'loading',
  getElementById(id) {
    if (!elements[id]) elements[id] = makeEl(id);
    return elements[id];
  },
  querySelectorAll() {
    return [];
  },
  querySelector() {
    return null;
  },
  createElement(tag) {
    return makeEl(tag);
  },
  addEventListener(ev, fn) {
    if (!docListeners[ev]) docListeners[ev] = [];
    docListeners[ev].push(fn);
  },
};

/**
 * Dispatches a synthetic document keydown event.
 * @param {string} key KeyboardEvent.key value.
 * @return {boolean} Whether preventDefault was invoked.
 */
function pressKey(key) {
  let prevented = false;
  const ev = {
    key,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    preventDefault() {
      prevented = true;
    },
  };
  for (const fn of (docListeners.keydown || [])) fn(ev);
  return prevented;
}

/**
 * Mock requestAnimationFrame no-op.
 * @return {number}
 */
global.requestAnimationFrame = () => 0;
/** Mock cancelAnimationFrame no-op. */
global.cancelAnimationFrame = () => {};

const Avatars = require('./avatars.js');
const MathEngine = require('./math_engine.js');
const AudioMod = require('./audio.js');
const TrackMod = require('./track.js');
const Leaderboard = require('./leaderboard.js');
global.window.MathRaceAvatars = Avatars;
global.window.MathRaceMath = MathEngine;
global.window.MathRaceAudio = AudioMod;
global.window.MathRaceTrack = TrackMod;
global.window.MathRaceLeaderboard = Leaderboard;
const Game = require('./game.js');

/**
 * Independent oracle validating generated math problems against their visual
 * descriptors and prompt equations (never relying solely on self-equality).
 * @param {!Object} p Generated problem object.
 */
function verifyProblemOracle(p) {
  if (p.visual) {
    if (p.visual.type === 'count') {
      assert.strictEqual(
          p.answer, p.visual.count, `count mismatch: ${p.prompt}`);
    } else if (p.visual.type === 'add_groups') {
      assert.strictEqual(
          p.answer, p.visual.a + p.visual.b,
          `add_groups mismatch: ${p.prompt}`);
    } else if (p.visual.type === 'sub_cross') {
      assert.strictEqual(
          p.answer, p.visual.a - p.visual.b, `sub_cross mismatch: ${p.prompt}`);
    } else if (p.visual.type === 'ten_frame') {
      assert.strictEqual(
          p.visual.filled + p.answer, p.visual.total,
          `ten_frame mismatch: ${p.prompt}`);
    } else if (p.visual.type === 'array') {
      assert.strictEqual(
          p.answer, p.visual.rows * p.visual.cols,
          `array mismatch: ${p.prompt}`);
    } else if (p.visual.type === 'rect') {
      const expected = p.topic === 'Area' ?
          p.visual.width * p.visual.height :
          2 * (p.visual.width + p.visual.height);
      assert.strictEqual(p.answer, expected, `rect mismatch: ${p.prompt}`);
    } else if (p.visual.type === 'fraction_bar') {
      assert(
          MathEngine.checkAnswer(`${p.visual.num}/${p.visual.den}`, p),
          `fraction_bar mismatch: ${p.prompt}`);
    }
  }

  // Independent prompt-level arithmetic verification for symbolic prompts
  const mAdd =
      p.prompt.match(/^(-?\d+(?:\.\d+)?)\s*\+\s*(\d+(?:\.\d+)?)\s*=\s*\?$/);
  if (mAdd) {
    const sum = Number((Number(mAdd[1]) + Number(mAdd[2])).toFixed(4));
    assert(
        MathEngine.checkAnswer(String(sum), p),
        `add oracle failed: ${p.prompt} -> ${p.answer}`);
  }
  const mSub =
      p.prompt.match(/^(-?\d+(?:\.\d+)?)\s*−\s*(\d+(?:\.\d+)?)\s*=\s*\?$/);
  if (mSub) {
    const diff = Number((Number(mSub[1]) - Number(mSub[2])).toFixed(4));
    assert(
        MathEngine.checkAnswer(String(diff), p),
        `sub oracle failed: ${p.prompt} -> ${p.answer}`);
  }
  const mMul = p.prompt.match(/^(\d+(?:\.\d+)?)\s*×\s*(\d+)\s*=\s*\?$/);
  if (mMul) {
    const prod = Number((Number(mMul[1]) * Number(mMul[2])).toFixed(4));
    assert(
        MathEngine.checkAnswer(String(prod), p),
        `mul oracle failed: ${p.prompt} -> ${p.answer}`);
  }
  const mDiv = p.prompt.match(/^(\d+)\s*÷\s*(\d+)\s*=\s*\?$/);
  if (mDiv) {
    assert.strictEqual(
        Number(mDiv[1]) / Number(mDiv[2]), Number(p.answer),
        `div oracle failed: ${p.prompt}`);
  }
  const mPct = p.prompt.match(/^(\d+)%\s+of\s+(\d+)\s*=\s*\?$/);
  if (mPct) {
    assert.strictEqual(
        (Number(mPct[1]) * Number(mPct[2])) / 100, Number(p.answer),
        `percent oracle failed: ${p.prompt}`);
  }
  const mEq2 = p.prompt.match(
      /^Solve for x:\s+(\d+)x\s+([+−])\s+(\d+)\s*=\s*(−?\d+)$/);
  if (mEq2) {
    const a = Number(mEq2[1]);
    const op = mEq2[2];
    const b = Number(mEq2[3]);
    const rhs = Number(mEq2[4].replace('−', '-'));
    const x = Number(p.answer);
    const lhs = op === '+' ? a * x + b : a * x - b;
    assert.strictEqual(
        lhs, rhs, `2-step eq oracle failed: ${p.prompt} (x=${x})`);
  }
  const mVol = p.prompt.match(/^Volume of a (\d+) × (\d+) × (\d+) box\?$/);
  if (mVol) {
    assert.strictEqual(
        Number(mVol[1]) * Number(mVol[2]) * Number(mVol[3]), Number(p.answer),
        `volume oracle failed: ${p.prompt}`);
  }
}

let passed = 0;
let failed = 0;

/**
 * Resets all shared mock state and executes a single isolated test case.
 * @param {string} name Test case description.
 * @param {function()} fn Test body.
 */
function runTest(name, fn) {
  storageThrowMode = false;
  global.localStorage.clear();
  for (const k of Object.keys(elements)) delete elements[k];
  for (const k of Object.keys(docListeners)) delete docListeners[k];
  activeIntervals.clear();
  activeTimeouts.clear();
  fakeNowMs = 1700000000000;
  AudioMod.setMuted(false);
  Game.resetForTesting();
  try {
    fn();
    console.log(`✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ FAIL: ${name}`);
    console.error('  ', err.message || err);
    failed++;
  } finally {
    storageThrowMode = false;
  }
}

// ============================================================
// 1. AVATAR CATALOG & COLORING STUDIO TESTS
// ============================================================
console.log('\n--- Testing Avatars & Tap-to-Color SVG ---');

runTest('At least 6 distinct animal avatars with metadata and zones', () => {
  assert(Array.isArray(Avatars.ANIMALS), 'ANIMALS must be an array');
  assert(Avatars.ANIMALS.length >= 6);
  const ids = new Set();
  for (const animal of Avatars.ANIMALS) {
    assert(animal.id && !ids.has(animal.id));
    ids.add(animal.id);
    assert(animal.name && animal.racerName);
    assert(Array.isArray(animal.zones) && animal.zones.length >= 5);
    for (const z of animal.zones) {
      assert(z.id && z.label && z.defaultColor);
    }
  }
});

runTest(
    'Every animal SVG exposes all its colorable data-zone attributes and custom colors',
    () => {
      for (const animal of Avatars.ANIMALS) {
        const customColors = Avatars.getDefaultColors(animal.id);
        const firstZone = animal.zones[0].id;
        customColors[firstZone] = '#ff00aa';
        const svg = Avatars.renderAvatarSVG(
            animal.id, customColors, {
              cape: true,
              sunglasses: true,
              crown: true,
              headband: true,
            },
            {pose: 'running', turbo: true, interactive: true});

        assert(svg.includes('<svg'));
        assert(svg.includes('#ff00aa'));
        for (const z of animal.zones) {
          assert(
              svg.includes(`data-zone="${z.id}"`),
              `${animal.id} missing ${z.id}`);
        }
        assert(svg.includes('data-zone="cape"'));
        assert(svg.includes('data-zone="sunglasses"'));
        assert(svg.includes('data-zone="crown"'));
        assert(svg.includes('data-zone="headband"'));
      }
    });

runTest('Accessories are omitted when toggled off', () => {
  const animalId = Avatars.ANIMALS[0].id;
  const colors = Avatars.getDefaultColors(animalId);
  const svg = Avatars.renderAvatarSVG(
      animalId, colors,
      {cape: false, sunglasses: false, crown: false, headband: false});
  assert(!svg.includes('data-zone="cape"'));
  assert(!svg.includes('data-zone="sunglasses"'));
  assert(!svg.includes('data-zone="crown"'));
  assert(!svg.includes('data-zone="headband"'));
});

runTest(
    'Palette has vibrant crayon colors and randomizer creates valid colors',
    () => {
      assert(Array.isArray(Avatars.PALETTE) && Avatars.PALETTE.length >= 12);
      const randomized = Avatars.randomizeAvatar(Avatars.ANIMALS[0].id);
      for (const z of Avatars.ANIMALS[0].zones) {
        assert(/^#[0-9a-fA-F]{6}$/.test(randomized.colors[z.id]));
      }
    });

// ============================================================
// 2. K-7 MATH ENGINE & TOPIC FILTER TESTS
// ============================================================
console.log('\n--- Testing K-7 Math Curriculum Engine & Topic Filters ---');

runTest(
    'Supports all grades from Kindergarten (K) through 7th Grade (7)', () => {
      assert.deepStrictEqual(
          MathEngine.GRADES.map((g) => g.id),
          ['K', '1', '2', '3', '4', '5', '6', '7']);
      for (const g of MathEngine.GRADES) {
        assert(g.label && g.shortLabel && g.description);
      }
    });

for (const gradeId of ['K', '1', '2', '3', '4', '5', '6', '7']) {
  runTest(
      `Grade ${gradeId} generates 200 valid oracle-verified problems`, () => {
        const seenTopics = new Set();
        let prevSignature = null;
        let consecutiveDupes = 0;

        for (let i = 0; i < 200; i++) {
          const p = MathEngine.generateProblem(gradeId, prevSignature);
          assert(
              p && typeof p.prompt === 'string' && p.prompt.trim().length > 0);
          assert(typeof p.hint === 'string' && p.hint.trim().length > 0);
          assert(typeof p.topic === 'string' && p.topic.trim().length > 0);
          assert(['integer', 'decimal', 'fraction'].includes(p.answerType));
          verifyProblemOracle(p);
          assert.strictEqual(MathEngine.checkAnswer(String(p.answer), p), true);

          const wrongCandidate = p.answerType === 'fraction' ?
              '999/1000' :
              String(Number(p.answer) + 17);
          assert.strictEqual(MathEngine.checkAnswer(wrongCandidate, p), false);

          if (p.signature === prevSignature) consecutiveDupes++;
          prevSignature = p.signature;
          seenTopics.add(p.topic);

          if (gradeId === 'K') {
            assert.strictEqual(p.answerType, 'integer');
            assert(
                Number.isInteger(p.answer) && p.answer >= 0 && p.answer <= 20);
          }
          if (gradeId === '1') {
            assert.strictEqual(p.answerType, 'integer');
            assert(
                Number.isInteger(p.answer) && p.answer >= 0 && p.answer <= 100);
          }
          if (gradeId === '2') {
            assert.strictEqual(p.answerType, 'integer');
            assert(Number.isInteger(p.answer) && p.answer >= 0);
          }
        }

        assert(seenTopics.size >= 3);
        assert.strictEqual(consecutiveDupes, 0);
      });

  runTest(`Grade ${gradeId} topic filters expose ALL + focused topics`, () => {
    const topics = MathEngine.getTopicsForGrade(gradeId);
    assert(Array.isArray(topics) && topics.length >= 6);
    assert.strictEqual(topics[0].id, 'ALL');
    for (const t of topics.slice(1)) {
      for (let i = 0; i < 15; i++) {
        const p = MathEngine.generateProblem(gradeId, null, t.id);
        assert.strictEqual(p.topicId, t.id);
        verifyProblemOracle(p);
      }
    }
  });
}

runTest(
    'Deterministic avoidSignature retries past duplicate on narrow topic',
    () => {
      const realRandom = Math.random;
      try {
        // Sequence: first two calls yield a=1 (duplicate of K:make10:1), third
        // yields a=5
        const seq = [0.0, 0.0, 0.5];
        let idx = 0;
        Math.random = () => seq[Math.min(idx++, seq.length - 1)];
        const first = MathEngine.generateProblem('K', null, 'make_ten');
        assert.strictEqual(first.signature, 'K:make10:1');
        const second =
            MathEngine.generateProblem('K', first.signature, 'make_ten');
        assert.notStrictEqual(second.signature, first.signature);
        assert.strictEqual(second.answer, 5);
      } finally {
        Math.random = realRandom;
      }
    });

runTest(
    'Answer parser, large-fraction non-overflow, and formatFraction edge cases',
    () => {
      const fracProblem = {answer: '3/4', answerType: 'fraction'};
      assert.strictEqual(MathEngine.checkAnswer('3/4', fracProblem), true);
      assert.strictEqual(MathEngine.checkAnswer(' 3 / 4 ', fracProblem), true);
      assert.strictEqual(MathEngine.checkAnswer('6/8', fracProblem), true);
      assert.strictEqual(MathEngine.checkAnswer('0.75', fracProblem), true);
      assert.strictEqual(MathEngine.checkAnswer('.75', fracProblem), true);
      assert.strictEqual(MathEngine.checkAnswer('2/3', fracProblem), false);
      // Regression for LR-6: large-fraction cross-multiply overflow must NOT
      // pass
      assert.strictEqual(
          MathEngine.checkAnswer(
              '6755399441055743/9007199254740991', fracProblem),
          false);

      // Currency, degree, en-dash, signed & zero fractions
      assert.strictEqual(MathEngine.checkAnswer('$48', {answer: 48}), true);
      assert.strictEqual(MathEngine.checkAnswer('60°', {answer: 60}), true);
      assert.strictEqual(MathEngine.checkAnswer('\u20138', {answer: -8}), true);
      assert.strictEqual(MathEngine.checkAnswer('\u22128', {answer: -8}), true);
      assert.strictEqual(
          MathEngine.checkAnswer('-3/4', {answer: '-3/4'}), true);
      assert.strictEqual(
          MathEngine.checkAnswer('3/-4', {answer: '-3/4'}), true);
      assert.strictEqual(
          MathEngine.checkAnswer('-3/-4', {answer: '3/4'}), true);
      assert.strictEqual(MathEngine.checkAnswer('0/5', {answer: 0}), true);
      assert.strictEqual(MathEngine.checkAnswer('4.50', {answer: 4.5}), true);
      assert.strictEqual(MathEngine.checkAnswer('9/2', {answer: 4.5}), true);

      // Malformed & out-of-range inputs safely fail
      for (const bad
               of [null,
                   undefined,
                   '',
                   '   ',
                   '$',
                   '°',
                   '-',
                   '.',
                   '/',
                   '3/0',
                   '3/4/5',
                   'abc',
                   '1..2',
                   '--3',
                   'NaN',
                   'Infinity',
                   '0.1234567890',
                   '99999999999999999999',
      ]) {
        assert.strictEqual(MathEngine.checkAnswer(bad, fracProblem), false);
      }

      // formatFraction direct coverage
      assert.strictEqual(MathEngine.formatFraction(6, 8), '3/4');
      assert.strictEqual(MathEngine.formatFraction(6, 3), '2');
      assert.strictEqual(MathEngine.formatFraction(3, -6), '-1/2');
      assert.strictEqual(MathEngine.formatFraction(0, 5), '0');
      assert.strictEqual(MathEngine.formatFraction(5, 0), '0');
    });

runTest('Keypad capabilities match all grades K-7 and invalid fallback', () => {
  assert.deepStrictEqual(
      MathEngine.getGradeKeypadExtras('K'),
      {minus: false, decimal: false, slash: false});
  assert.deepStrictEqual(
      MathEngine.getGradeKeypadExtras('1'),
      {minus: false, decimal: false, slash: false});
  assert.deepStrictEqual(
      MathEngine.getGradeKeypadExtras('2'),
      {minus: false, decimal: false, slash: false});
  assert.deepStrictEqual(
      MathEngine.getGradeKeypadExtras('3'),
      {minus: false, decimal: false, slash: true});
  assert.deepStrictEqual(
      MathEngine.getGradeKeypadExtras('4'),
      {minus: false, decimal: true, slash: true});
  assert.deepStrictEqual(
      MathEngine.getGradeKeypadExtras('5'),
      {minus: false, decimal: true, slash: true});
  assert.deepStrictEqual(
      MathEngine.getGradeKeypadExtras('6'),
      {minus: true, decimal: true, slash: true});
  assert.deepStrictEqual(
      MathEngine.getGradeKeypadExtras('7'),
      {minus: true, decimal: true, slash: true});
  assert.deepStrictEqual(
      MathEngine.getGradeKeypadExtras('UNKNOWN'),
      {minus: false, decimal: false, slash: false});
});

// ============================================================
// 3. LOCAL LEADERBOARD TESTS (UNMASKED COMPARATORS, CAPS, CLEAR, XSS)
// ============================================================
console.log('\n--- Testing Local Browser Leaderboard ---');

runTest(
    'Leaderboard ranks wins fastest-first even with lower accuracy/streak and breaks ties cleanly',
    () => {
      // Slower win with 100% accuracy & 15 streak
      Leaderboard.recordRun({
        playerName: 'SlowPerfect',
        gradeId: '3',
        durationSec: 180,
        won: true,
        elapsedMs: 90000,
        accuracy: 100,
        bestStreak: 15,
        solvedCount: 15,
        progressPct: 100,
      });
      advanceClockMs(1000);
      // Faster win with LOWER accuracy & streak MUST beat SlowPerfect (unmasks
      // elapsedMs)
      const fastRes = Leaderboard.recordRun({
        playerName: 'FastMessy',
        gradeId: '3',
        durationSec: 180,
        won: true,
        elapsedMs: 70000,
        accuracy: 80,
        bestStreak: 3,
        solvedCount: 12,
        progressPct: 100,
      });
      assert.strictEqual(fastRes.rank, 1);
      assert.strictEqual(fastRes.isNewRecord, true);

      // Tie on elapsedMs (70000): higher accuracy wins
      advanceClockMs(1000);
      Leaderboard.recordRun({
        playerName: 'FastBetterAcc',
        gradeId: '3',
        durationSec: 180,
        won: true,
        elapsedMs: 70000,
        accuracy: 95,
        bestStreak: 2,
        solvedCount: 12,
        progressPct: 100,
      });

      // Tie on elapsedMs (70000) & accuracy (95): higher bestStreak wins
      advanceClockMs(1000);
      Leaderboard.recordRun({
        playerName: 'FastBestStreak',
        gradeId: '3',
        durationSec: 180,
        won: true,
        elapsedMs: 70000,
        accuracy: 95,
        bestStreak: 9,
        solvedCount: 12,
        progressPct: 100,
      });

      // DNF with 100% accuracy and faster elapsedMs STILL ranks below
      // SlowPerfect (unmasks won)
      advanceClockMs(1000);
      Leaderboard.recordRun({
        playerName: 'DNFHighPct',
        gradeId: '3',
        durationSec: 180,
        won: false,
        elapsedMs: 180000,
        accuracy: 100,
        bestStreak: 8,
        solvedCount: 8,
        progressPct: 80,
      });
      advanceClockMs(1000);
      Leaderboard.recordRun({
        playerName: 'DNFMoreSolved',
        gradeId: '3',
        durationSec: 180,
        won: false,
        elapsedMs: 180000,
        accuracy: 70,
        bestStreak: 2,
        solvedCount: 10,
        progressPct: 80,
      });

      const ranked = Leaderboard.getEntries({gradeId: '3', durationSec: 180});
      assert.deepStrictEqual(ranked.map((e) => e.playerName), [
        'FastBestStreak', 'FastBetterAcc', 'FastMessy', 'SlowPerfect',
        'DNFMoreSolved', 'DNFHighPct'
      ]);
    });

runTest(
    'Leaderboard enforces MAX_PER_BUCKET=15 eviction, clearBucket modes, sanitizeName & formatElapsedMs',
    () => {
      for (let i = 1; i <= 15; i++) {
        advanceClockMs(10);
        Leaderboard.recordRun({
          playerName: `R${i}`,
          gradeId: '4',
          durationSec: 180,
          won: true,
          elapsedMs: 30000 + i * 1000,
          accuracy: 90,
          bestStreak: 3,
          solvedCount: 15,
          progressPct: 100,
        });
      }
      // 16th slower run is evicted cleanly
      const evicted = Leaderboard.recordRun({
        playerName: 'Evicted',
        gradeId: '4',
        durationSec: 180,
        won: true,
        elapsedMs: 170000,
        accuracy: 90,
        bestStreak: 1,
        solvedCount: 15,
        progressPct: 100,
      });
      assert.strictEqual(evicted.rank, null);
      assert.strictEqual(evicted.isTopThree, false);
      assert.strictEqual(
          Leaderboard.getEntries({gradeId: '4', durationSec: 180}).length, 15);

      // Add sibling buckets and verify all 4 clearBucket modes
      Leaderboard.recordRun({
        playerName: 'G4Sprint',
        gradeId: '4',
        durationSec: 120,
        won: true,
        elapsedMs: 40000
      });
      Leaderboard.recordRun({
        playerName: 'G5Classic',
        gradeId: '5',
        durationSec: 180,
        won: true,
        elapsedMs: 50000
      });
      Leaderboard.recordRun({
        playerName: 'G5Sprint',
        gradeId: '5',
        durationSec: 120,
        won: true,
        elapsedMs: 45000
      });

      Leaderboard.clearBucket({gradeId: '4', durationSec: 180});
      assert.strictEqual(
          Leaderboard.getEntries({gradeId: '4', durationSec: 180}).length, 0);
      assert.strictEqual(
          Leaderboard.getEntries({gradeId: '4', durationSec: 120}).length, 1);

      Leaderboard.clearBucket({gradeId: '5', durationSec: 'ALL'});
      assert.strictEqual(
          Leaderboard.getEntries({gradeId: '5', durationSec: 'ALL'}).length, 0);
      assert.strictEqual(
          Leaderboard.getEntries({gradeId: 'ALL', durationSec: 'ALL'}).length,
          1);

      Leaderboard.recordRun({
        playerName: 'G6Sprint',
        gradeId: '6',
        durationSec: 120,
        won: true,
        elapsedMs: 50000
      });
      Leaderboard.clearBucket({gradeId: 'ALL', durationSec: 120});
      assert.strictEqual(
          Leaderboard.getEntries({gradeId: 'ALL', durationSec: 'ALL'}).length,
          0);

      // sanitizeName & formatElapsedMs boundaries
      const blank = Leaderboard.recordRun({
        playerName: '   ',
        gradeId: 'K',
        durationSec: 120,
        won: true,
        elapsedMs: 0
      });
      assert.strictEqual(blank.entry.playerName, 'Racer');
      const longName = Leaderboard.recordRun({
        playerName: 'A'.repeat(40),
        gradeId: 'K',
        durationSec: 120,
        won: true,
        elapsedMs: 59950
      });
      assert.strictEqual(longName.entry.playerName.length, 24);

      assert.strictEqual(Leaderboard.formatElapsedMs(0), '0.0s');
      assert.strictEqual(Leaderboard.formatElapsedMs(41500), '41.5s');
      assert.strictEqual(Leaderboard.formatElapsedMs(59950), '1:00.0');
      assert.strictEqual(Leaderboard.formatElapsedMs(68200), '1:08.2');
    });

runTest(
    'XSS escaping and malformed localStorage recovery protect Leaderboard and Game',
    () => {
      // escapeHtml edge cases (including numeric 0 -> '0')
      assert.strictEqual(Leaderboard.escapeHtml(0), '0');
      assert.strictEqual(Leaderboard.escapeHtml(null), '');
      assert.strictEqual(Leaderboard.escapeHtml(undefined), '');
      assert.strictEqual(
          Leaderboard.escapeHtml('<img src=x onerror="alert(1)">&\''),
          '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;&#39;');

      // Corrupted leaderboard storage (null element, missing avatar, hostile
      // fields)
      localStorage.setItem(Leaderboard.STORAGE_KEY, JSON.stringify([
        null,
        'bad-string',
        {
          playerName: '<img src=x onerror=alert(1)>',
          gradeId: '2',
          durationSec: 180,
          won: false,
          progressPct: '<svg onload=alert(1)>',
          accuracy: '" onclick="alert(1)',
          bestStreak: '<b>9</b>',
          avatar: {animalId: 'fox', colors: {body: 'red" onclick="alert(1)'}},
        },
      ]));
      const loaded = Leaderboard.getEntries({gradeId: '2', durationSec: 180});
      assert.strictEqual(loaded.length, 1);
      assert.strictEqual(
          loaded[0].avatar.colors.body, undefined,
          'Invalid hex color must be stripped');
      assert.strictEqual(loaded[0].progressPct, 0);

      // Rendering modal with hostile entry must neutralize HTML & never throw
      Game.openLeaderboardModal('2', 180);
      const modalHtml = document.getElementById('lb-modal-list').innerHTML;
      assert(
          !modalHtml.includes('<img'), 'XSS tag leaked into leaderboard HTML');
      assert(
          !modalHtml.includes('<svg onload'),
          'XSS numeric field leaked into leaderboard HTML');
      assert(
          modalHtml.includes('&lt;img'), 'Escaped name should render safely');

      // Corrupted preferences storage (invalid JSON, invalid animalId, hostile
      // color, array accessories)
      localStorage.setItem('math_race_prefs_v1', '{not valid json');
      Game.loadPreferences();
      assert.strictEqual(Game.state.avatar.animalId, 'cheetah');

      localStorage.setItem('math_race_prefs_v1', JSON.stringify({
        animalId: 'nonexistent_beast',
        colors: {body: 'red;background:url(javascript:alert(1))'},
        accessories: ['not-an-object'],
        gradeId: '3',
        topicId: 'bogus_topic',
      }));
      Game.loadPreferences();
      assert.strictEqual(
          Game.state.avatar.animalId, 'cheetah',
          'Invalid animalId must be rejected');
      assert(
          /^#[0-9a-fA-F]{6}$/.test(Game.state.avatar.colors.body),
          'Hostile color must be rejected');
      assert.strictEqual(
          Game.state.topicId, 'ALL', 'Invalid topicId must fall back to ALL');

      // selectColor rejects hostile strings
      Game.selectColor('red" onclick="alert(1)');
      assert(/^#[0-9a-fA-F]{6}$/.test(Game.state.avatar.selectedColor));

      // Throwing localStorage does not crash
      storageThrowMode = true;
      assert.deepStrictEqual(
          Leaderboard.getEntries({gradeId: 'ALL', durationSec: 'ALL'}), []);
      Game.loadPreferences();
    });

// ============================================================
// 4. TRACK BUG FIX TESTS (SMOOTH ANIMATION, ALIGNMENT, CLEANUP)
// ============================================================
console.log('\n--- Testing Track Bug Fixes ---');

runTest(
    'Track aligns runner positions to milestone flags, caches SVG, and cleans burst/stumble timers',
    () => {
      const stage = document.getElementById('race-stage');
      TrackMod.initTrackDOM(stage);
      assert(stage.innerHTML.includes('left: 25.25%'));
      assert(stage.innerHTML.includes('left: 44.5%'));
      assert(stage.innerHTML.includes('left: 63.75%'));

      const wrap = document.getElementById('runner-wrap');
      const avatarEl = document.getElementById('runner-avatar');
      const arch = document.getElementById('finish-arch');
      avatarEl._resetInnerHTMLSets();
      const baseOpts = {
        animalId: 'cheetah',
        colors: Avatars.getDefaultColors('cheetah'),
        accessories: Avatars.getDefaultAccessories(),
        pose: 'running',
        turbo: false,
        won: false,
      };

      TrackMod.updateTrack(Object.assign({progressRatio: 0}, baseOpts));
      assert.strictEqual(wrap.style.left, '6.00%');
      assert.strictEqual(avatarEl._innerHTMLSets, 1);

      TrackMod.updateTrack(Object.assign({progressRatio: 0.25}, baseOpts));
      assert.strictEqual(wrap.style.left, '25.25%');
      TrackMod.updateTrack(Object.assign({progressRatio: 0.5}, baseOpts));
      assert.strictEqual(wrap.style.left, '44.50%');
      TrackMod.updateTrack(Object.assign({progressRatio: 0.75}, baseOpts));
      assert.strictEqual(wrap.style.left, '63.75%');
      assert.strictEqual(
          avatarEl._innerHTMLSets, 1,
          'Progress updates must not reset SVG animation');

      TrackMod.updateTrack(
          Object.assign({progressRatio: 0.85}, baseOpts, {turbo: true}));
      assert.strictEqual(avatarEl._innerHTMLSets, 2);
      assert.strictEqual(stage.classList.contains('turbo-mode'), true);
      assert.strictEqual(arch.classList.contains('near-finish'), true);

      TrackMod.updateTrack(
          Object.assign({progressRatio: 1}, baseOpts, {won: true}));
      assert.strictEqual(wrap.style.left, '88.00%');
      assert.strictEqual(stage.classList.contains('ribbon-broken'), true);

      // Trigger burst + popup, then cleanupTrackTimers must clear ALL timeouts
      // & classes
      TrackMod.triggerSprintBurst(true);
      TrackMod.spawnPopup('Zoom!', 'good');
      assert(activeTimeouts.size > 0);
      assert.strictEqual(wrap.classList.contains('is-bursting'), true);
      TrackMod.cleanupTrackTimers();
      assert.strictEqual(
          activeTimeouts.size, 0,
          'All ephemeral popup/dust/burst timeouts must clear');
      assert.strictEqual(wrap.classList.contains('is-bursting'), false);
    });

// ============================================================
// 5. RACE STATE MACHINE, COUNTDOWN, KEYPAD, PAUSE, RECAP & REGRESSIONS
// ============================================================
console.log(
    '\n--- Testing Race State Machine, Countdown, Keypad, Pause & Regressions ---');

runTest(
    'Studio avatar selection, player name, topic filter, and zone painting update state',
    () => {
      Game.selectAnimal('fox');
      assert.strictEqual(Game.state.avatar.animalId, 'fox');
      Game.setPlayerName('  Maya  ');
      assert.strictEqual(Game.state.playerName, 'Maya');
      Game.selectColor('#ff3b30');
      Game.paintZone('body');
      assert.strictEqual(Game.state.avatar.colors.body, '#ff3b30');
      Game.toggleAccessory('cape');
      assert.strictEqual(Game.state.avatar.accessories.cape, true);
      Game.toggleAccessory('cape');
      assert.strictEqual(Game.state.avatar.accessories.cape, false);
      Game.selectGrade('3');
      Game.selectTopic('mult');
      assert.strictEqual(Game.state.topicId, 'mult');
      Game.selectGrade('5');
      assert.strictEqual(Game.state.topicId, 'ALL');
    });

runTest(
    'Countdown sequence runs 3-2-1-GO!, blocks premature input/pause, and cancels cleanly',
    () => {
      Game.selectGrade('2');
      Game.selectDuration(120);
      Game.startRace({skipCountdown: false});
      assert.strictEqual(Game.state.race.status, 'COUNTDOWN');
      assert.strictEqual(
          document.getElementById('countdown-number').textContent, '3');

      // Premature submission & pause are ignored during countdown
      assert.strictEqual(Game.submitAnswer('5').ignored, true);
      Game.pauseRace();
      assert.strictEqual(Game.state.race.status, 'COUNTDOWN');

      // Advance clock during countdown — must NOT count toward elapsedMs
      advanceClockMs(5000);
      flushTimeouts();
      assert.strictEqual(
          document.getElementById('countdown-number').textContent, '2');
      flushTimeouts();
      assert.strictEqual(
          document.getElementById('countdown-number').textContent, '1');
      flushTimeouts();
      assert.strictEqual(
          document.getElementById('countdown-number').textContent, 'GO!');
      flushTimeouts();
      assert.strictEqual(Game.state.race.status, 'RACING');
      assert.strictEqual(Game.state.race.elapsedMs, 0);

      // Mid-countdown quit clears every timeout cleanly without calling
      // flushTimeouts
      Game.startRace({skipCountdown: false});
      assert(activeTimeouts.size > 0);
      Game.returnToStudio();
      assert.strictEqual(activeTimeouts.size, 0);
      assert.strictEqual(activeIntervals.size, 0);
    });

runTest(
    'Keypad buffer, grade-gated keydown events, and two-click clear confirmation work cleanly',
    () => {
      Game.init();
      Game.selectGrade('K');
      Game.startRace({skipCountdown: true});

      // Grade K hides keypad-extras row and blocks '-', '.', '/' keys
      assert.strictEqual(document.getElementById('keypad-extras').hidden, true);
      pressKey('-');
      pressKey('.');
      pressKey('/');
      assert.strictEqual(Game.state.race.inputBuffer, '');

      // Digits, Backspace, Escape, H (hint), P (pause/resume)
      pressKey('4');
      pressKey('2');
      assert.strictEqual(Game.state.race.inputBuffer, '42');
      pressKey('Backspace');
      assert.strictEqual(Game.state.race.inputBuffer, '4');
      pressKey('Escape');
      assert.strictEqual(Game.state.race.inputBuffer, '');
      pressKey('h');
      assert.strictEqual(Game.state.race.hintVisible, true);
      pressKey('p');
      assert.strictEqual(Game.state.race.status, 'PAUSED');
      pressKey('p');
      assert.strictEqual(Game.state.race.status, 'RACING');

      // Grade 6 enables -, ., / and buffer rules (leading 0., sign toggle,
      // 12-char cap, mutual exclusion)
      Game.selectGrade('6');
      Game.startRace({skipCountdown: true});
      assert.strictEqual(
          document.getElementById('keypad-extras').hidden, false);
      Game.appendKey('.');
      assert.strictEqual(Game.state.race.inputBuffer, '0.');
      Game.appendKey('.');  // duplicate ignored
      Game.appendKey('/');  // mutually exclusive with '.'
      Game.appendKey('5');
      assert.strictEqual(Game.state.race.inputBuffer, '0.5');
      Game.appendKey('-');  // toggles leading minus
      assert.strictEqual(Game.state.race.inputBuffer, '-0.5');
      Game.appendKey('-');  // toggles back
      assert.strictEqual(Game.state.race.inputBuffer, '0.5');
      Game.clearInput();
      for (let i = 0; i < 15; i++) Game.appendKey('9');
      assert.strictEqual(Game.state.race.inputBuffer.length, 12);

      // Buffer-backed submitAnswer() (without rawOverride)
      Game.clearInput();
      const ansStr = String(Game.state.race.currentProblem.answer);
      for (const ch of ansStr) Game.appendKey(ch);
      const res = Game.submitAnswer();
      assert.strictEqual(res.correct, true);

      // Two-click leaderboard clear confirmation
      Leaderboard.recordRun({
        playerName: 'KeepMe',
        gradeId: '6',
        durationSec: 180,
        won: true,
        elapsedMs: 50000
      });
      Game.openLeaderboardModal('6', 180);
      const clearBtn = document.getElementById('btn-lb-clear');
      clearBtn.dispatchEvent('click');
      assert.strictEqual(
          Leaderboard.getEntries({gradeId: '6', durationSec: 180}).length, 1,
          'First click must only arm confirmation');
      clearBtn.dispatchEvent('click');
      assert.strictEqual(
          Leaderboard.getEntries({gradeId: '6', durationSec: 180}).length, 0,
          'Second click must clear shown entries');
    });

runTest(
    'Topic filter constrains generated race problems to the selected topic',
    () => {
      Game.selectGrade('3');
      Game.selectTopic('mult');
      Game.startRace({skipCountdown: true});

      for (let i = 0; i < 6; i++) {
        const p = Game.state.race.currentProblem;
        assert.strictEqual(p.topicId, 'mult');
        Game.submitAnswer(String(p.answer));
      }
    });

runTest(
    'Correct answers advance runner; 3+ streak triggers Turbo Boost bonus distance',
    () => {
      Game.selectGrade('2');
      Game.selectDuration(180);
      Game.startRace({skipCountdown: true});

      for (let i = 0; i < 2; i++) {
        const res =
            Game.submitAnswer(String(Game.state.race.currentProblem.answer));
        assert.strictEqual(res.correct, true);
        assert.strictEqual(res.turboActive, false);
        assert.strictEqual(res.stepGain, 1);
      }
      assert.strictEqual(Game.state.race.progressSteps, 2);
      assert.strictEqual(Game.state.race.streak, 2);

      const res3 =
          Game.submitAnswer(String(Game.state.race.currentProblem.answer));
      assert.strictEqual(res3.correct, true);
      assert.strictEqual(res3.turboActive, true);
      assert(res3.stepGain > 1);
      assert.strictEqual(Game.state.race.streak, 3);
      assert.strictEqual(Game.state.race.turboActive, true);
    });

runTest(
    'Wrong answer stumbles cleanly, keeps hint hidden on miss #1, recovers pose, and logs recap',
    () => {
      Game.selectGrade('1');
      Game.startRace({skipCountdown: true});

      for (let i = 0; i < 3; i++) {
        Game.submitAnswer(String(Game.state.race.currentProblem.answer));
      }
      const progressBefore = Game.state.race.progressSteps;
      const problemBefore = Game.state.race.currentProblem;
      const wrongVal = String(Number(problemBefore.answer) + 99);

      // Miss #1: hint stays hidden, pose becomes stumble, streak resets
      const res = Game.submitAnswer(wrongVal);
      assert.strictEqual(res.correct, false);
      assert.strictEqual(Game.state.race.progressSteps, progressBefore);
      assert.strictEqual(
          Game.state.race.hintVisible, false,
          'Miss #1 must not auto-reveal hint');
      assert.strictEqual(Game.state.race.pose, 'stumble');
      assert.strictEqual(Game.state.race.streak, 0);

      // After 650ms timeout, pose recovers to running
      flushTimeouts();
      assert.strictEqual(Game.state.race.pose, 'running');

      // Miss #2: auto-reveals hint and deduplicates missedProblems entry
      Game.submitAnswer(wrongVal);
      assert.strictEqual(Game.state.race.hintVisible, true);
      assert.strictEqual(Game.state.race.missedProblems.length, 1);
      assert.strictEqual(Game.state.race.missedProblems[0].misses, 2);

      const retryRes = Game.submitAnswer(String(problemBefore.answer));
      assert.strictEqual(retryRes.correct, true);
      assert(Game.state.race.progressSteps > progressBefore);
    });

runTest(
    'Pause freezes timer even while interval ticks fire, and post-timeout submit/pause triggers TIME_UP',
    () => {
      Game.selectGrade('2');
      Game.selectDuration(120);
      Game.startRace({skipCountdown: true});

      tickIntervals(10, 1000);
      assert.strictEqual(Game.state.race.timeLeftSec, 110);

      Game.pauseRace();
      assert.strictEqual(Game.state.race.status, 'PAUSED');
      assert.strictEqual(
          Game.submitAnswer(String(Game.state.race.currentProblem.answer))
              .ignored,
          true);

      // Actually tick active intervals while paused to exercise interval pause
      // guard
      tickIntervals(30, 1000);
      assert.strictEqual(Game.state.race.timeLeftSec, 110);

      Game.resumeRace();
      assert.strictEqual(Game.state.race.status, 'RACING');
      tickIntervals(5, 1000);
      assert.strictEqual(Game.state.race.timeLeftSec, 105);

      // Regression for LR-3: timer expires between ticks -> submitAnswer must
      // trigger TIME_UP, not WON
      advanceClockMs(110000);
      const lateRes =
          Game.submitAnswer(String(Game.state.race.currentProblem.answer));
      assert.strictEqual(lateRes.ignored, true);
      assert.strictEqual(Game.state.race.status, 'TIME_UP');
      assert.strictEqual(Game.state.race.elapsedMs, 120000);
    });

runTest(
    'Winning clears .is-bursting, updates #race-feedback banner, and records 0.1s leaderboard entry',
    () => {
      Game.setPlayerName('Nikhil');
      Game.selectGrade('K');
      Game.selectDuration(120);
      Game.startRace({skipCountdown: true, instantResults: false});

      let guard = 0;
      while (Game.state.race.status === 'RACING' && guard < 100) {
        advanceClockMs(2450);
        Game.submitAnswer(String(Game.state.race.currentProblem.answer));
        guard++;
      }

      assert.strictEqual(Game.state.race.status, 'WON');
      assert.strictEqual(
          Game.state.screen, 'RACE',
          'Stays on RACE briefly for finish-line ribbon break');
      assert.strictEqual(activeIntervals.size, 0);
      assert.strictEqual(
          document.getElementById('runner-wrap')
              .classList.contains('is-bursting'),
          false, 'LR-1: .is-bursting must NOT override victoryHop on win');
      assert.strictEqual(
          document.getElementById('race-feedback').textContent,
          '🏆 FINISH LINE! YOU DID IT!!',
          'LR-2: #race-feedback must show victory banner during finish pause');
      assert(
          Game.state.race.elapsedMs > 0 && Game.state.race.elapsedMs <= 120000);
      assert.strictEqual(Game.state.race.leaderboardResult.rank, 1);
      assert.strictEqual(Game.state.race.leaderboardResult.isNewRecord, true);

      flushTimeouts();
      assert.strictEqual(Game.state.screen, 'RESULTS');

      const saved = Leaderboard.getEntries({gradeId: 'K', durationSec: 120});
      assert.strictEqual(saved.length, 1);
      assert.strictEqual(saved[0].playerName, 'Nikhil');
      assert.strictEqual(saved[0].elapsedMs, Game.state.race.elapsedMs);
    });

runTest(
    'Quitting or restarting mid-race clears ALL intervals and timeouts without leaks',
    () => {
      Game.selectGrade('2');
      Game.startRace({skipCountdown: true});
      // Schedule stumble + burst + popup timeouts
      Game.submitAnswer('999999');
      Game.submitAnswer(String(Game.state.race.currentProblem.answer));
      assert(activeIntervals.size > 0);
      assert(activeTimeouts.size > 0);

      Game.returnToStudio();
      assert.strictEqual(Game.state.screen, 'STUDIO');
      assert.strictEqual(activeIntervals.size, 0);
      assert.strictEqual(
          activeTimeouts.size, 0,
          'returnToStudio must clear all track & game timeouts');
    });

runTest('Switching animals preserves custom accessory colors and gear', () => {
  Game.selectAnimal('cheetah');
  Game.toggleAccessory('cape');
  Game.selectColor('#22d3ee');
  Game.paintZone('cape');
  assert.strictEqual(Game.state.avatar.colors.cape, '#22d3ee');

  Game.selectAnimal('dino');
  assert.strictEqual(Game.state.avatar.animalId, 'dino');
  assert.strictEqual(Game.state.avatar.accessories.cape, true);
  assert.strictEqual(Game.state.avatar.colors.cape, '#22d3ee');
});

Date.now = RealDateNow;
console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
console.log('🎉 All Math Race unit tests passed!');
