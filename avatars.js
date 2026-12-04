/**
 * @fileoverview Math Race — Animal Avatar Studio & Animated SVG Renderer.
 *
 * Provides 8 distinct, side-profile running animals with interactive
 * tap-to-color regions, toggleable colorable accessories, and smooth CSS-driven
 * running/turbo/stumble/victory animation hooks.
 */

/** @param {!Object} root */
(function(root) {
'use strict';

const PALETTE = [
  {hex: '#ff4d5a', name: 'Rocket Red'},
  {hex: '#ff8a2b', name: 'Tangerine'},
  {hex: '#ffd43b', name: 'Sunshine'},
  {hex: '#a9e34b', name: 'Lime Pop'},
  {hex: '#2ecc71', name: 'Emerald'},
  {hex: '#22d3ee', name: 'Splash Cyan'},
  {hex: '#3b82f6', name: 'Sky Racer'},
  {hex: '#6366f1', name: 'Indigo Bolt'},
  {hex: '#a855f7', name: 'Super Purple'},
  {hex: '#ec4899', name: 'Bubblegum'},
  {hex: '#fb7185', name: 'Coral Pink'},
  {hex: '#fde68a', name: 'Buttercream'},
  {hex: '#c08457', name: 'Caramel'},
  {hex: '#7c4d2b', name: 'Cocoa'},
  {hex: '#ffffff', name: 'Cloud White'},
  {hex: '#2f3542', name: 'Midnight'},
];

const ACCESSORY_DEFS = [
  {id: 'cape', label: 'Super Cape', icon: '🦸', defaultColor: '#ef4444'},
  {id: 'sunglasses', label: 'Cool Shades', icon: '🕶️', defaultColor: '#1e293b'},
  {id: 'crown', label: 'Royal Crown', icon: '👑', defaultColor: '#facc15'},
  {id: 'headband', label: 'Turbo Band', icon: '🎀', defaultColor: '#3b82f6'},
];

const ANIMALS = [
  {
    id: 'cheetah',
    name: 'Cheetah',
    racerName: 'Dash',
    emoji: '🐆',
    tagline: 'Lightning-fast sprinter',
    anchor: {
      cape: {x: 122, y: 88},
      headband: {x: 158, y: 45},
      crown: {x: 155, y: 27},
      sunglasses: {x: 165, y: 54},
    },
    zones: [
      {id: 'body', label: 'Body & Head', defaultColor: '#f5b041'},
      {id: 'belly', label: 'Belly & Snout', defaultColor: '#fef3c7'},
      {id: 'spots', label: 'Spots', defaultColor: '#4a2c17'},
      {id: 'ears', label: 'Ears', defaultColor: '#d97706'},
      {id: 'tailTip', label: 'Tail Tip', defaultColor: '#4a2c17'},
      {id: 'shoes', label: 'Sneakers', defaultColor: '#ef4444'},
    ],
  },
  {
    id: 'bunny',
    name: 'Bunny',
    racerName: 'Hopper',
    emoji: '🐰',
    tagline: 'Bouncy turbo leaper',
    anchor: {
      cape: {x: 120, y: 90},
      headband: {x: 156, y: 48},
      crown: {x: 154, y: 31},
      sunglasses: {x: 165, y: 57},
    },
    zones: [
      {id: 'body', label: 'Body & Head', defaultColor: '#f8fafc'},
      {id: 'belly', label: 'Belly', defaultColor: '#fce7f3'},
      {id: 'ears', label: 'Long Ears', defaultColor: '#e2e8f0'},
      {id: 'earInner', label: 'Inner Ears', defaultColor: '#f9a8d4'},
      {id: 'tail', label: 'Fluffy Tail', defaultColor: '#ffffff'},
      {id: 'shoes', label: 'Sneakers', defaultColor: '#3b82f6'},
    ],
  },
  {
    id: 'fox',
    name: 'Fox',
    racerName: 'Blaze',
    emoji: '🦊',
    tagline: 'Clever speedster',
    anchor: {
      cape: {x: 122, y: 88},
      headband: {x: 156, y: 46},
      crown: {x: 155, y: 28},
      sunglasses: {x: 166, y: 55},
    },
    zones: [
      {id: 'body', label: 'Fur & Tail', defaultColor: '#f97316'},
      {id: 'belly', label: 'Belly & Cheeks', defaultColor: '#fff7ed'},
      {id: 'ears', label: 'Pointy Ears', defaultColor: '#ea580c'},
      {id: 'tailTip', label: 'Tail Tip', defaultColor: '#ffffff'},
      {id: 'paws', label: 'Socks', defaultColor: '#292524'},
      {id: 'shoes', label: 'Sneakers', defaultColor: '#22c55e'},
    ],
  },
  {
    id: 'panda',
    name: 'Panda',
    racerName: 'Mochi',
    emoji: '🐼',
    tagline: 'Rolling bamboo champ',
    anchor: {
      cape: {x: 120, y: 88},
      headband: {x: 158, y: 44},
      crown: {x: 156, y: 26},
      sunglasses: {x: 166, y: 54},
    },
    zones: [
      {id: 'body', label: 'Head & Torso', defaultColor: '#ffffff'},
      {id: 'patches', label: 'Ears & Eye Patch', defaultColor: '#27272a'},
      {id: 'belly', label: 'Belly', defaultColor: '#f1f5f9'},
      {id: 'limbs', label: 'Arms & Legs', defaultColor: '#27272a'},
      {id: 'tail', label: 'Tail', defaultColor: '#27272a'},
      {id: 'shoes', label: 'Sneakers', defaultColor: '#ec4899'},
    ],
  },
  {
    id: 'dino',
    name: 'Dino',
    racerName: 'Chomp',
    emoji: '🦖',
    tagline: 'Stomping T-Rex racer',
    anchor: {
      cape: {x: 118, y: 82},
      headband: {x: 156, y: 38},
      crown: {x: 154, y: 20},
      sunglasses: {x: 167, y: 47},
    },
    zones: [
      {id: 'body', label: 'Body & Head', defaultColor: '#22c55e'},
      {id: 'belly', label: 'Belly', defaultColor: '#bef264'},
      {id: 'spikes', label: 'Back Spikes', defaultColor: '#f97316'},
      {id: 'spots', label: 'Dino Spots', defaultColor: '#15803d'},
      {id: 'snout', label: 'Jaw & Chin', defaultColor: '#86efac'},
      {id: 'shoes', label: 'Sneakers', defaultColor: '#a855f7'},
    ],
  },
  {
    id: 'unicorn',
    name: 'Unicorn',
    racerName: 'Sparkle',
    emoji: '🦄',
    tagline: 'Magical rainbow galloper',
    anchor: {
      cape: {x: 120, y: 86},
      headband: {x: 155, y: 44},
      crown: {x: 147, y: 25},
      sunglasses: {x: 166, y: 53},
    },
    zones: [
      {id: 'body', label: 'Body & Head', defaultColor: '#ffffff'},
      {id: 'mane', label: 'Flowing Mane', defaultColor: '#ec4899'},
      {id: 'horn', label: 'Magic Horn', defaultColor: '#facc15'},
      {id: 'tail', label: 'Magic Tail', defaultColor: '#a855f7'},
      {id: 'stars', label: 'Star Marks', defaultColor: '#38bdf8'},
      {id: 'shoes', label: 'Sneakers', defaultColor: '#fb7185'},
    ],
  },
  {
    id: 'puppy',
    name: 'Puppy',
    racerName: 'Biscuit',
    emoji: '🐶',
    tagline: 'Happy tail-wagging runner',
    anchor: {
      cape: {x: 122, y: 88},
      headband: {x: 156, y: 44},
      crown: {x: 155, y: 26},
      sunglasses: {x: 166, y: 54},
    },
    zones: [
      {id: 'body', label: 'Body & Head', defaultColor: '#d99b52'},
      {id: 'belly', label: 'Belly & Muzzle', defaultColor: '#fef3c7'},
      {id: 'ears', label: 'Floppy Ear', defaultColor: '#854d27'},
      {id: 'spot', label: 'Fun Patch', defaultColor: '#854d27'},
      {id: 'collar', label: 'Race Collar', defaultColor: '#ef4444'},
      {id: 'shoes', label: 'Sneakers', defaultColor: '#22d3ee'},
    ],
  },
  {
    id: 'penguin',
    name: 'Penguin',
    racerName: 'Zippy',
    emoji: '🐧',
    tagline: 'Turbo waddle glider',
    anchor: {
      cape: {x: 112, y: 78},
      headband: {x: 138, y: 40},
      crown: {x: 136, y: 21},
      sunglasses: {x: 148, y: 49},
    },
    zones: [
      {id: 'body', label: 'Back & Head', defaultColor: '#1e293b'},
      {id: 'belly', label: 'Snowy Belly', defaultColor: '#ffffff'},
      {id: 'wings', label: 'Flippers', defaultColor: '#334155'},
      {id: 'beak', label: 'Beak', defaultColor: '#f59e0b'},
      {id: 'scarf', label: 'Racing Scarf', defaultColor: '#ef4444'},
      {id: 'shoes', label: 'Sneakers', defaultColor: '#f97316'},
    ],
  },
];

const ANIMAL_MAP = {};
for (const a of ANIMALS) {
  ANIMAL_MAP[a.id] = a;
}

function getAnimal(animalId) {
  return ANIMAL_MAP[animalId] || ANIMALS[0];
}

function getDefaultColors(animalId) {
  const animal = getAnimal(animalId);
  const colors = {};
  for (const z of animal.zones) {
    colors[z.id] = z.defaultColor;
  }
  for (const acc of ACCESSORY_DEFS) {
    colors[acc.id] = acc.defaultColor;
  }
  return colors;
}

function getDefaultAccessories() {
  return {
    cape: false,
    sunglasses: false,
    crown: false,
    headband: false,
  };
}

function getZoneLabel(animalId, zoneId) {
  const animal = getAnimal(animalId);
  const found = animal.zones.find((z) => z.id === zoneId);
  if (found) return found.label;
  const acc = ACCESSORY_DEFS.find((a) => a.id === zoneId);
  if (acc) return acc.label;
  return zoneId;
}

function randomizeAvatar(animalId) {
  const animal = getAnimal(animalId);
  const colors = {};
  const pick = () => PALETTE[Math.floor(Math.random() * PALETTE.length)].hex;
  for (const z of animal.zones) {
    colors[z.id] = pick();
  }
  for (const acc of ACCESSORY_DEFS) {
    colors[acc.id] = pick();
  }
  const accessories = {
    cape: Math.random() < 0.55,
    sunglasses: Math.random() < 0.45,
    crown: Math.random() < 0.4,
    headband: Math.random() < 0.45,
  };
  return {colors, accessories};
}

function esc(val) {
  return String(val).replace(/["<>]/g, '');
}

// Helper to emit a paintable SVG shape attribute bundle.
function zoneAttr(zoneId, label, fill, interactive) {
  const cls = interactive ? 'paint-zone interactive-zone' : 'paint-zone';
  return `class="${cls}" data-zone="${esc(zoneId)}" data-label="${
      esc(label)}" fill="${esc(fill)}"`;
}

function renderSneaker(cx, cy, shoeColor, interactive) {
  const a = zoneAttr('shoes', 'Sneakers', shoeColor, interactive);
  return `
      <g class="sneaker">
        <path ${a} d="M ${cx - 12} ${cy - 4} Q ${cx - 10} ${cy - 13} ${
      cx + 2} ${cy - 11} Q ${cx + 15} ${cy - 8} ${cx + 18} ${cy + 1} Q ${
      cx + 18} ${cy + 6} ${cx + 10} ${cy + 6} L ${cx - 10} ${cy + 6} Q ${
      cx - 15} ${cy + 5} ${cx - 12} ${
      cy - 4} Z" stroke="#262134" stroke-width="3" stroke-linejoin="round"/>
        <path d="M ${cx - 12} ${cy + 3} L ${cx + 17} ${
      cy + 3}" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
        <path d="M ${cx + 1} ${cy - 6} L ${cx + 7} ${
      cy - 4}" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
      </g>`;
}

function renderFaceExpression(x, y, pose, turbo, hasShades) {
  // Rosy cheek
  let out = `<ellipse cx="${x - 3}" cy="${
      y + 11}" rx="6.5" ry="4" fill="#ff7eb6" opacity="0.48"/>`;
  // Eyes (unless covered by sunglasses, though sunglasses sit above)
  if (!hasShades) {
    if (pose === 'stumble') {
      out += `
          <path d="M ${x - 4} ${y - 4} L ${x + 4} ${y + 3} M ${x + 4} ${
          y - 4} L ${x - 4} ${
          y + 3}" stroke="#262134" stroke-width="3" stroke-linecap="round"/>`;
    } else if (pose === 'victory') {
      out += `
          <path d="M ${x - 6} ${y + 2} Q ${x} ${y - 7} ${x + 6} ${
          y +
          2}" fill="none" stroke="#262134" stroke-width="3.2" stroke-linecap="round"/>`;
    } else {
      out += `
          <ellipse cx="${x}" cy="${y}" rx="6.2" ry="7.2" fill="#262134"/>
          <circle cx="${x + 2}" cy="${y - 2.5}" r="2.4" fill="#ffffff"/>
          <circle cx="${x - 1.8}" cy="${y + 2.2}" r="1.1" fill="#ffffff"/>`;
      if (turbo) {
        // Determined happy sparkle brow
        out += `<path d="M ${x - 7} ${y - 9} L ${x + 6} ${
            y -
            7}" stroke="#262134" stroke-width="2.6" stroke-linecap="round"/>`;
      }
    }
  }
  // Smile / expression mouth
  if (pose === 'stumble') {
    out += `<path d="M ${x + 5} ${y + 16} Q ${x + 9} ${y + 12} ${x + 14} ${
        y +
        16}" fill="none" stroke="#262134" stroke-width="2.6" stroke-linecap="round"/>`;
  } else if (pose === 'victory' || turbo) {
    out += `<path d="M ${x + 4} ${y + 12} Q ${x + 12} ${y + 21} ${x + 18} ${
        y +
        11} Z" fill="#ff6b8b" stroke="#262134" stroke-width="2.4" stroke-linejoin="round"/>`;
  } else {
    out += `<path d="M ${x + 4} ${y + 13} Q ${x + 10} ${y + 18} ${x + 16} ${
        y +
        12}" fill="none" stroke="#262134" stroke-width="2.6" stroke-linecap="round"/>`;
  }
  return out;
}

function renderCape(anchor, color, interactive) {
  const {x, y} = anchor;
  const a = zoneAttr('cape', 'Super Cape', color, interactive);
  return `
      <g class="acc-cape">
        <path ${a} d="M ${x} ${y} C ${x - 24} ${y - 16}, ${x - 62} ${y - 10}, ${
      x - 94} ${y + 6} C ${x - 74} ${y + 22}, ${x - 54} ${y + 30}, ${x - 24} ${
      y + 24} C ${x - 10} ${y + 21}, ${x - 2} ${y + 12}, ${x + 4} ${
      y + 6} Z" stroke="#262134" stroke-width="3.2" stroke-linejoin="round"/>
        <polygon points="${x - 42},${y + 3} ${x - 39},${y + 10} ${x - 31},${
      y + 10} ${x - 37},${y + 14} ${x - 35},${y + 21} ${x - 42},${y + 17} ${
      x - 49},${y + 21} ${x - 47},${y + 14} ${x - 53},${y + 10} ${x - 45},${
      y +
      10}" fill="#fef08a" stroke="#262134" stroke-width="1.6" pointer-events="none"/>
      </g>`;
}

function renderHeadband(anchor, color, interactive) {
  const {x, y} = anchor;
  const a = zoneAttr('headband', 'Turbo Band', color, interactive);
  return `
      <g class="acc-headband">
        <path ${a} d="M ${x - 22} ${y + 1} Q ${x - 42} ${y - 9} ${x - 56} ${
      y - 2} Q ${x - 42} ${y + 5} ${x - 24} ${
      y + 6} Z" stroke="#262134" stroke-width="2.6" stroke-linejoin="round"/>
        <path ${a} d="M ${x - 22} ${y + 4} Q ${x - 40} ${y + 12} ${x - 53} ${
      y + 14} Q ${x - 39} ${y + 18} ${x - 20} ${
      y + 9} Z" stroke="#262134" stroke-width="2.6" stroke-linejoin="round"/>
        <path ${a} d="M ${x - 25} ${y + 2} Q ${x} ${y - 6} ${x + 25} ${
      y + 2} L ${x + 23} ${y + 11} Q ${x} ${y + 4} ${x - 24} ${
      y + 11} Z" stroke="#262134" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="${x + 2}" cy="${
      y + 4}" r="3.5" fill="#fef08a" pointer-events="none"/>
      </g>`;
}

function renderCrown(anchor, color, interactive) {
  const {x, y} = anchor;
  const a = zoneAttr('crown', 'Royal Crown', color, interactive);
  return `
      <g class="acc-crown">
        <path ${a} d="M ${x - 16} ${y + 12} L ${x - 20} ${y - 6} L ${x - 7} ${
      y + 3} L ${x} ${y - 12} L ${x + 7} ${y + 3} L ${x + 20} ${y - 6} L ${
      x + 16} ${
      y + 12} Z" stroke="#262134" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="${x - 8}" cy="${
      y + 6}" r="2.4" fill="#ef4444" pointer-events="none"/>
        <circle cx="${x}" cy="${
      y + 4}" r="2.8" fill="#38bdf8" pointer-events="none"/>
        <circle cx="${x + 8}" cy="${
      y + 6}" r="2.4" fill="#22c55e" pointer-events="none"/>
      </g>`;
}

function renderSunglasses(anchor, color, interactive) {
  const {x, y} = anchor;
  const a = zoneAttr('sunglasses', 'Cool Shades', color, interactive);
  return `
      <g class="acc-shades">
        <path d="M ${x - 26} ${y - 1} L ${x - 10} ${
      y - 1}" stroke="#262134" stroke-width="3.2" stroke-linecap="round"/>
        <rect ${a} x="${x - 12}" y="${
      y -
      9}" width="26" height="17" rx="7" stroke="#262134" stroke-width="2.8"/>
        <path d="M ${x - 6} ${y - 5} L ${x} ${y + 3} M ${x + 2} ${y - 5} L ${
      x + 6} ${
      y +
      1}" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.7" pointer-events="none"/>
      </g>`;
}

// Quadruped body template shared cleanly across Cheetah, Bunny, Fox, Puppy,
// Unicorn while giving each animal unmistakable silhouette, ears, tail,
// markings, and snout!
function renderQuadrupedBody(animal, c, acc, opts) {
  const inter = Boolean(opts.interactive);
  const id = animal.id;
  const bodyA = zoneAttr('body', getZoneLabel(id, 'body'), c.body, inter);
  const bellyColor = c.belly || c.body;
  const bellyA =
      zoneAttr('belly', getZoneLabel(id, 'belly'), bellyColor, inter);
  const limbFill = id === 'fox' ? c.paws : (id === 'panda' ? c.limbs : c.body);
  const limbZone = id === 'fox' ? 'paws' : (id === 'panda' ? 'limbs' : 'body');
  const limbA = zoneAttr(limbZone, getZoneLabel(id, limbZone), limbFill, inter);

  // Tail by species
  let tailSvg = '';
  if (id === 'cheetah') {
    const tipA = zoneAttr('tailTip', 'Tail Tip', c.tailTip, inter);
    tailSvg = `
        <g class="runner-tail">
          <path ${
        bodyA} d="M 68 106 C 40 94, 24 72, 34 56 C 42 44, 54 54, 48 64 C 42 74, 52 88, 76 96 Z" stroke="#262134" stroke-width="3.4" stroke-linejoin="round"/>
          <ellipse ${
        tipA} cx="40" cy="56" rx="11" ry="8" transform="rotate(-32 40 56)" stroke="#262134" stroke-width="3"/>
        </g>`;
  } else if (id === 'bunny') {
    const tailA = zoneAttr('tail', 'Fluffy Tail', c.tail, inter);
    tailSvg = `
        <g class="runner-tail">
          <circle ${
        tailA} cx="58" cy="105" r="16" stroke="#262134" stroke-width="3.4"/>
          <circle ${
        tailA} cx="49" cy="100" r="9" stroke="#262134" stroke-width="2.4"/>
        </g>`;
  } else if (id === 'fox') {
    const tipA = zoneAttr('tailTip', 'Tail Tip', c.tailTip, inter);
    tailSvg = `
        <g class="runner-tail">
          <path ${
        bodyA} d="M 70 108 C 42 108, 18 90, 22 68 C 26 52, 48 56, 62 74 C 72 86, 76 96, 78 104 Z" stroke="#262134" stroke-width="3.4" stroke-linejoin="round"/>
          <path ${
        tipA} d="M 22 68 C 24 55, 39 55, 47 64 C 38 71, 31 77, 25 81 C 21 77, 21 72, 22 68 Z" stroke="#262134" stroke-width="3" stroke-linejoin="round"/>
        </g>`;
  } else if (id === 'panda') {
    const tailA = zoneAttr('tail', 'Tail', c.tail, inter);
    tailSvg = `
        <g class="runner-tail">
          <circle ${
        tailA} cx="60" cy="106" r="11" stroke="#262134" stroke-width="3.4"/>
        </g>`;
  } else if (id === 'unicorn') {
    const tailA = zoneAttr('tail', 'Magic Tail', c.tail, inter);
    tailSvg = `
        <g class="runner-tail">
          <path ${
        tailA} d="M 69 102 C 42 96, 20 82, 22 60 C 32 66, 38 62, 46 54 C 46 72, 54 80, 74 90 C 56 88, 38 98, 28 112 C 44 114, 60 112, 74 108 Z" stroke="#262134" stroke-width="3.2" stroke-linejoin="round"/>
        </g>`;
  } else if (id === 'puppy') {
    const spotA = zoneAttr('spot', 'Fun Patch', c.spot, inter);
    tailSvg = `
        <g class="runner-tail">
          <path ${
        bodyA} d="M 68 104 C 44 92, 34 72, 44 58 C 52 50, 60 60, 56 72 C 54 82, 62 90, 76 96 Z" stroke="#262134" stroke-width="3.4" stroke-linejoin="round"/>
          <circle ${
        spotA} cx="49" cy="64" r="7" stroke="#262134" stroke-width="2.4"/>
        </g>`;
  }

  // Back legs (behind body)
  const backLegs = `
      <g class="leg leg-back-l">
        <path ${
      limbA} d="M 78 124 L 62 152 Q 59 159 69 160 L 82 154 L 94 128 Z" stroke="#262134" stroke-width="3.4" stroke-linejoin="round"/>
        ${renderSneaker(69, 158, c.shoes, inter)}
      </g>
      <g class="leg leg-front-l">
        <path ${
      limbA} d="M 134 122 L 154 148 Q 160 155 150 159 L 138 153 L 122 126 Z" stroke="#262134" stroke-width="3.4" stroke-linejoin="round"/>
        ${renderSneaker(152, 156, c.shoes, inter)}
      </g>`;

  // Front legs (in front of body)
  const frontLegs = `
      <g class="leg leg-back-r">
        <path ${
      limbA} d="M 92 126 L 82 156 Q 81 163 92 163 L 104 156 L 108 128 Z" stroke="#262134" stroke-width="3.4" stroke-linejoin="round"/>
        ${renderSneaker(92, 161, c.shoes, inter)}
      </g>
      <g class="leg leg-front-r">
        <path ${
      limbA} d="M 142 120 L 164 146 Q 170 154 160 158 L 146 152 L 130 124 Z" stroke="#262134" stroke-width="3.4" stroke-linejoin="round"/>
        ${renderSneaker(162, 155, c.shoes, inter)}
      </g>`;

  // Torso & markings
  let markings = '';
  if (id === 'cheetah') {
    const spotA = zoneAttr('spots', 'Spots', c.spots, inter);
    markings = `
        <circle ${
        spotA} cx="86" cy="98" r="6.5" stroke="#262134" stroke-width="2"/>
        <circle ${
        spotA} cx="105" cy="92" r="7.5" stroke="#262134" stroke-width="2"/>
        <circle ${
        spotA} cx="122" cy="100" r="6" stroke="#262134" stroke-width="2"/>
        <circle ${
        spotA} cx="96" cy="112" r="5.5" stroke="#262134" stroke-width="2"/>`;
  } else if (id === 'unicorn') {
    const starA = zoneAttr('stars', 'Star Marks', c.stars, inter);
    markings = `
        <polygon ${
        starA} points="96,90 99,97 107,97 101,102 103,109 96,105 89,109 91,102 85,97 93,97" stroke="#262134" stroke-width="2"/>
        <circle ${
        starA} cx="115" cy="96" r="4.5" stroke="#262134" stroke-width="1.8"/>`;
  } else if (id === 'puppy') {
    const spotA = zoneAttr('spot', 'Fun Patch', c.spot, inter);
    const collarA = zoneAttr('collar', 'Race Collar', c.collar, inter);
    markings = `
        <ellipse ${
        spotA} cx="96" cy="99" rx="14" ry="11" transform="rotate(-14 96 99)" stroke="#262134" stroke-width="2.4"/>
        <path ${
        collarA} d="M 129 86 Q 144 96 156 90 L 154 101 Q 141 107 126 97 Z" stroke="#262134" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="147" cy="105" r="5.5" fill="#facc15" stroke="#262134" stroke-width="2.2"/>`;
  }

  // Ears, Mane, Horn, Head details per species
  let earsBack = '';
  let headDetails = '';
  let earsFront = '';
  const headX = 160;
  const headY = 60;

  if (id === 'cheetah') {
    const earA = zoneAttr('ears', 'Ears', c.ears, inter);
    earsBack = `<circle ${
        earA} cx="174" cy="36" r="10" stroke="#262134" stroke-width="3.2"/>`;
    earsFront = `
        <circle ${
        earA} cx="145" cy="37" r="11" stroke="#262134" stroke-width="3.2"/>
        <circle cx="145" cy="38" r="5" fill="#fde68a" pointer-events="none"/>`;
    headDetails = `
        <ellipse ${
        bellyA} cx="182" cy="70" rx="16" ry="11" stroke="#262134" stroke-width="3"/>
        <ellipse cx="192" cy="65" rx="5.5" ry="4" fill="#262134"/>
        <path d="M 164 64 Q 168 72 172 74" fill="none" stroke="#262134" stroke-width="2.5" stroke-linecap="round"/>`;
  } else if (id === 'bunny') {
    const earA = zoneAttr('ears', 'Long Ears', c.ears, inter);
    const innerA = zoneAttr('earInner', 'Inner Ears', c.earInner, inter);
    earsBack = `
        <ellipse ${
        earA} cx="164" cy="24" rx="10" ry="25" transform="rotate(-14 164 24)" stroke="#262134" stroke-width="3.2"/>
        <ellipse ${
        innerA} cx="164" cy="26" rx="5" ry="16" transform="rotate(-14 164 26)"/>`;
    earsFront = `
        <ellipse ${
        earA} cx="141" cy="28" rx="11" ry="27" transform="rotate(-28 141 28)" stroke="#262134" stroke-width="3.2"/>
        <ellipse ${
        innerA} cx="141" cy="30" rx="5.5" ry="18" transform="rotate(-28 141 30)"/>`;
    headDetails = `
        <ellipse cx="192" cy="66" rx="5" ry="3.8" fill="#f472b6" stroke="#262134" stroke-width="2"/>
        <path d="M 192 61 L 204 58 M 193 66 L 205 66" stroke="#262134" stroke-width="2" stroke-linecap="round"/>`;
  } else if (id === 'fox') {
    const earA = zoneAttr('ears', 'Pointy Ears', c.ears, inter);
    earsBack = `<polygon ${
        earA} points="164,40 176,16 184,42" stroke="#262134" stroke-width="3.2" stroke-linejoin="round"/>`;
    earsFront = `
        <polygon ${
        earA} points="138,44 146,15 160,38" stroke="#262134" stroke-width="3.2" stroke-linejoin="round"/>
        <polygon points="143,39 147,24 154,36" fill="#fff7ed" pointer-events="none"/>`;
    headDetails = `
        <path ${
        bellyA} d="M 152 67 Q 174 64 196 67 Q 188 83 166 84 Q 152 82 152 67 Z" stroke="#262134" stroke-width="2.8" stroke-linejoin="round"/>
        <ellipse cx="197" cy="66" rx="5.5" ry="4.2" fill="#262134"/>`;
  } else if (id === 'panda') {
    const patchA = zoneAttr('patches', 'Ears & Eye Patch', c.patches, inter);
    earsBack = `<circle ${
        patchA} cx="176" cy="35" r="11" stroke="#262134" stroke-width="3.2"/>`;
    earsFront = `<circle ${
        patchA} cx="142" cy="36" r="12" stroke="#262134" stroke-width="3.2"/>`;
    headDetails = `
        <ellipse ${
        patchA} cx="169" cy="57" rx="11" ry="13" transform="rotate(14 169 57)"/>
        <ellipse cx="191" cy="66" rx="5.5" ry="4" fill="#262134"/>`;
  } else if (id === 'unicorn') {
    const maneA = zoneAttr('mane', 'Flowing Mane', c.mane, inter);
    const hornA = zoneAttr('horn', 'Magic Horn', c.horn, inter);
    earsBack = `<polygon ${
        bodyA} points="154,38 162,22 170,38" stroke="#262134" stroke-width="3" stroke-linejoin="round"/>`;
    earsFront = `
        <path ${
        maneA} d="M 154 34 C 134 26, 120 42, 124 62 C 114 70, 118 86, 134 90 C 142 78, 144 64, 150 52 Z" stroke="#262134" stroke-width="3.2" stroke-linejoin="round"/>
        <polygon ${
        hornA} points="169,37 195,12 181,44" stroke="#262134" stroke-width="3" stroke-linejoin="round"/>
        <path d="M 176 31 L 184 35 M 182 24 L 188 28" stroke="#262134" stroke-width="1.8" pointer-events="none"/>`;
    headDetails = `
        <ellipse cx="194" cy="65" rx="4.5" ry="3.4" fill="#f472b6"/>`;
  } else if (id === 'puppy') {
    const earA = zoneAttr('ears', 'Floppy Ear', c.ears, inter);
    const spotA = zoneAttr('spot', 'Fun Patch', c.spot, inter);
    earsFront = `
        <path ${
        earA} d="M 145 45 C 128 48, 124 76, 136 86 C 147 92, 155 76, 154 58 Z" stroke="#262134" stroke-width="3.2" stroke-linejoin="round"/>`;
    headDetails = `
        <circle ${spotA} cx="171" cy="56" r="11" opacity="0.92"/>
        <ellipse ${
        bellyA} cx="184" cy="70" rx="15" ry="11" stroke="#262134" stroke-width="2.8"/>
        <ellipse cx="194" cy="64" rx="6" ry="4.5" fill="#262134"/>`;
  }

  const bodySvg = `
      ${acc.cape ? renderCape(animal.anchor.cape, c.cape, inter) : ''}
      ${tailSvg}
      ${backLegs}
      <g class="runner-body">
        <ellipse ${
      bodyA} cx="110" cy="108" rx="46" ry="30" stroke="#262134" stroke-width="3.6"/>
        ${
      id !== 'unicorn' ?
          `<path ${
              bellyA} d="M 76 118 Q 112 140 144 118 Q 114 128 76 118 Z" stroke="#262134" stroke-width="2.4"/>` :
          ''}
        ${markings}
        <g class="runner-head">
          ${earsBack}
          <ellipse ${bodyA} cx="${headX}" cy="${
      headY}" rx="32" ry="27" stroke="#262134" stroke-width="3.6"/>
          ${headDetails}
          ${earsFront}
          ${
      renderFaceExpression(170, 56, opts.pose, opts.turbo, acc.sunglasses)}
          ${
      acc.headband ? renderHeadband(animal.anchor.headband, c.headband, inter) :
                     ''}
          ${acc.crown ? renderCrown(animal.anchor.crown, c.crown, inter) : ''}
          ${
      acc.sunglasses ?
          renderSunglasses(animal.anchor.sunglasses, c.sunglasses, inter) :
          ''}
        </g>
      </g>
      ${frontLegs}`;

  return bodySvg;
}

function renderDinoBody(animal, c, acc, opts) {
  const inter = Boolean(opts.interactive);
  const bodyA = zoneAttr('body', 'Body & Head', c.body, inter);
  const bellyA = zoneAttr('belly', 'Belly', c.belly, inter);
  const spikeA = zoneAttr('spikes', 'Back Spikes', c.spikes, inter);
  const spotA = zoneAttr('spots', 'Dino Spots', c.spots, inter);
  const snoutA = zoneAttr('snout', 'Jaw & Chin', c.snout, inter);

  return `
      ${acc.cape ? renderCape(animal.anchor.cape, c.cape, inter) : ''}
      <g class="leg leg-back-l">
        <path ${
      bodyA} d="M 96 122 L 82 154 Q 82 162 94 161 L 108 152 L 114 124 Z" stroke="#262134" stroke-width="3.4" stroke-linejoin="round"/>
        ${renderSneaker(92, 159, c.shoes, inter)}
      </g>
      <g class="runner-body">
        <g class="runner-tail">
          <path ${
      bodyA} d="M 88 106 C 58 106, 32 94, 20 82 C 36 112, 62 126, 92 124 Z" stroke="#262134" stroke-width="3.4" stroke-linejoin="round"/>
          <polygon ${
      spikeA} points="44,96 42,80 56,94" stroke="#262134" stroke-width="2.6" stroke-linejoin="round"/>
          <polygon ${
      spikeA} points="62,99 63,82 76,97" stroke="#262134" stroke-width="2.6" stroke-linejoin="round"/>
        </g>
        <!-- Back spikes along spine -->
        <polygon ${
      spikeA} points="84,86 78,68 96,78" stroke="#262134" stroke-width="2.6" stroke-linejoin="round"/>
        <polygon ${
      spikeA} points="104,74 102,54 118,68" stroke="#262134" stroke-width="2.6" stroke-linejoin="round"/>
        <polygon ${
      spikeA} points="124,62 125,42 139,58" stroke="#262134" stroke-width="2.6" stroke-linejoin="round"/>
        <!-- Torso -->
        <path ${
      bodyA} d="M 80 112 C 80 80, 114 64, 142 74 C 156 80, 158 112, 144 128 C 126 142, 86 138, 80 112 Z" stroke="#262134" stroke-width="3.6" stroke-linejoin="round"/>
        <path ${
      bellyA} d="M 122 86 C 148 88, 154 114, 138 128 C 122 134, 110 128, 110 112 C 110 98, 114 90, 122 86 Z" stroke="#262134" stroke-width="2.6"/>
        <circle ${
      spotA} cx="96" cy="102" r="8" stroke="#262134" stroke-width="2.2"/>
        <circle ${
      spotA} cx="106" cy="118" r="6" stroke="#262134" stroke-width="2.2"/>
        <!-- Tiny adorable T-Rex arm -->
        <path ${
      bodyA} d="M 142 96 L 160 100 Q 165 104 159 109 L 140 107 Z" stroke="#262134" stroke-width="3" stroke-linejoin="round"/>
        <!-- Head -->
        <g class="runner-head">
          <path ${
      bodyA} d="M 134 54 C 134 32, 162 24, 186 34 C 204 42, 206 60, 194 68 L 154 74 C 140 74, 134 66, 134 54 Z" stroke="#262134" stroke-width="3.6" stroke-linejoin="round"/>
          <path ${
      snoutA} d="M 152 66 L 195 62 C 195 74, 178 80, 156 77 Z" stroke="#262134" stroke-width="2.8" stroke-linejoin="round"/>
          <!-- Cute little tooth -->
          <polygon points="180,64 185,64 182,70" fill="#ffffff" stroke="#262134" stroke-width="1.6"/>
          <circle cx="192" cy="46" r="2.6" fill="#262134"/>
          ${
      renderFaceExpression(168, 48, opts.pose, opts.turbo, acc.sunglasses)}
          ${
      acc.headband ? renderHeadband(animal.anchor.headband, c.headband, inter) :
                     ''}
          ${acc.crown ? renderCrown(animal.anchor.crown, c.crown, inter) : ''}
          ${
      acc.sunglasses ?
          renderSunglasses(animal.anchor.sunglasses, c.sunglasses, inter) :
          ''}
        </g>
      </g>
      <g class="leg leg-front-r">
        <path ${
      bodyA} d="M 118 122 L 136 152 Q 140 160 128 161 L 114 152 L 106 124 Z" stroke="#262134" stroke-width="3.4" stroke-linejoin="round"/>
        ${renderSneaker(132, 159, c.shoes, inter)}
      </g>`;
}

function renderPenguinBody(animal, c, acc, opts) {
  const inter = Boolean(opts.interactive);
  const bodyA = zoneAttr('body', 'Back & Head', c.body, inter);
  const bellyA = zoneAttr('belly', 'Snowy Belly', c.belly, inter);
  const wingA = zoneAttr('wings', 'Flippers', c.wings, inter);
  const beakA = zoneAttr('beak', 'Beak', c.beak, inter);
  const scarfA = zoneAttr('scarf', 'Racing Scarf', c.scarf, inter);

  return `
      ${acc.cape ? renderCape(animal.anchor.cape, c.cape, inter) : ''}
      <g class="leg leg-back-l">
        <path d="M 112 138 L 100 156" stroke="#f59e0b" stroke-width="7" stroke-linecap="round"/>
        ${renderSneaker(99, 159, c.shoes, inter)}
      </g>
      <g class="runner-body">
        <!-- Back flipper -->
        <ellipse ${
      wingA} cx="152" cy="100" rx="18" ry="10" transform="rotate(24 152 100)" stroke="#262134" stroke-width="3.2"/>
        <!-- Plump aerodynamic penguin body -->
        <ellipse ${
      bodyA} cx="122" cy="102" rx="36" ry="44" transform="rotate(14 122 102)" stroke="#262134" stroke-width="3.6"/>
        <ellipse ${
      bellyA} cx="132" cy="108" rx="23" ry="33" transform="rotate(14 132 108)" stroke="#262134" stroke-width="2.6"/>
        <!-- Head -->
        <g class="runner-head">
          <circle ${
      bodyA} cx="139" cy="54" r="28" stroke="#262134" stroke-width="3.6"/>
          <ellipse ${bellyA} cx="149" cy="58" rx="16" ry="19"/>
          <!-- Beak -->
          <polygon ${
      beakA} points="162,53 188,61 162,69" stroke="#262134" stroke-width="3" stroke-linejoin="round"/>
          ${
      renderFaceExpression(149, 51, opts.pose, opts.turbo, acc.sunglasses)}
          ${
      acc.headband ? renderHeadband(animal.anchor.headband, c.headband, inter) :
                     ''}
          ${acc.crown ? renderCrown(animal.anchor.crown, c.crown, inter) : ''}
          ${
      acc.sunglasses ?
          renderSunglasses(animal.anchor.sunglasses, c.sunglasses, inter) :
          ''}
        </g>
        <!-- Racing scarf -->
        <path ${
      scarfA} d="M 108 75 Q 84 68 68 78 Q 84 88 108 84 Z" stroke="#262134" stroke-width="2.8" stroke-linejoin="round"/>
        <path ${
      scarfA} d="M 110 74 Q 134 86 156 76 L 154 88 Q 132 98 108 86 Z" stroke="#262134" stroke-width="3" stroke-linejoin="round"/>
        <!-- Front flipper -->
        <path ${
      wingA} d="M 118 92 C 96 100, 92 122, 108 128 C 122 132, 130 112, 126 96 Z" stroke="#262134" stroke-width="3.2" stroke-linejoin="round"/>
      </g>
      <g class="leg leg-front-r">
        <path d="M 134 138 L 146 156" stroke="#f59e0b" stroke-width="7" stroke-linecap="round"/>
        ${renderSneaker(148, 159, c.shoes, inter)}
      </g>`;
}

function renderAvatarSVG(animalId, colors, accessories, options) {
  const animal = getAnimal(animalId);
  const defaults = getDefaultColors(animal.id);
  const c = Object.assign({}, defaults, colors || {});
  const acc = Object.assign(getDefaultAccessories(), accessories || {});
  const opts = Object.assign(
      {
        pose: 'idle',
        turbo: false,
        interactive: false,
        className: '',
      },
      options || {});

  let inner = '';
  if (animal.id === 'dino') {
    inner = renderDinoBody(animal, c, acc, opts);
  } else if (animal.id === 'penguin') {
    inner = renderPenguinBody(animal, c, acc, opts);
  } else {
    inner = renderQuadrupedBody(animal, c, acc, opts);
  }

  const turboLines = opts.turbo ? `<g class="turbo-aura" pointer-events="none">
          <line x1="6" y1="62" x2="46" y2="62" stroke="#facc15" stroke-width="4" stroke-linecap="round"/>
          <line x1="2" y1="88" x2="36" y2="88" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
          <line x1="10" y1="116" x2="48" y2="116" stroke="#f472b6" stroke-width="4" stroke-linecap="round"/>
          <polygon points="184,22 187,29 194,29 188,33 190,40 184,36 178,40 180,33 174,29 181,29" fill="#fde047"/>
        </g>` :
                                  '';

  const stumbleStars = opts.pose === 'stumble' ?
      `<g class="stumble-stars" pointer-events="none">
          <text x="148" y="22" font-size="18">💫</text>
          <text x="180" y="26" font-size="15">⭐</text>
        </g>` :
      '';

  const classes = [
    'avatar-svg',
    `pose-${opts.pose}`,
    opts.turbo ? 'is-turbo' : '',
    opts.interactive ? 'is-interactive' : '',
    opts.className || '',
  ].filter(Boolean).join(' ');

  return `<svg class="${
      classes}" viewBox="0 0 225 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${
      esc(animal.racerName)} the ${esc(animal.name)}">
      <ellipse class="runner-shadow" cx="118" cy="168" rx="64" ry="9" fill="#0f172a" opacity="0.18"/>
      ${turboLines}
      <g class="runner-rig">
        ${inner}
      </g>
      ${stumbleStars}
    </svg>`;
}

const api = {
  ANIMALS,
  PALETTE,
  ACCESSORY_DEFS,
  getAnimal,
  getDefaultColors,
  getDefaultAccessories,
  getZoneLabel,
  randomizeAvatar,
  renderAvatarSVG,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
root.MathRaceAvatars = api;
})(typeof window !== 'undefined' ? window : globalThis);
