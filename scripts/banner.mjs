//
// For licensing see accompanying LICENSE file.
// Copyright (C) 2026 Apple Inc. All Rights Reserved.
//

// Draws the banner at the top of the README, docs/flint.svg, and the picture a link to the repository shows (GitHub's
// social preview, set in its settings), docs/flint-social.png: `node scripts/banner.mjs`. Each is a room as the
// player's camera sees it, the wordmark on its back wall, the balance from the first room brought level on its floor,
// and the robot cheering as the balloons come down: drawn as the game draws, in the rooms' colours (src/view/style.ts),
// the robot's (src/view/figure.ts), flat toon bands and one ink. Every shape is drawn here, the letters too, so the
// pictures look the same wherever they are opened, with no font to load. The preview is drawn as an SVG, then made a
// PNG in Playwright's Chromium, as GitHub takes only pictures.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const INK = '#2c2622';
const WALL = '#f6efdd', SIDE_WALL = '#ebdfc4', CEILING = '#d6c7a6', SKIRTING = '#d9c7a5', SKIRTING_SIDE = '#cdb994';
const FLOOR = '#c99a63', PLANK_LINE = '#d4a872', TAGLINE = '#8e7c62';
const FIXED = '#d8cfbc', WORKED = '#4fb0a5', CARGO = '#b6c2c9', GOAL = '#f2a03d', YELLOW = '#f0c04a';
const CORAL = '#e5674f', BLUE = '#7a9bd8', GREEN = '#8fbf5f', LILAC = '#c185c8';
const BODY = '#4b5468', SHELL = '#eef0f2', GLASS = '#1f2530', EYES = '#b8f4ff';

/** Lighten (amount > 0) or darken (amount < 0) a colour, as style.ts does. */
function shade({ color, amount }) {
  const value = parseInt(color.slice(1), 16);
  const mix = (channel) => Math.max(0, Math.min(255, Math.round(channel + (amount > 0 ? (255 - channel) * amount : channel * amount))));
  return `#${((mix((value >> 16) & 255) << 16) | (mix((value >> 8) & 255) << 8) | mix(value & 255)).toString(16).padStart(6, '0')}`;
}

const inked = ({ width = 4 } = {}) => `stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

/** Draw `contents` scaled by `scale` about the point (`x`, `y`), which stays where it is. */
const scaledAbout = ({ x, y, scale, contents }) =>
  scale === 1 ? contents : `<g transform="translate(${x} ${y}) scale(${scale}) translate(${-x} ${-y})">${contents}</g>`;

// A shape is a function from its attributes to its element, so that one shape can be filled, clipped to and inked.
const rect = ({ x, y, width, height, radius = 4 }) => ({ attributes = '' } = {}) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" ${attributes}/>`;
const circle = ({ cx, cy, r }) => ({ attributes = '' } = {}) => `<circle cx="${cx}" cy="${cy}" r="${r}" ${attributes}/>`;

let clipCount = 0;
/** A shape in toon bands, as the game draws a body: its colour, a darker band where `shadow` overlaps it, and ink. */
function toon({ shape, color, shadow, outline = 4 }) {
  const clipId = `clip${clipCount++}`;
  return `<clipPath id="${clipId}">${shape()}</clipPath>
  ${shape({ attributes: `fill="${color}"` })}
  ${shadow ? `<g clip-path="url(#${clipId})">${shadow({ attributes: `fill="${shade({ color, amount: -0.18 })}"` })}</g>` : ''}
  ${shape({ attributes: `fill="none" ${inked({ width: outline })}` })}`;
}

/** The room's shell on a `width` by `height` picture: ceiling, side walls, the back wall (square on to the camera, its
 * edges `backWall`) and its skirting, and the floor's planks running to a point beyond the back wall. */
function room({ width, height, backWall }) {
  const { left, right, top, bottom } = backWall;
  const vanishingPoint = { x: width / 2, y: bottom - 300 };
  const skirting = 14, skirtingAtFront = height - skirting * 2.2;
  const planks = [];
  for (let plankIndex = 1; plankIndex < 12; plankIndex++) {
    const backX = left + ((right - left) * plankIndex) / 12;
    const frontX = vanishingPoint.x + ((backX - vanishingPoint.x) * (height - vanishingPoint.y)) / (bottom - vanishingPoint.y);
    planks.push(`M${backX.toFixed(1)} ${bottom} L${frontX.toFixed(1)} ${height}`);
  }
  return `
    <rect width="${width}" height="${height}" fill="${WALL}"/>
    <polygon points="0,0 ${width},0 ${right},${top} ${left},${top}" fill="${CEILING}"/>
    <polygon points="0,0 ${left},${top} ${left},${bottom} 0,${height}" fill="${SIDE_WALL}"/>
    <polygon points="${width},0 ${right},${top} ${right},${bottom} ${width},${height}" fill="${SIDE_WALL}"/>
    <polygon points="${left},${bottom - skirting} 0,${skirtingAtFront} 0,${height} ${left},${bottom}" fill="${SKIRTING_SIDE}"/>
    <polygon points="${right},${bottom - skirting} ${width},${skirtingAtFront} ${width},${height} ${right},${bottom}" fill="${SKIRTING_SIDE}"/>
    <rect x="${left}" y="${bottom - skirting}" width="${right - left}" height="${skirting}" fill="${SKIRTING}"/>
    <polygon points="${left},${bottom} ${right},${bottom} ${width},${height} 0,${height}" fill="${FLOOR}"/>
    <path d="${planks.join(' ')}" stroke="${PLANK_LINE}" stroke-width="3"/>
    <path d="M0 0 L${left} ${top} H${right} L${width} 0 M${left} ${top} V${bottom} M${right} ${top} V${bottom} M0 ${height} L${left} ${bottom} H${right} L${width} ${height}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round" opacity="0.45"/>`;
}

// The wordmark's letters, lower case, as strokes on a grid with an x-height of 100 and an ascender of 160, and how far
// each moves the next along. The i has the flint's spark for its dot.
const LETTERS = {
  f: { advance: 96, strokes: ['M22 0 V-118 Q22 -160 60 -160', 'M0 -100 H58'] },
  l: { advance: 75, strokes: ['M18 -160 V-30 Q18 0 40 0'] },
  i: { advance: 53, strokes: ['M18 -100 V0'], sparkAt: { x: 18, y: -154 } },
  n: { advance: 149, strokes: ['M18 0 V-100', 'M18 -56 A42 44 0 0 1 102 -56 V0'] },
  t: { advance: 78, strokes: ['M22 -146 V-30 Q22 0 50 0', 'M4 -100 H56'] },
};
/** Where the wordmark's ink reaches, left and right of its origin, on the letters' grid. */
const WORDMARK_INK = { left: -24, right: 449 };

/** A four-pointed spark: its points `long` from the middle along the axes, and `waist` between them. */
function spark({ cx, cy, long, waist, outline = 4 }) {
  const points = [];
  for (let pointIndex = 0; pointIndex < 8; pointIndex++) {
    const angle = (pointIndex * Math.PI) / 4 - Math.PI / 2, radius = pointIndex % 2 === 0 ? long : waist;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`);
  }
  return `<polygon points="${points.join(' ')}" fill="${GOAL}" ${inked({ width: outline })}/>
  <circle cx="${cx}" cy="${cy}" r="${long * 0.16}" fill="${YELLOW}"/>`;
}

/** The flint's spark, struck: lit round, with two flecks thrown off it. */
function struckSpark({ cx, cy }) {
  return `<circle cx="${cx}" cy="${cy}" r="40" fill="${YELLOW}" opacity="0.28"/>
  ${spark({ cx, cy, long: 32, waist: 9 })}
  ${spark({ cx: cx + 40, cy: cy - 24, long: 14, waist: 4.5, outline: 2.5 })}
  ${spark({ cx: cx - 36, cy: cy + 14, long: 10, waist: 3.5, outline: 2.5 })}`;
}

/** "flint", its baseline at `y`, starting at `x` or centred on `centerX`: each letter's strokes inked, then in the
 * robot's colour in two toon bands, lit from the upper left, so the letters are drawn as the robot's body is. */
function wordmark({ x, centerX, y, scale, strokeWidth = 30 }) {
  const originX = centerX === undefined ? x : centerX - ((WORDMARK_INK.left + WORDMARK_INK.right) / 2) * scale;
  const stroke = ({ d, color, width, extra = '' }) =>
    `<path d="${d}" ${extra} fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  let cursor = 0, letters = '', sparks = '';
  for (const letter of 'flint') {
    const { advance, strokes, sparkAt } = LETTERS[letter];
    const d = strokes.join(' ');
    letters += `<g transform="translate(${cursor} 0)">
      ${stroke({ d, color: INK, width: strokeWidth + 9 })}
      ${stroke({ d, color: shade({ color: BODY, amount: -0.3 }), width: strokeWidth })}
      <mask id="letter-${letter}" maskUnits="userSpaceOnUse" x="-60" y="-220" width="260" height="260">${stroke({ d, color: '#ffffff', width: strokeWidth })}</mask>
      <g mask="url(#letter-${letter})">${stroke({ d, color: BODY, width: strokeWidth, extra: 'transform="translate(-7 -6)"' })}</g>
    </g>`;
    if (sparkAt) sparks += struckSpark({ cx: cursor + sparkAt.x, cy: sparkAt.y });
    cursor += advance;
  }
  return `<g transform="translate(${originX.toFixed(1)} ${y}) scale(${scale})">${letters}${sparks}</g>`;
}

// The capitals the lines under the wordmark need, as strokes on a grid with a cap height of 100.
const CAPITALS = {
  A: { advance: 80, d: 'M0 0 L36 -100 L72 0 M13 -36 H59' },
  B: { advance: 76, d: 'M0 0 V-100 H34 Q62 -100 62 -75 Q62 -52 34 -52 H0 M34 -52 Q68 -52 68 -26 Q68 0 36 0 H0' },
  C: { advance: 78, d: 'M70 -82 Q60 -100 36 -100 Q0 -100 0 -50 Q0 0 36 0 Q60 0 70 -18' },
  D: { advance: 82, d: 'M0 0 V-100 H26 Q72 -100 72 -50 Q72 0 26 0 Z' },
  E: { advance: 64, d: 'M60 -100 H0 V0 H60 M0 -52 H48' },
  F: { advance: 64, d: 'M0 0 V-100 H60 M0 -52 H48' },
  G: { advance: 82, d: 'M70 -82 Q60 -100 36 -100 Q0 -100 0 -50 Q0 0 36 0 Q72 0 72 -44 H40' },
  H: { advance: 76, d: 'M0 0 V-100 M66 0 V-100 M0 -52 H66' },
  I: { advance: 20, d: 'M0 0 V-100' },
  L: { advance: 62, d: 'M0 -100 V0 H58' },
  M: { advance: 90, d: 'M0 0 V-100 L40 -42 L80 -100 V0' },
  N: { advance: 84, d: 'M0 0 V-100 L70 0 V-100' },
  O: { advance: 84, d: 'M0 -50 A36 50 0 1 0 72 -50 A36 50 0 1 0 0 -50 Z' },
  P: { advance: 70, d: 'M0 0 V-100 H36 Q64 -100 64 -73 Q64 -46 36 -46 H0' },
  R: { advance: 72, d: 'M0 0 V-100 H36 Q64 -100 64 -73 Q64 -46 36 -46 H0 M32 -46 L64 0' },
  S: { advance: 72, d: 'M62 -84 Q54 -100 33 -100 Q4 -100 4 -74 Q4 -52 33 -50 Q64 -48 64 -24 Q64 0 33 0 Q10 0 0 -18' },
  T: { advance: 70, d: 'M0 -100 H64 M32 -100 V0' },
  U: { advance: 80, d: 'M0 -100 V-38 Q0 0 34 0 Q68 0 68 -38 V-100' },
  Z: { advance: 72, d: 'M2 -100 H64 L0 0 H66' },
  ' ': { advance: 50, d: '' },
};

/** A line of those capitals, its baseline at `y`, starting at `x` or centred on `centerX`, `tracking` added between
 * letters, its strokes `weight` wide on their grid. */
function capitals({ text, x, centerX, y, scale, tracking, color, weight = 14 }) {
  const width = ([...text].reduce((sum, letter) => sum + CAPITALS[letter].advance + tracking, 0) - tracking - 8) * scale;
  const originX = centerX === undefined ? x : centerX - width / 2;
  let cursor = 0, letters = '';
  for (const letter of text) {
    const { advance, d } = CAPITALS[letter];
    if (d) letters += `<path d="${d}" transform="translate(${cursor} 0)" fill="none" stroke="${color}" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round"/>`;
    cursor += advance + tracking;
  }
  return `<g transform="translate(${originX.toFixed(1)} ${y}) scale(${scale})">${letters}</g>`;
}

/** The balance from the first room, its beam level: a post on a plate, the beam, two pans on cords, the crate on one
 * and weights on the other; standing on `floor` at `cx`, drawn at `scale`. */
function balance({ cx, floor, scale = 1 }) {
  const top = floor - 190, half = 150, panY = top + 92;
  const cords = [-1, 1].map((side) => {
    const end = cx + side * half;
    return `<path d="M${end} ${top + 6} L${end - 40} ${panY} M${end} ${top + 6} L${end + 40} ${panY}" fill="none" stroke="${INK}" stroke-width="3"/>`;
  }).join('');
  const pans = [-1, 1].map((side) => toon({
    shape: rect({ x: cx + side * half - 52, y: panY, width: 104, height: 12, radius: 6 }), color: FIXED,
    shadow: rect({ x: cx + side * half - 52, y: panY + 6, width: 104, height: 8, radius: 0 }),
  })).join('');
  const weight = ({ x, y, width, height }) => toon({
    shape: rect({ x, y, width, height, radius: 6 }), color: YELLOW,
    shadow: rect({ x: x + width * 0.68, y, width: width * 0.4, height, radius: 0 }),
  });
  return scaledAbout({ x: cx, y: floor, scale, contents: `
  <ellipse cx="${cx}" cy="${floor + 4}" rx="80" ry="10" fill="${INK}" opacity="0.14"/>
  ${toon({ shape: rect({ x: cx - 62, y: floor - 16, width: 124, height: 20, radius: 6 }), color: FIXED, shadow: rect({ x: cx - 62, y: floor - 6, width: 124, height: 12, radius: 0 }) })}
  ${toon({ shape: rect({ x: cx - 11, y: top, width: 22, height: 178, radius: 6 }), color: FIXED, shadow: rect({ x: cx + 2, y: top, width: 12, height: 178, radius: 0 }) })}
  ${cords}
  ${toon({ shape: rect({ x: cx - half - 12, y: top - 8, width: 2 * half + 24, height: 18, radius: 8 }), color: WORKED, shadow: rect({ x: cx - half - 12, y: top + 2, width: 2 * half + 24, height: 10, radius: 0 }) })}
  ${toon({ shape: circle({ cx, cy: top + 1, r: 9 }), color: FIXED })}
  ${pans}
  ${toon({ shape: rect({ x: cx - half - 34, y: panY - 58, width: 68, height: 58, radius: 6 }), color: CARGO, shadow: rect({ x: cx - half + 12, y: panY - 58, width: 30, height: 58, radius: 0 }) })}
  <path d="M${cx - half - 34} ${panY - 40} H${cx - half + 34} M${cx - half - 34} ${panY - 18} H${cx - half + 34}" stroke="${INK}" stroke-width="3" opacity="0.55"/>
  ${weight({ x: cx + half - 40, y: panY - 30, width: 46, height: 30 })}
  ${weight({ x: cx + half + 8, y: panY - 24, width: 34, height: 24 })}
  ${weight({ x: cx + half - 30, y: panY - 56, width: 30, height: 26 })}` });
}

/** Three short strokes fanned out above a hand, away from the body (`side` -1 for the left hand, 1 for the right). */
function cheer({ handX, handY, side }) {
  const marks = [-20, 25, 70].map((degreesFromUp) => {
    const radians = (degreesFromUp * Math.PI) / 180;
    const pointAt = ({ distance }) => `${(handX + side * Math.sin(radians) * distance).toFixed(1)} ${(handY - Math.cos(radians) * distance).toFixed(1)}`;
    return `M${pointAt({ distance: 20 })} L${pointAt({ distance: 32 })}`;
  });
  return `<path d="${marks.join(' ')}" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`;
}

/** The player's robot, cheering: its ball, its body, the shell of its head with the visor and eyes, its arms up;
 * standing on `floor` at `cx`, drawn at `scale`. */
function robot({ cx, floor, scale = 1 }) {
  const ballY = floor - 30, bodyTop = floor - 128, headY = bodyTop - 62;
  const arm = ({ side }) => {
    const shoulderX = cx + side * 36, shoulderY = bodyTop + 22, handX = cx + side * 74, handY = bodyTop - 46;
    const d = `M${shoulderX} ${shoulderY} Q${cx + side * 70} ${shoulderY - 6} ${handX} ${handY}`;
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="24" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="${BODY}" stroke-width="15" stroke-linecap="round"/>
    ${toon({ shape: circle({ cx: handX, cy: handY, r: 11 }), color: SHELL })}
    ${cheer({ handX, handY, side })}`;
  };
  return scaledAbout({ x: cx, y: floor, scale, contents: `
  <ellipse cx="${cx}" cy="${floor + 2}" rx="46" ry="9" fill="${INK}" opacity="0.16"/>
  ${arm({ side: -1 })}${arm({ side: 1 })}
  ${toon({ shape: circle({ cx, cy: ballY, r: 32 }), color: BODY, shadow: circle({ cx: cx + 16, cy: ballY + 14, r: 32 }) })}
  ${toon({ shape: rect({ x: cx - 36, y: bodyTop, width: 72, height: 84, radius: 22 }), color: BODY, shadow: rect({ x: cx + 12, y: bodyTop, width: 30, height: 84, radius: 0 }) })}
  ${toon({ shape: rect({ x: cx - 18, y: bodyTop + 22, width: 36, height: 30, radius: 6 }), color: shade({ color: BODY, amount: 0.18 }) })}
  <path d="M${cx} ${headY - 34} V${headY - 56}" stroke="${INK}" stroke-width="4"/>
  ${toon({ shape: circle({ cx, cy: headY - 60, r: 7 }), color: GOAL })}
  ${toon({ shape: rect({ x: cx - 6, y: bodyTop - 44, width: 12, height: 48, radius: 3 }), color: BODY })}
  ${toon({ shape: rect({ x: cx - 46, y: headY - 34, width: 92, height: 58, radius: 22 }), color: SHELL, shadow: rect({ x: cx - 46, y: headY + 8, width: 92, height: 20, radius: 0 }) })}
  ${toon({ shape: rect({ x: cx - 34, y: headY - 22, width: 68, height: 30, radius: 12 }), color: GLASS, outline: 3 })}
  <path d="M${cx - 22} ${headY - 4} q8 -10 16 0 M${cx + 6} ${headY - 4} q8 -10 16 0" fill="none" stroke="${EYES}" stroke-width="5" stroke-linecap="round"/>` });
}

/** A balloon as the game drops them: a sphere in a room's colour, banded, with a glint, and if `falling`, lines above
 * it for its fall. */
function balloon({ cx, cy, r, color, falling = false }) {
  const fall = falling
    ? `<path d="M${cx - r * 0.35} ${cy - r - 10} v-${r * 0.7} M${cx + r * 0.35} ${cy - r - 6} v-${r * 0.5}" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity="0.45"/>`
    : '';
  const glint = { x: cx - r * 0.38, y: cy - r * 0.42 };
  return `${fall}
  ${toon({ shape: circle({ cx, cy, r }), color, shadow: circle({ cx: cx + r * 0.45, cy: cy + r * 0.5, r: r * 1.05 }) })}
  <ellipse cx="${glint.x}" cy="${glint.y}" rx="${r * 0.2}" ry="${r * 0.13}" transform="rotate(-35 ${glint.x} ${glint.y})" fill="#ffffff" opacity="0.85"/>`;
}

const LABEL = 'Flint, Fluid Intelligence: a puzzle room built from simple machines, its balance beam brought level and the robot cheering under falling balloons';

/** A picture `width` by `height`: on a card with rounded, inked edges if `card`, else to its edges. */
function picture({ width, height, card, contents }) {
  const edge = card
    ? { clip: `<clipPath id="card"><rect width="${width}" height="${height}" rx="28"/></clipPath>`, border: `<rect x="2" y="2" width="${width - 4}" height="${height - 4}" rx="27" fill="none" stroke="${INK}" stroke-width="4"/>` }
    : { clip: `<clipPath id="card"><rect width="${width}" height="${height}"/></clipPath>`, border: '' };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${LABEL}">
  ${edge.clip}
  <g clip-path="url(#card)">${contents}</g>
  ${edge.border}
</svg>
`;
}

/** The README's banner: the wordmark at the left of a wide room, the balance and the robot to its right. */
const banner = picture({ width: 1280, height: 400, card: true, contents: `
    ${room({ width: 1280, height: 400, backWall: { left: 96, right: 1184, top: 34, bottom: 296 } })}
    ${wordmark({ x: 150, y: 226, scale: 0.98 })}
    ${capitals({ text: 'FLUID INTELLIGENCE', x: 154, y: 274, scale: 0.205, tracking: 44, color: BODY })}
    ${balance({ cx: 830, floor: 352 })}
    ${robot({ cx: 1122, floor: 362 })}
    ${balloon({ cx: 1004, cy: 66, r: 26, color: GOAL, falling: true })}
    ${balloon({ cx: 1196, cy: 116, r: 24, color: CORAL, falling: true })}
    ${balloon({ cx: 694, cy: 72, r: 22, color: BLUE, falling: true })}
    ${balloon({ cx: 900, cy: 104, r: 19, color: GREEN, falling: true })}
    ${balloon({ cx: 1236, cy: 352, r: 22, color: LILAC })}
    ${balloon({ cx: 622, cy: 360, r: 22, color: YELLOW })}
    ${balloon({ cx: 960, cy: 366, r: 18, color: CORAL })}` });

/** The social preview, 1280 by 640 as GitHub asks, what matters 40 or more from each edge: the wordmark large and
 * centred on the back wall with what the project is under it, the balance on the left of the floor and the robot on
 * the right. */
const social = picture({ width: 1280, height: 640, card: false, contents: `
    ${room({ width: 1280, height: 640, backWall: { left: 104, right: 1176, top: 46, bottom: 470 } })}
    ${wordmark({ centerX: 640, y: 302, scale: 1.28 })}
    ${capitals({ text: 'FLUID INTELLIGENCE', centerX: 640, y: 364, scale: 0.3, tracking: 44, color: BODY, weight: 13 })}
    ${capitals({ text: 'PUZZLE ROOMS BUILT FROM SIMPLE MACHINES', centerX: 640, y: 412, scale: 0.16, tracking: 26, color: TAGLINE, weight: 16 })}
    ${balance({ cx: 236, floor: 606, scale: 0.86 })}
    ${robot({ cx: 1068, floor: 600, scale: 1.12 })}
    ${balloon({ cx: 168, cy: 150, r: 28, color: BLUE, falling: true })}
    ${balloon({ cx: 1110, cy: 140, r: 30, color: GOAL, falling: true })}
    ${balloon({ cx: 292, cy: 262, r: 21, color: GREEN, falling: true })}
    ${balloon({ cx: 1180, cy: 300, r: 25, color: CORAL, falling: true })}
    ${balloon({ cx: 1004, cy: 232, r: 19, color: LILAC, falling: true })}
    ${balloon({ cx: 520, cy: 588, r: 24, color: YELLOW })}
    ${balloon({ cx: 760, cy: 604, r: 20, color: CORAL })}
    ${balloon({ cx: 1210, cy: 590, r: 22, color: LILAC })}` });

const docs = new URL('../docs/', import.meta.url);
writeFileSync(new URL('flint.svg', docs), banner);
console.log(`wrote ${new URL('flint.svg', docs).pathname}`);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
await page.setContent(`<body style="margin:0">${social}</body>`);
await page.locator('svg').screenshot({ path: new URL('flint-social.png', docs).pathname });
await browser.close();
console.log(`wrote ${new URL('flint-social.png', docs).pathname}`);
