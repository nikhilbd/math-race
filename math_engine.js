/**
 * @fileoverview Math Race — K through 7th Grade Curriculum Engine & Exact
 * Answer Validator.
 *
 * Every generated problem is designed for typed answers (no multiple choice),
 * includes an encouraging step-by-step hint, optional visual aids, and exact
 * rational equivalence checking.
 */

/** @param {!Object} root */
(function(root) {
'use strict';

const GRADES = [
  {
    id: 'K',
    label: 'Kindergarten',
    shortLabel: 'K',
    ages: 'Ages 5–6',
    description:
        'Counting objects, visual addition & subtraction within 10, making 10',
    keypad: {minus: false, decimal: false, slash: false},
  },
  {
    id: '1',
    label: '1st Grade',
    shortLabel: '1st',
    ages: 'Ages 6–7',
    description:
        'Add & subtract within 20, missing addends, adding tens, skip counting',
    keypad: {minus: false, decimal: false, slash: false},
  },
  {
    id: '2',
    label: '2nd Grade',
    shortLabel: '2nd',
    ages: 'Ages 7–8',
    description:
        '2-digit add & subtract, equal groups, place value, doubles & halves',
    keypad: {minus: false, decimal: false, slash: false},
  },
  {
    id: '3',
    label: '3rd Grade',
    shortLabel: '3rd',
    ages: 'Ages 8–9',
    description:
        'Multiplication & division facts, 3-digit sums, area, simple fractions',
    keypad: {minus: false, decimal: false, slash: true},
  },
  {
    id: '4',
    label: '4th Grade',
    shortLabel: '4th',
    ages: 'Ages 9–10',
    description:
        'Multi-digit multiply & divide, like fractions, fraction of a number, tenths',
    keypad: {minus: false, decimal: true, slash: true},
  },
  {
    id: '5',
    label: '5th Grade',
    shortLabel: '5th',
    ages: 'Ages 10–11',
    description:
        '2-digit × 2-digit, PEMDAS, decimals, unlike fractions, powers of 10, volume',
    keypad: {minus: false, decimal: true, slash: true},
  },
  {
    id: '6',
    label: '6th Grade',
    shortLabel: '6th',
    ages: 'Ages 11–12',
    description:
        'Percentages, ratios, negative integers, exponents, 1-step equations, mean',
    keypad: {minus: true, decimal: true, slash: true},
  },
  {
    id: '7',
    label: '7th Grade',
    shortLabel: '7th',
    ages: 'Ages 12–13',
    description:
        '2-step equations, signed ops, percent change, proportions, angles, probability',
    keypad: {minus: true, decimal: true, slash: true},
  },
];

const GRADE_MAP = {};
for (const g of GRADES) GRADE_MAP[g.id] = g;

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function simplifyFraction(num, den) {
  if (den === 0) return null;
  if (den < 0) {
    num = -num;
    den = -den;
  }
  if (num === 0) return [0, 1];
  const g = gcd(num, den);
  return [num / g, den / g];
}

function formatFraction(num, den) {
  const s = simplifyFraction(num, den);
  if (!s) return '0';
  if (s[1] === 1) return String(s[0]);
  return `${s[0]}/${s[1]}`;
}

/**
 * Parses an integer, decimal, or fraction string into a normalized exact
 * rational pair [num, den] with den > 0 and gcd(|num|, den) === 1.
 * @param {string|number|null|undefined} raw Raw user or canonical answer.
 * @return {?Array<number>} Reduced [num, den] pair, or null if malformed.
 */
function parseRational(raw) {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim();
  if (!s) return null;

  // Normalize Unicode minus/en-dash and benign currency/degree wrappers.
  s = s.replace(/[\u2212\u2013]/g, '-');
  if (s.startsWith('$')) s = s.slice(1).trim();
  if (s.endsWith('°')) s = s.slice(0, -1).trim();
  if (!s) return null;

  // Fraction: optional sign + integer / optional sign + integer
  const fracMatch = s.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  if (fracMatch) {
    const num = parseInt(fracMatch[1], 10);
    const den = parseInt(fracMatch[2], 10);
    if (!Number.isSafeInteger(num) || !Number.isSafeInteger(den) || den === 0) {
      return null;
    }
    return simplifyFraction(num, den);
  }

  // Decimal or integer: e.g. -12, 4.5, .75, +3.0
  const decMatch = s.match(/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/);
  if (decMatch) {
    const sign = decMatch[1] === '-' ? -1 : 1;
    const wholePart = decMatch[2] || '0';
    const fracPart =
        decMatch[3] !== undefined ? decMatch[3] : (decMatch[4] || '');
    const scale = Math.pow(10, fracPart.length);
    if (!Number.isFinite(scale) || fracPart.length > 9) return null;
    const digits = parseInt(wholePart + fracPart, 10);
    if (!Number.isSafeInteger(digits)) return null;
    return simplifyFraction(sign * digits, scale);
  }

  return null;
}

function checkAnswer(userInput, problem) {
  if (!problem || problem.answer === undefined || problem.answer === null) {
    return false;
  }
  const parsedUser = parseRational(userInput);
  const parsedTarget = parseRational(problem.answer);
  if (!parsedUser || !parsedTarget) return false;
  return parsedUser[0] === parsedTarget[0] && parsedUser[1] === parsedTarget[1];
}

function getGradeInfo(gradeId) {
  return GRADE_MAP[gradeId] || GRADE_MAP['K'];
}

const GRADE_TOPICS = {
  'K': [
    {id: 'count', label: 'Counting'},
    {id: 'vis_add', label: 'Addition'},
    {id: 'vis_sub', label: 'Subtraction'},
    {id: 'missing_seq', label: 'Number Order'},
    {id: 'make_ten', label: 'Make 10'},
  ],
  '1': [
    {id: 'add20', label: 'Addition'},
    {id: 'sub20', label: 'Subtraction'},
    {id: 'add_tens', label: 'Adding Tens'},
    {id: 'missing_addend', label: 'Missing #'},
    {id: 'skip_count', label: 'Skip Counting'},
    {id: 'add_three', label: '3-Number Sum'},
  ],
  '2': [
    {id: 'add2d', label: '2-Digit Add'},
    {id: 'sub2d', label: '2-Digit Sub'},
    {id: 'equal_groups', label: 'Equal Groups'},
    {id: 'place_value', label: 'Place Value'},
    {id: 'double_half', label: 'Doubles/Halves'},
    {id: 'skip', label: 'Patterns'},
  ],
  '3': [
    {id: 'mult', label: 'Multiplication'},
    {id: 'div', label: 'Division'},
    {id: 'addsub3d', label: '3-Digit +/−'},
    {id: 'missing_factor', label: 'Missing Factor'},
    {id: 'rect_geo', label: 'Area & Perim.'},
    {id: 'vis_frac', label: 'Fractions'},
  ],
  '4': [
    {id: 'mul_multi', label: 'Multi-Digit ×'},
    {id: 'div_multi', label: 'Multi-Digit ÷'},
    {id: 'like_frac', label: 'Like Fractions'},
    {id: 'frac_of_whole', label: 'Fraction of #'},
    {id: 'dec_tenths', label: 'Decimals'},
    {id: 'two_step', label: '2-Step Math'},
  ],
  '5': [
    {id: 'mul2x2', label: '2-Digit × 2-Digit'},
    {id: 'pemdas', label: 'PEMDAS'},
    {id: 'decimals', label: 'Decimals'},
    {id: 'unlike_frac', label: 'Unlike Fractions'},
    {id: 'powers10', label: 'Powers of 10'},
    {id: 'volume', label: 'Volume'},
  ],
  '6': [
    {id: 'percent', label: 'Percentages'},
    {id: 'ratio', label: 'Ratios'},
    {id: 'negatives', label: 'Negatives'},
    {id: 'exponents', label: 'Exponents'},
    {id: 'one_step_eq', label: '1-Step Eq.'},
    {id: 'frac_mul_div', label: 'Fraction × / ÷'},
    {id: 'mean', label: 'Mean / Avg'},
  ],
  '7': [
    {id: 'two_step_eq', label: '2-Step Eq.'},
    {id: 'signed_ops', label: 'Signed Ops'},
    {id: 'percent_change', label: '% Change'},
    {id: 'proportion', label: 'Proportions'},
    {id: 'eval_expr', label: 'Expressions'},
    {id: 'angles', label: 'Angles'},
    {id: 'probability', label: 'Probability'},
  ],
};

function getTopicsForGrade(gradeId) {
  const list = GRADE_TOPICS[gradeId] || GRADE_TOPICS['K'];
  return [{id: 'ALL', label: 'All Topics'}].concat(
      list.map((t) => Object.assign({}, t)));
}

function getTopicLabel(gradeId, topicId) {
  if (!topicId || topicId === 'ALL') return 'All Topics';
  const list = GRADE_TOPICS[gradeId] || [];
  const found = list.find((t) => t.id === topicId);
  return found ? found.label : 'All Topics';
}

function getGradeKeypadExtras(gradeId) {
  return Object.assign({}, getGradeInfo(gradeId).keypad);
}

const COUNT_ICONS = [
  {emoji: '🍎', name: 'apples'},
  {emoji: '⭐', name: 'stars'},
  {emoji: '🎈', name: 'balloons'},
  {emoji: '🍓', name: 'strawberries'},
  {emoji: '🌼', name: 'flowers'},
  {emoji: '🧁', name: 'cupcakes'},
];

// =========================================================================
// KINDERGARTEN (K)
// =========================================================================
function genKindergarten(kind) {
  if (kind === 'count') {
    const item = pick(COUNT_ICONS);
    const n = randInt(2, 12);
    const countHint = n > 5 ?
        `The top row has 5 ${
            item.name}! Start at 5 and keep counting the rest.` :
        `Point and count each one slowly: 1, 2, 3...`;
    return {
      prompt: `How many ${item.name} do you see?`,
      answer: n,
      answerType: 'integer',
      topic: 'Counting',
      visual: {type: 'count', icon: item.emoji, count: n},
      hint: countHint,
      signature: `K:count:${n}:${item.name}`,
    };
  }

  if (kind === 'vis_add') {
    const item = pick(COUNT_ICONS);
    const a = randInt(1, 5);
    const b = randInt(1, Math.min(5, 10 - a));
    return {
      prompt: `${a} + ${b} = ?`,
      answer: a + b,
      answerType: 'integer',
      topic: 'Addition',
      visual: {type: 'add_groups', icon: item.emoji, a, b},
      hint: `Start with ${a}, then count ${b} more ${item.name}!`,
      signature: `K:add:${a}:${b}`,
    };
  }

  if (kind === 'vis_sub') {
    const item = pick(COUNT_ICONS);
    const a = randInt(3, 9);
    const b = randInt(1, a - 1);
    return {
      prompt: `${a} − ${b} = ?`,
      answer: a - b,
      answerType: 'integer',
      topic: 'Subtraction',
      visual: {type: 'sub_cross', icon: item.emoji, a, b},
      hint: `Count the ${item.name} that are NOT crossed out!`,
      signature: `K:sub:${a}:${b}`,
    };
  }

  if (kind === 'missing_seq') {
    const start = randInt(1, 15);
    const missingIdx = randInt(1, 3);
    const seq = [start, start + 1, start + 2, start + 3];
    const answer = seq[missingIdx];
    const shown = seq.map((v, i) => (i === missingIdx ? '?' : v)).join(', ');
    return {
      prompt: `What number is missing?  ${shown}`,
      answer,
      answerType: 'integer',
      topic: 'Number Order',
      hint:
          `Count forward from ${start}: what comes right after ${answer - 1}?`,
      signature: `K:seq:${start}:${missingIdx}`,
    };
  }

  if (kind === 'make_ten') {
    const a = randInt(1, 9);
    const ans = 10 - a;
    return {
      prompt: `${a} + ? = 10`,
      answer: ans,
      answerType: 'integer',
      topic: 'Make 10',
      visual: {type: 'ten_frame', filled: a, total: 10},
      hint:
          `Count the empty spots in the 10-frame to see how many more make 10!`,
      signature: `K:make10:${a}`,
    };
  }
  throw new Error(`Unknown Kindergarten topic: ${kind}`);
}

// =========================================================================
// 1ST GRADE
// =========================================================================
function genGrade1(kind) {
  if (kind === 'add20') {
    const a = randInt(4, 12);
    const b = randInt(3, 20 - a);
    return {
      prompt: `${a} + ${b} = ?`,
      answer: a + b,
      answerType: 'integer',
      topic: 'Addition',
      hint: `Start at the bigger number (${Math.max(a, b)}) and count up ${
          Math.min(a, b)}.`,
      signature: `1:add:${a}:${b}`,
    };
  }

  if (kind === 'sub20') {
    const a = randInt(9, 20);
    const b = randInt(2, Math.min(9, a - 1));
    return {
      prompt: `${a} − ${b} = ?`,
      answer: a - b,
      answerType: 'integer',
      topic: 'Subtraction',
      hint: `Count backward ${b} steps from ${a}, or think: ${b} + ? = ${a}.`,
      signature: `1:sub:${a}:${b}`,
    };
  }

  if (kind === 'add_tens') {
    const tensA = randInt(1, 6) * 10;
    const tensB = randInt(1, 3) * 10;
    const ones = randInt(0, 9);
    const left = tensA + ones;
    return {
      prompt: `${left} + ${tensB} = ?`,
      answer: left + tensB,
      answerType: 'integer',
      topic: 'Adding Tens',
      hint: `Add the tens first (${tensA} + ${tensB} = ${
          tensA + tensB}), and keep the ${ones} ones!`,
      signature: `1:tens:${left}:${tensB}`,
    };
  }

  if (kind === 'missing_addend') {
    const a = randInt(3, 10);
    const ans = randInt(2, 9);
    const total = a + ans;
    return {
      prompt: `${a} + ? = ${total}`,
      answer: ans,
      answerType: 'integer',
      topic: 'Missing Number',
      hint: `Count up from ${a} until you reach ${
          total}. How many hops did you take?`,
      signature: `1:miss:${a}:${total}`,
    };
  }

  if (kind === 'skip_count') {
    const step = pick([2, 5, 10]);
    const mult = randInt(1, step === 10 ? 5 : 6);
    const n1 = step * mult;
    const n2 = n1 + step;
    const n3 = n2 + step;
    const ans = n3 + step;
    return {
      prompt: `Count by ${step}s:  ${n1}, ${n2}, ${n3}, ?`,
      answer: ans,
      answerType: 'integer',
      topic: 'Skip Counting',
      hint: `Each number goes up by ${step}. Add ${step} to ${n3}!`,
      signature: `1:skip:${step}:${n1}`,
    };
  }

  if (kind === 'add_three') {
    const a = randInt(2, 6);
    const b = randInt(2, 6);
    const c = randInt(1, 6);
    return {
      prompt: `${a} + ${b} + ${c} = ?`,
      answer: a + b + c,
      answerType: 'integer',
      topic: '3-Number Sum',
      hint:
          `Add the first two numbers (${a} + ${b} = ${a + b}), then add ${c}!`,
      signature: `1:add3:${a}:${b}:${c}`,
    };
  }
  throw new Error(`Unknown Grade 1 topic: ${kind}`);
}

// =========================================================================
// 2ND GRADE
// =========================================================================
function genGrade2(kind) {
  if (kind === 'add2d') {
    const a = randInt(14, 68);
    const b = randInt(12, 55);
    return {
      prompt: `${a} + ${b} = ?`,
      answer: a + b,
      answerType: 'integer',
      topic: '2-Digit Addition',
      hint: `Add the tens (${Math.floor(a / 10) * 10} + ${
          Math.floor(b / 10) *
          10}), then add the ones (${a % 10} + ${b % 10})!`,
      signature: `2:add:${a}:${b}`,
    };
  }

  if (kind === 'sub2d') {
    const b = randInt(12, 48);
    const ans = randInt(11, 51);
    const a = b + ans;
    return {
      prompt: `${a} − ${b} = ?`,
      answer: ans,
      answerType: 'integer',
      topic: '2-Digit Subtraction',
      hint: `Subtract ${Math.floor(b / 10) * 10} from ${a} first (${
          a - Math.floor(b / 10) * 10}), then subtract ${b % 10}!`,
      signature: `2:sub:${a}:${b}`,
    };
  }

  if (kind === 'equal_groups') {
    const rows = randInt(2, 5);
    const cols = randInt(2, 5);
    return {
      prompt: `${rows} groups of ${cols} = ?`,
      answer: rows * cols,
      answerType: 'integer',
      topic: 'Equal Groups',
      visual: {type: 'array', rows, cols},
      hint: `Count by ${cols}s, ${rows} times (or count the dots in the grid)!`,
      signature: `2:grp:${rows}:${cols}`,
    };
  }

  if (kind === 'place_value') {
    const h = randInt(1, 7);
    const t = randInt(0, 9);
    const o = randInt(1, 9);
    const hUnit = h === 1 ? 'hundred' : 'hundreds';
    const tUnit = t === 1 ? 'ten' : 'tens';
    const oUnit = o === 1 ? 'one' : 'ones';
    return {
      prompt: `${h} ${hUnit} + ${t} ${tUnit} + ${o} ${oUnit} = ?`,
      answer: h * 100 + t * 10 + o,
      answerType: 'integer',
      topic: 'Place Value',
      hint: `Put ${h} in the hundreds spot, ${t} in the tens spot, and ${
          o} in the ones spot.`,
      signature: `2:pv:${h}:${t}:${o}`,
    };
  }

  if (kind === 'double_half') {
    if (Math.random() < 0.5) {
      const n = randInt(7, 35);
      return {
        prompt: `What is double ${n}?`,
        answer: n * 2,
        answerType: 'integer',
        topic: 'Doubles',
        hint: `Double means adding the number to itself: ${n} + ${n}.`,
        signature: `2:dbl:${n}`,
      };
    }
    const half = randInt(5, 25);
    const n = half * 2;
    return {
      prompt: `What is half of ${n}?`,
      answer: half,
      answerType: 'integer',
      topic: 'Halves',
      hint: `Split ${n} into two equal pieces: what number plus itself equals ${
          n}?`,
      signature: `2:hlf:${n}`,
    };
  }

  if (kind === 'skip') {
    const step = pick([3, 4, 5]);
    const start = step * randInt(2, 7);
    return {
      prompt:
          `What comes next?  ${start}, ${start + step}, ${start + 2 * step}, ?`,
      answer: start + 3 * step,
      answerType: 'integer',
      topic: 'Number Patterns',
      hint: `The pattern adds ${step} each time. Add ${step} to ${
          start + 2 * step}!`,
      signature: `2:skip:${step}:${start}`,
    };
  }
  throw new Error(`Unknown Grade 2 topic: ${kind}`);
}

// =========================================================================
// 3RD GRADE
// =========================================================================
function genGrade3(kind) {
  if (kind === 'mult') {
    const a = randInt(3, 12);
    const b = randInt(2, 12);
    return {
      prompt: `${a} × ${b} = ?`,
      answer: a * b,
      answerType: 'integer',
      topic: 'Multiplication',
      hint: `Think of ${a} groups of ${b}. (For example, ${a} × ${b - 1} = ${
          a * (b - 1)}, then add ${a} more!)`,
      signature: `3:mul:${a}:${b}`,
    };
  }

  if (kind === 'div') {
    const b = randInt(2, 11);
    const ans = randInt(2, 12);
    const a = b * ans;
    return {
      prompt: `${a} ÷ ${b} = ?`,
      answer: ans,
      answerType: 'integer',
      topic: 'Division',
      hint: `Flip it into multiplication: ${b} × ? = ${a}.`,
      signature: `3:div:${a}:${b}`,
    };
  }

  if (kind === 'addsub3d') {
    if (Math.random() < 0.5) {
      const a = randInt(125, 480);
      const b = randInt(115, 390);
      return {
        prompt: `${a} + ${b} = ?`,
        answer: a + b,
        answerType: 'integer',
        topic: '3-Digit Addition',
        hint: `Add hundreds (${Math.floor(a / 100) * 100} + ${
            Math.floor(b / 100) * 100}), then tens, then ones.`,
        signature: `3:add3:${a}:${b}`,
      };
    }
    const b = randInt(115, 320);
    const ans = randInt(110, 390);
    const a = b + ans;
    return {
      prompt: `${a} − ${b} = ?`,
      answer: ans,
      answerType: 'integer',
      topic: '3-Digit Subtraction',
      hint: `Subtract hundreds first (${a} − ${Math.floor(b / 100) * 100} = ${
          a - Math.floor(b / 100) * 100}), then subtract ${b % 100}.`,
      signature: `3:sub3:${a}:${b}`,
    };
  }

  if (kind === 'missing_factor') {
    const a = randInt(3, 9);
    const ans = randInt(3, 12);
    const prod = a * ans;
    return {
      prompt: `? × ${a} = ${prod}`,
      answer: ans,
      answerType: 'integer',
      topic: 'Missing Factor',
      hint: `Divide ${prod} by ${a}, or skip-count by ${a}s until you hit ${
          prod}!`,
      signature: `3:mf:${a}:${prod}`,
    };
  }

  if (kind === 'rect_geo') {
    const w = randInt(3, 10);
    const h = randInt(2, 8);
    if (Math.random() < 0.55) {
      return {
        prompt: `Area of a ${w} × ${h} rectangle?`,
        answer: w * h,
        answerType: 'integer',
        topic: 'Area',
        visual: {type: 'rect', width: w, height: h},
        hint: `Area = length × width, so multiply ${w} × ${h}.`,
        signature: `3:area:${w}:${h}`,
      };
    }
    return {
      prompt: `Perimeter of a ${w} × ${h} rectangle?`,
      answer: 2 * (w + h),
      answerType: 'integer',
      topic: 'Perimeter',
      visual: {type: 'rect', width: w, height: h},
      hint: `Add all 4 sides together: ${w} + ${h} + ${w} + ${h}.`,
      signature: `3:perim:${w}:${h}`,
    };
  }

  if (kind === 'vis_frac') {
    const den = pick([3, 4, 5, 6, 8]);
    const num = randInt(1, den - 1);
    return {
      prompt: `What fraction of the bar is shaded?`,
      answer: `${num}/${den}`,
      answerType: 'fraction',
      inputHint: 'Type a fraction like 3/4',
      topic: 'Fractions',
      visual: {type: 'fraction_bar', num, den},
      hint: `Put the shaded pieces (${num}) over the total pieces (${
          den}) with a slash: shaded/total.`,
      signature: `3:vfrac:${num}:${den}`,
    };
  }
  throw new Error(`Unknown Grade 3 topic: ${kind}`);
}

// =========================================================================
// 4TH GRADE
// =========================================================================
function genGrade4(kind) {
  if (kind === 'mul_multi') {
    const a = randInt(13, 64);
    const b = randInt(3, 9);
    const tens = Math.floor(a / 10) * 10;
    const ones = a % 10;
    return {
      prompt: `${a} × ${b} = ?`,
      answer: a * b,
      answerType: 'integer',
      topic: 'Multi-Digit Multiply',
      hint: `Break ${a} into ${tens} + ${ones}: multiply ${tens} × ${b} = ${
          tens * b}, then add ${ones} × ${b} = ${ones * b}!`,
      signature: `4:mul:${a}:${b}`,
    };
  }

  if (kind === 'div_multi') {
    const b = randInt(3, 9);
    const ans = randInt(12, 34);
    const a = b * ans;
    return {
      prompt: `${a} ÷ ${b} = ?`,
      answer: ans,
      answerType: 'integer',
      topic: 'Multi-Digit Division',
      hint: `Try splitting ${a}: ${b * 10} ÷ ${
          b} = 10, then divide what's left (${a - b * 10}) by ${b}.`,
      signature: `4:div:${a}:${b}`,
    };
  }

  if (kind === 'like_frac') {
    const den = pick([4, 5, 6, 8, 10]);
    if (Math.random() < 0.55) {
      const a = randInt(1, den - 2);
      const b = randInt(1, den - a);
      const ans = formatFraction(a + b, den);
      return {
        prompt: `${a}/${den} + ${b}/${den} = ?`,
        answer: ans,
        answerType: ans.includes('/') ? 'fraction' : 'integer',
        inputHint: 'Type like 3/4 (or a whole number)',
        topic: 'Like Fractions',
        hint: `The denominators match! Keep ${
            den} on the bottom and add the tops: ${a} + ${b}.`,
        signature: `4:fadd:${a}:${b}:${den}`,
      };
    }
    const a = randInt(2, den - 1);
    const b = randInt(1, a - 1);
    const ans = formatFraction(a - b, den);
    return {
      prompt: `${a}/${den} − ${b}/${den} = ?`,
      answer: ans,
      answerType: ans.includes('/') ? 'fraction' : 'integer',
      inputHint: 'Type like 1/4',
      topic: 'Like Fractions',
      hint: `Keep ${den} on the bottom and subtract the tops: ${a} − ${b}.`,
      signature: `4:fsub:${a}:${b}:${den}`,
    };
  }

  if (kind === 'frac_of_whole') {
    const den = pick([2, 3, 4, 5, 6]);
    const num = randInt(1, den - 1);
    const mult = randInt(3, 10);
    const whole = den * mult;
    return {
      prompt: `${num}/${den} of ${whole} = ?`,
      answer: num * mult,
      answerType: 'integer',
      topic: 'Fractions of Numbers',
      hint:
          `First divide ${whole} ÷ ${den} = ${mult}, then multiply by ${num}!`,
      signature: `4:fof:${num}:${den}:${whole}`,
    };
  }

  if (kind === 'dec_tenths') {
    const aTenths = randInt(12, 75);
    const bTenths = randInt(11, 45);
    if (Math.random() < 0.55) {
      const sum = (aTenths + bTenths) / 10;
      return {
        prompt:
            `${(aTenths / 10).toFixed(1)} + ${(bTenths / 10).toFixed(1)} = ?`,
        answer: Number(sum.toFixed(1)),
        answerType: Number.isInteger(sum) ? 'integer' : 'decimal',
        inputHint: 'Use . for decimals',
        topic: 'Decimals',
        hint:
            `Line up the decimal points and add the tenths first, then the whole numbers.`,
        signature: `4:dadd:${aTenths}:${bTenths}`,
      };
    }
    const big = Math.max(aTenths, bTenths) + 12;
    const small = Math.min(aTenths, bTenths);
    const diff = (big - small) / 10;
    return {
      prompt: `${(big / 10).toFixed(1)} − ${(small / 10).toFixed(1)} = ?`,
      answer: Number(diff.toFixed(1)),
      answerType: Number.isInteger(diff) ? 'integer' : 'decimal',
      inputHint: 'Use . for decimals',
      topic: 'Decimals',
      hint: `Think of ${(big / 10).toFixed(1)} as ${big} tenths minus ${
          small} tenths!`,
      signature: `4:dsub:${big}:${small}`,
    };
  }

  if (kind === 'two_step') {
    const a = randInt(4, 9);
    const b = randInt(3, 8);
    const c = randInt(6, 25);
    return {
      prompt: `(${a} × ${b}) + ${c} = ?`,
      answer: a * b + c,
      answerType: 'integer',
      topic: '2-Step Arithmetic',
      hint: `Solve inside the parentheses first: ${a} × ${b} = ${
          a * b}, then add ${c}.`,
      signature: `4:2step:${a}:${b}:${c}`,
    };
  }
  throw new Error(`Unknown Grade 4 topic: ${kind}`);
}

// =========================================================================
// 5TH GRADE
// =========================================================================
function genGrade5(kind) {
  if (kind === 'mul2x2') {
    const a = randInt(12, 28);
    const b = randInt(11, 24);
    const bTens = Math.floor(b / 10) * 10;
    const bOnes = b % 10;
    return {
      prompt: `${a} × ${b} = ?`,
      answer: a * b,
      answerType: 'integer',
      topic: '2-Digit Multiply',
      hint: `Split ${b} into ${bTens} + ${bOnes}: compute ${a} × ${bTens} = ${
          a * bTens} and ${a} × ${bOnes} = ${a * bOnes}, then add them!`,
      signature: `5:mul:${a}:${b}`,
    };
  }

  if (kind === 'pemdas') {
    const variant = randInt(0, 2);
    if (variant === 0) {
      const a = randInt(3, 15);
      const b = randInt(2, 9);
      const c = randInt(3, 9);
      return {
        prompt: `${a} + ${b} × ${c} = ?`,
        answer: a + b * c,
        answerType: 'integer',
        topic: 'Order of Operations',
        hint: `Remember PEMDAS! Multiply ${b} × ${c} FIRST, then add ${a}.`,
        signature: `5:pem0:${a}:${b}:${c}`,
      };
    }
    if (variant === 1) {
      const b = randInt(3, 9);
      const a = b + randInt(3, 12);
      const c = randInt(2, 7);
      return {
        prompt: `(${a} − ${b}) × ${c} = ?`,
        answer: (a - b) * c,
        answerType: 'integer',
        topic: 'Order of Operations',
        hint: `Do parentheses first: ${a} − ${b} = ${a - b}, then multiply by ${
            c}.`,
        signature: `5:pem1:${a}:${b}:${c}`,
      };
    }
    const d = randInt(2, 6);
    const q = randInt(3, 9);
    const b = d * q;
    const a = randInt(5, 20);
    return {
      prompt: `${a} + ${b} ÷ ${d} = ?`,
      answer: a + q,
      answerType: 'integer',
      topic: 'Order of Operations',
      hint: `Divide before adding: ${b} ÷ ${d} = ${q}, then add ${a}.`,
      signature: `5:pem2:${a}:${b}:${d}`,
    };
  }

  if (kind === 'decimals') {
    if (Math.random() < 0.5) {
      const a = randInt(115, 650);
      const b = randInt(110, 425);
      const ans = Number(((a + b) / 100).toFixed(2));
      return {
        prompt: `${(a / 100).toFixed(2)} + ${(b / 100).toFixed(2)} = ?`,
        answer: ans,
        answerType: Number.isInteger(ans) ? 'integer' : 'decimal',
        inputHint: 'Use . for decimals',
        topic: 'Decimal Operations',
        hint:
            `Add the hundredths, then tenths, then ones — keep the decimal point lined up!`,
        signature: `5:decadd:${a}:${b}`,
      };
    }
    const tenths = randInt(2, 18);
    const whole = randInt(2, 9);
    const ans = Number(((tenths * whole) / 10).toFixed(1));
    return {
      prompt: `${(tenths / 10).toFixed(1)} × ${whole} = ?`,
      answer: ans,
      answerType: Number.isInteger(ans) ? 'integer' : 'decimal',
      inputHint: 'Use . for decimals',
      topic: 'Decimal Multiply',
      hint: `Multiply ${tenths} × ${whole} = ${
          tenths * whole}, then shift the decimal point 1 place left!`,
      signature: `5:decmul:${tenths}:${whole}`,
    };
  }

  if (kind === 'unlike_frac') {
    const pairs = [
      [1, 2, 1, 4],
      [1, 2, 3, 4],
      [1, 2, 1, 6],
      [1, 3, 1, 6],
      [2, 3, 1, 6],
      [1, 4, 1, 8],
      [3, 4, 1, 8],
      [1, 2, 1, 3],
      [2, 3, 1, 4],
      [3, 5, 1, 10],
      [1, 2, 2, 5],
    ];
    const [n1, d1, n2, d2] = pick(pairs);
    const isAdd = Math.random() < 0.6 || (n1 * d2 <= n2 * d1);
    const lcd = (d1 * d2) / gcd(d1, d2);
    const m1 = (n1 * lcd) / d1;
    const m2 = (n2 * lcd) / d2;
    const num = isAdd ? m1 + m2 : m1 - m2;
    const ans = formatFraction(num, lcd);
    return {
      prompt: `${n1}/${d1} ${isAdd ? '+' : '−'} ${n2}/${d2} = ?`,
      answer: ans,
      answerType: ans.includes('/') ? 'fraction' : 'integer',
      inputHint: 'Type fraction like 3/4',
      topic: 'Unlike Fractions',
      hint: `Use common denominator ${lcd}: rewrite as ${m1}/${lcd} ${
          isAdd ? '+' : '−'} ${m2}/${lcd}.`,
      signature: `5:ufrac:${n1}:${d1}:${isAdd ? '+' : '-'}:${n2}:${d2}`,
    };
  }

  if (kind === 'powers10') {
    const tenths = randInt(12, 95);
    const pow = pick([10, 100, 1000]);
    const ans = (tenths * pow) / 10;
    return {
      prompt: `${(tenths / 10).toFixed(1)} × ${pow} = ?`,
      answer: ans,
      answerType: 'integer',
      topic: 'Powers of 10',
      hint: `Multiplying by ${pow} shifts the decimal point ${
          Math.log10(pow)} place(s) to the right!`,
      signature: `5:p10:${tenths}:${pow}`,
    };
  }

  if (kind === 'volume') {
    const l = randInt(2, 8);
    const w = randInt(2, 6);
    const h = randInt(2, 6);
    return {
      prompt: `Volume of a ${l} × ${w} × ${h} box?`,
      answer: l * w * h,
      answerType: 'integer',
      topic: 'Volume',
      hint: `Volume = length × width × height. Multiply ${l} × ${w} = ${
          l * w}, then multiply by ${h}!`,
      signature: `5:vol:${l}:${w}:${h}`,
    };
  }
  throw new Error(`Unknown Grade 5 topic: ${kind}`);
}

// =========================================================================
// 6TH GRADE
// =========================================================================
function genGrade6(kind) {
  if (kind === 'percent') {
    const combos = [
      [10, [30, 50, 70, 90, 120, 150]],
      [20, [25, 40, 55, 75, 90, 120]],
      [25, [16, 24, 36, 48, 60, 80, 120]],
      [50, [18, 34, 52, 66, 84, 110]],
      [75, [12, 20, 28, 40, 60, 80]],
      [15, [20, 40, 60, 80, 100]],
      [30, [20, 40, 50, 70, 90, 120]],
    ];
    const [pct, bases] = pick(combos);
    const base = pick(bases);
    const ans = (pct * base) / 100;
    let pctHint = `10% of ${base} is ${base / 10}. Use that (or ${pct}/100 × ${
        base}) to find ${pct}%!`;
    if (pct === 50)
      pctHint = `50% means half! What is ${base} ÷ 2?`;
    else if (pct === 25)
      pctHint = `25% means one quarter! Divide ${base} by 4.`;
    else if (pct === 75)
      pctHint = `75% is three quarters! Find 1/4 of ${base} (${
          base / 4}), then multiply by 3.`;
    return {
      prompt: `${pct}% of ${base} = ?`,
      answer: ans,
      answerType: 'integer',
      topic: 'Percentages',
      hint: pctHint,
      signature: `6:pct:${pct}:${base}`,
    };
  }

  if (kind === 'ratio') {
    const a = randInt(2, 6);
    const b = randInt(2, 7);
    const k = randInt(2, 6);
    return {
      prompt: `Ratio:  ${a} : ${b} = ? : ${b * k}`,
      answer: a * k,
      answerType: 'integer',
      topic: 'Ratios',
      hint: `Notice ${b} was multiplied by ${k} to get ${b * k}. Multiply ${
          a} by ${k} too!`,
      signature: `6:rat:${a}:${b}:${k}`,
    };
  }

  if (kind === 'negatives') {
    const a = randInt(-15, 12);
    const b = randInt(3, 18);
    if (Math.random() < 0.5) {
      const ans = a + b;
      return {
        prompt: `${a < 0 ? `−${Math.abs(a)}` : a} + ${b} = ?`,
        answer: ans,
        answerType: 'integer',
        inputHint: 'Use - for negative numbers',
        topic: 'Negative Integers',
        hint: `Picture a number line: start at ${a} and move ${
            b} steps to the right.`,
        signature: `6:negadd:${a}:${b}`,
      };
    }
    const start = randInt(-10, 10);
    const ans = start - b;
    return {
      prompt: `${start < 0 ? `−${Math.abs(start)}` : start} − ${b} = ?`,
      answer: ans,
      answerType: 'integer',
      inputHint: 'Use - for negative numbers',
      topic: 'Negative Integers',
      hint:
          `Start at ${start} on a number line and move ${b} steps to the left.`,
      signature: `6:negsub:${start}:${b}`,
    };
  }

  if (kind === 'exponents') {
    const base = pick([2, 3, 4, 5, 6, 7, 8, 9]);
    const exp = base <= 3 ? randInt(3, 4) : 2;
    const sup = exp === 2 ? '²' : (exp === 3 ? '³' : '⁴');
    const extra = randInt(2, 15);
    const add = Math.random() < 0.5;
    const powVal = Math.pow(base, exp);
    const ans = add ? powVal + extra : powVal - extra;
    return {
      prompt: `${base}${sup} ${add ? '+' : '−'} ${extra} = ?`,
      answer: ans,
      answerType: 'integer',
      topic: 'Exponents',
      hint: `First evaluate ${base}${sup} (${
          Array(exp).fill(base).join(
              ' × ')} = ${powVal}), then ${add ? 'add' : 'subtract'} ${extra}.`,
      signature: `6:exp:${base}:${exp}:${add ? '+' : '-'}:${extra}`,
    };
  }

  if (kind === 'one_step_eq') {
    const type = randInt(0, 2);
    if (type === 0) {
      const x = randInt(4, 25);
      const add = randInt(5, 19);
      return {
        prompt: `Solve for x:   x + ${add} = ${x + add}`,
        answer: x,
        answerType: 'integer',
        topic: '1-Step Equations',
        hint: `Undo "+ ${add}" by subtracting ${add} from both sides!`,
        signature: `6:eq0:${x}:${add}`,
      };
    }
    if (type === 1) {
      const coeff = randInt(3, 12);
      const x = randInt(3, 12);
      return {
        prompt: `Solve for x:   ${coeff}x = ${coeff * x}`,
        answer: x,
        answerType: 'integer',
        topic: '1-Step Equations',
        hint: `Divide both sides by ${coeff} to get x by itself!`,
        signature: `6:eq1:${coeff}:${x}`,
      };
    }
    const div = randInt(3, 9);
    const q = randInt(3, 11);
    return {
      prompt: `Solve for x:   x / ${div} = ${q}`,
      answer: div * q,
      answerType: 'integer',
      topic: '1-Step Equations',
      hint: `Undo dividing by ${div} by multiplying both sides by ${div}!`,
      signature: `6:eq2:${div}:${q}`,
    };
  }

  if (kind === 'frac_mul_div') {
    const n1 = randInt(1, 5);
    const d1 = randInt(n1 + 1, 6);
    const n2 = randInt(1, 5);
    const d2 = randInt(n2 + 1, 6);
    if (Math.random() < 0.6) {
      const ans = formatFraction(n1 * n2, d1 * d2);
      return {
        prompt: `${n1}/${d1} × ${n2}/${d2} = ?`,
        answer: ans,
        answerType: ans.includes('/') ? 'fraction' : 'integer',
        inputHint: 'Type fraction like 2/5',
        topic: 'Fraction Multiply',
        hint: `Multiply straight across: (${n1} × ${n2}) / (${d1} × ${
            d2}), then simplify if you can!`,
        signature: `6:fmul:${n1}:${d1}:${n2}:${d2}`,
      };
    }
    const ans = formatFraction(n1 * d2, d1 * n2);
    return {
      prompt: `${n1}/${d1} ÷ ${n2}/${d2} = ?`,
      answer: ans,
      answerType: ans.includes('/') ? 'fraction' : 'integer',
      inputHint: 'Type fraction like 3/2',
      topic: 'Fraction Division',
      hint: `Keep-Change-Flip! Multiply ${n1}/${d1} × ${d2}/${n2}.`,
      signature: `6:fdiv:${n1}:${d1}:${n2}:${d2}`,
    };
  }

  if (kind === 'mean') {
    const mean = randInt(7, 25);
    const delta = randInt(2, 6);
    const nums = [mean - delta, mean, mean + delta];
    // Add slight asymmetry while preserving exact integer mean
    const shift = randInt(0, 2);
    const a = nums[0] - shift;
    const b = nums[1] + shift * 2;
    const c = nums[2] - shift;
    return {
      prompt: `Find the mean (average) of ${a}, ${b}, and ${c}`,
      answer: mean,
      answerType: 'integer',
      topic: 'Mean / Average',
      hint: `Add all three numbers (${a} + ${b} + ${c} = ${
          a + b + c}), then divide by 3!`,
      signature: `6:mean:${a}:${b}:${c}`,
    };
  }
  throw new Error(`Unknown Grade 6 topic: ${kind}`);
}

// =========================================================================
// 7TH GRADE
// =========================================================================
function genGrade7(kind) {
  if (kind === 'two_step_eq') {
    const a = randInt(2, 7);
    const x = pick([-8, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8, 9]);
    const b = randInt(3, 15);
    const isAdd = Math.random() < 0.5;
    const rhs = isAdd ? a * x + b : a * x - b;
    const rhsStr = rhs < 0 ? `−${Math.abs(rhs)}` : String(rhs);
    const step1 = isAdd ? rhs - b : rhs + b;
    return {
      prompt: `Solve for x:   ${a}x ${isAdd ? '+' : '−'} ${b} = ${rhsStr}`,
      answer: x,
      answerType: 'integer',
      inputHint: 'Use - if x is negative',
      topic: '2-Step Equations',
      hint:
          `First ${isAdd ? `subtract ${b}` : `add ${b}`} on both sides to get ${
              a}x = ${step1}. Then divide by ${a}!`,
      signature: `7:eq2:${a}:${isAdd ? '+' : '-'}:${b}:${x}`,
    };
  }

  if (kind === 'signed_ops') {
    const variant = randInt(0, 2);
    if (variant === 0) {
      const a = randInt(2, 9) * (Math.random() < 0.65 ? -1 : 1);
      const b = randInt(2, 9) * (a > 0 ? -1 : (Math.random() < 0.5 ? -1 : 1));
      const fmt = (n) => (n < 0 ? `(−${Math.abs(n)})` : String(n));
      return {
        prompt: `${fmt(a)} × ${fmt(b)} = ?`,
        answer: a * b,
        answerType: 'integer',
        inputHint: 'Use - for negative numbers',
        topic: 'Signed Multiplication',
        hint:
            `Same signs give a POSITIVE product; different signs give a NEGATIVE product!`,
        signature: `7:smul:${a}:${b}`,
      };
    }
    if (variant === 1) {
      const b = randInt(2, 9) * (Math.random() < 0.5 ? -1 : 1);
      const q = randInt(2, 11) * (b > 0 ? -1 : (Math.random() < 0.5 ? -1 : 1));
      const a = b * q;
      const fmt = (n) => (n < 0 ? `(−${Math.abs(n)})` : String(n));
      return {
        prompt: `${fmt(a)} ÷ ${fmt(b)} = ?`,
        answer: q,
        answerType: 'integer',
        inputHint: 'Use - for negative numbers',
        topic: 'Signed Division',
        hint: `Divide ${Math.abs(a)} ÷ ${
            Math.abs(
                b)} first, then check the sign: same signs → +, different signs → −.`,
        signature: `7:sdiv:${a}:${b}`,
      };
    }
    const a = -randInt(2, 7);
    const b = randInt(2, 6);
    const c = randInt(4, 15);
    return {
      prompt: `(−${Math.abs(a)}) × ${b} + ${c} = ?`,
      answer: a * b + c,
      answerType: 'integer',
      inputHint: 'Use - for negative numbers',
      topic: 'Signed Operations',
      hint: `Multiply first: (${a}) × ${b} = ${a * b}. Then add ${c}!`,
      signature: `7:scomb:${a}:${b}:${c}`,
    };
  }

  if (kind === 'percent_change') {
    const pct = pick([10, 20, 25, 30, 50]);
    const base = pick([20, 40, 60, 80, 100, 120]);
    const isDiscount = Math.random() < 0.55;
    const delta = (pct * base) / 100;
    if (isDiscount) {
      return {
        prompt: `A $${base} jacket is ${pct}% off. Sale price ($)?`,
        answer: base - delta,
        answerType: 'integer',
        topic: 'Percent Discount',
        hint: `Find ${pct}% of $${base} ($${delta}), then subtract $${
            delta} from $${base}!`,
        signature: `7:disc:${base}:${pct}`,
      };
    }
    return {
      prompt: `Increase ${base} by ${pct}%`,
      answer: base + delta,
      answerType: 'integer',
      topic: 'Percent Increase',
      hint: `${pct}% of ${base} is ${delta}. Add ${delta} to ${base}!`,
      signature: `7:inc:${base}:${pct}`,
    };
  }

  if (kind === 'proportion') {
    const num = randInt(2, 7);
    const den = randInt(2, 8);
    const k = randInt(2, 6);
    const ans = num * k;
    return {
      prompt: `Solve for x:   x / ${den * k} = ${num} / ${den}`,
      answer: ans,
      answerType: 'integer',
      topic: 'Proportions',
      hint: `Since ${den} × ${k} = ${den * k}, multiply the numerator ${
          num} by ${k} too!`,
      signature: `7:prop:${num}:${den}:${k}`,
    };
  }

  if (kind === 'eval_expr') {
    const a = randInt(2, 4);
    const x = randInt(2, 5);
    const b = randInt(3, 12);
    const isSub = Math.random() < 0.5;
    const sq = x * x;
    const ans = isSub ? a * sq - b : a * sq + b;
    return {
      prompt: `Evaluate  ${a}x² ${isSub ? '−' : '+'} ${b}  when x = ${x}`,
      answer: ans,
      answerType: 'integer',
      topic: 'Algebraic Expressions',
      hint: `Square x first (${x}² = ${sq}), multiply by ${a} (${
          a * sq}), then ${isSub ? 'subtract' : 'add'} ${b}.`,
      signature: `7:eval:${a}:${x}:${isSub ? '-' : '+'}:${b}`,
    };
  }

  if (kind === 'angles') {
    if (Math.random() < 0.6) {
      const a1 = randInt(28, 78);
      const a2 = randInt(30, 82);
      const ans = 180 - a1 - a2;
      return {
        prompt: `A triangle has angles ${a1}° and ${a2}°. Third angle (°)?`,
        answer: ans,
        answerType: 'integer',
        topic: 'Triangle Angles',
        hint: `Angles in a triangle always sum to 180°. Compute 180 − (${
            a1} + ${a2})!`,
        signature: `7:tri:${a1}:${a2}`,
      };
    }
    const a1 = randInt(32, 145);
    return {
      prompt: `Two angles are supplementary. One is ${a1}°. Other angle (°)?`,
      answer: 180 - a1,
      answerType: 'integer',
      topic: 'Supplementary Angles',
      hint: `Supplementary angles add up to 180°. Subtract ${a1} from 180!`,
      signature: `7:supp:${a1}`,
    };
  }

  if (kind === 'probability') {
    const colors =
        pick([['red', 'blue'], ['green', 'yellow'], ['purple', 'orange']]);
    const fav = randInt(2, 6);
    const other = randInt(2, 7);
    const total = fav + other;
    const ans = formatFraction(fav, total);
    return {
      prompt: `A bag has ${fav} ${colors[0]} & ${other} ${
          colors[1]} marbles. P(${colors[0]}) = ?`,
      answer: ans,
      answerType: 'fraction',
      inputHint: 'Type fraction like 3/8',
      topic: 'Probability',
      hint: `There are ${fav} + ${other} = ${
          total} marbles total. Probability = ${fav}/${total}.`,
      signature: `7:prob:${fav}:${other}:${colors[0]}`,
    };
  }
  throw new Error(`Unknown Grade 7 topic: ${kind}`);
}

const GENERATORS = {
  'K': genKindergarten,
  '1': genGrade1,
  '2': genGrade2,
  '3': genGrade3,
  '4': genGrade4,
  '5': genGrade5,
  '6': genGrade6,
  '7': genGrade7,
};

function generateProblem(gradeId, avoidSignature, topicId) {
  const safeGrade = GENERATORS[gradeId] ? gradeId : 'K';
  const gen = GENERATORS[safeGrade];
  const validTopicIds = (GRADE_TOPICS[safeGrade] || []).map((t) => t.id);
  const forced =
      (topicId && topicId !== 'ALL' && validTopicIds.includes(topicId)) ?
      topicId :
      null;

  let chosenKind = forced || pick(validTopicIds);
  let problem = gen(chosenKind);
  problem.topicId = chosenKind;
  for (let attempt = 0; attempt < 12; attempt++) {
    if (!avoidSignature || problem.signature !== avoidSignature) {
      return problem;
    }
    chosenKind = forced || pick(validTopicIds);
    problem = gen(chosenKind);
    problem.topicId = chosenKind;
  }
  return problem;
}

const api = {
  GRADES,
  getGradeInfo,
  getTopicsForGrade,
  getTopicLabel,
  getGradeKeypadExtras,
  generateProblem,
  checkAnswer,
  parseRational,
  formatFraction,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
root.MathRaceMath = api;
})(typeof window !== 'undefined' ? window : globalThis);
