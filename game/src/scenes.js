// LANTERN ROW scene data: six moonlit panels, seven differences each.
// Scenes 4-6 authored by OpenCode Go gpt-6-luna (v2 iteration), integrated
// verbatim by the coordinator; signage glyphs are English capital letters.
//
// Panel space is 1000x625, x/y is the top-left corner of every element, and
// elements are listed back-to-front (painter's order) so the renderer can
// draw them in array order for both panels. The altered panel is the same
// list with the scene's diffs applied: remove drops an element, add inserts
// its carried element, recolor/relabel swap a field, move offsets by dx/dy,
// resize scales by s about the element centre. Every diff carries a hit
// circle in panel space; for a move the circle sits between the two spots
// so a click on either panel lands inside it.
//
// Palette: deep indigo night, warm lantern golds and reds, teal accents.
// c is the main tone, c2 the secondary tone the painter shades with.

const GOLD = '#f6b73c', GOLD2 = '#ffe3a3';
const RED = '#d64541', RED2 = '#ff9a7a';
const TEAL = '#2a9d8f', TEAL2 = '#8fd8c8';
const PLUM = '#7d4a7e', PLUM2 = '#b07bb0';
const CREAM = '#f4e3c1', WALL = '#e6d7b8', WALL2 = '#c3ab7f';
const WOOD = '#8a5a3b', WOOD2 = '#bb8557';
const ROOF = '#2c3d6b', ROOF2 = '#46599a';
const GREEN = '#3e7d4e', GREEN2 = '#6fae6a';
const STONE = '#8d94a6', STONE2 = '#c2c9d8';
const STAR = '#ffe9b8', INK = '#141c36';

// Compact element constructor; optional fields are only set when given.
function el(id, kind, x, y, w, h, c, c2, glyph, flip) {
  const e = { id, kind, x, y, w, h, c };
  if (c2) e.c2 = c2;
  if (glyph) e.glyph = glyph;
  if (flip) e.flip = true;
  return e;
}

// A scatter of stars from [x, y, size] triples, ids prefixed per scene.
function stars(prefix, spots) {
  return spots.map(([x, y, s], i) => el(`${prefix}-star-${i + 1}`, 'star', x, y, s, s, STAR, GOLD2));
}

// ---------------------------------------------------------------- scene 1
// Lantern Row: eight market stalls under rooftops, cat on the crates.
function lanternRow() {
  const els = [];
  els.push(...stars('s1', [[60, 48, 12], [185, 92, 10], [305, 40, 13], [435, 82, 10], [545, 44, 12], [665, 150, 10], [120, 155, 10]]));
  els.push(el('s1-moon', 'moon', 848, 36, 92, 92, '#f7e3ac', '#fff6d8'));
  els.push(el('s1-cloud-1', 'cloud', 110, 66, 160, 44, '#33457c', ROOF2));
  els.push(el('s1-cloud-2', 'cloud', 505, 104, 185, 48, '#33457c', ROOF2));
  els.push(el('s1-bird-1', 'bird', 348, 122, 44, 22, INK, ROOF));
  els.push(el('s1-bird-2', 'bird', 408, 96, 36, 18, INK, ROOF));
  els.push(el('s1-bird-3', 'bird', 608, 168, 40, 20, INK, ROOF));
  els.push(el('s1-hill-1', 'hill', 0, 212, 310, 128, '#1d2a52', '#27386a'));
  els.push(el('s1-hill-2', 'hill', 695, 202, 305, 138, '#1d2a52', '#27386a'));

  // Three houses behind the stalls; only the lit upper band shows.
  [30, 390, 700].forEach((hx, i) => {
    els.push(el(`s1-house-${i + 1}-wall`, 'wall', hx, 248, 240, 112, WALL, WALL2));
    els.push(el(`s1-house-${i + 1}-roof`, 'roof', hx - 12, 202, 264, 56, ROOF, ROOF2));
    els.push(el(`s1-house-${i + 1}-win-1`, 'window', hx + 42, 276, 28, 36, GOLD, GOLD2));
    els.push(el(`s1-house-${i + 1}-win-2`, 'window', hx + 168, 276, 28, 36, GOLD, GOLD2));
  });
  els.push(el('s1-banner-1', 'banner', 312, 190, 34, 118, RED, GOLD2, 'L'));
  els.push(el('s1-banner-2', 'banner', 652, 190, 34, 118, TEAL, CREAM, 'F'));

  // The eight stalls: body, striped awning, hanging sign, one lantern.
  const glyphs = ['T', 'W', 'L', 'N', 'B', 'F', 'C', 'K']; // tea wine lantern noodle book flower candy cake
  const awnings = [[RED, RED2], [TEAL, TEAL2], [GOLD, GOLD2], [PLUM, PLUM2],
                   [TEAL, TEAL2], [RED, RED2], [PLUM, PLUM2], [GOLD, GOLD2]];
  const lanterns = [[RED, GOLD2], [GOLD, GOLD2], [RED, GOLD2], [TEAL, TEAL2],
                    [GOLD, GOLD2], [RED, GOLD2], [GOLD, GOLD2], [RED, GOLD2]];
  for (let i = 0; i < 8; i++) {
    const x = 24 + i * 120;
    els.push(el(`s1-stall-${i + 1}`, 'stall', x, 364, 104, 196, WOOD, WOOD2));
    els.push(el(`s1-awning-${i + 1}`, 'awning', x - 6, 318, 116, 46, awnings[i][0], awnings[i][1]));
    els.push(el(`s1-sign-${i + 1}`, 'sign', x + 37, 372, 30, 64, CREAM, RED, glyphs[i]));
    const lx = i % 2 === 0 ? x + 4 : x + 74; // lanterns alternate corners
    els.push(el(`s1-lantern-${i + 1}`, 'lantern', lx, 366, 26, 34, lanterns[i][0], lanterns[i][1]));
  }

  // Foreground clutter the differences hide among.
  els.push(el('s1-lamp-1', 'lamp', 196, 420, 30, 140, INK, GOLD));
  els.push(el('s1-lamp-2', 'lamp', 786, 420, 30, 140, INK, GOLD));
  els.push(el('s1-crate-1', 'crate', 36, 520, 54, 44, WOOD, WOOD2));
  els.push(el('s1-crate-2', 'crate', 44, 482, 44, 40, WOOD2, WOOD));
  els.push(el('s1-cat', 'cat', 48, 448, 40, 36, '#e8e0d0', '#b8a888'));
  els.push(el('s1-table-1', 'table', 330, 530, 92, 40, WOOD, WOOD2));
  els.push(el('s1-jar-1', 'jar', 352, 498, 26, 34, TEAL, TEAL2));
  els.push(el('s1-person-1', 'person', 470, 470, 36, 92, RED, CREAM));
  els.push(el('s1-person-2', 'person', 640, 478, 36, 88, TEAL, CREAM, null, true));
  els.push(el('s1-crate-3', 'crate', 862, 528, 50, 40, WOOD, WOOD2));
  els.push(el('s1-jar-2', 'jar', 918, 508, 44, 56, PLUM, PLUM2));

  return {
    id: 'lantern-row', name: 'Lantern Row', tag: 'Eight market stalls', par: 120,
    sky: ['#101a3d', '#2b3a6e'], ground: '#3a3350',
    elements: els,
    diffs: [
      { id: 's1-d1', el: 's1-lantern-3', op: 'remove', hit: { x: 281, y: 383, r: 34 } },
      { id: 's1-d2', el: 's1-awning-5', op: 'recolor', c: '#3f7fbf', c2: '#8fb8e8', hit: { x: 556, y: 341, r: 40 } },
      { id: 's1-d3', el: 's1-sign-1', op: 'relabel', glyph: 'S', hit: { x: 76, y: 404, r: 34 } },
      { id: 's1-d4', el: 's1-cat', op: 'move', dx: 52, dy: 36, hit: { x: 94, y: 484, r: 40 } },
      { id: 's1-d5', el: 's1-jar-2', op: 'resize', s: 1.3, hit: { x: 940, y: 536, r: 38 } },
      { id: 's1-d6', el: 's1-bird-4', op: 'add',
        element: el('s1-bird-4', 'bird', 655, 88, 42, 20, INK, ROOF),
        hit: { x: 676, y: 98, r: 34 } },
      { id: 's1-d7', el: 's1-house-3-win-2', op: 'recolor', c: '#33457c', c2: ROOF2, hit: { x: 882, y: 294, r: 34 } },
    ],
  };
}

// ---------------------------------------------------------------- scene 2
// River of Lights: arched bridge, two boats, floating river lanterns.
function riverOfLights() {
  const els = [];
  els.push(...stars('s2', [[210, 52, 11], [330, 96, 10], [455, 44, 12], [580, 88, 10], [700, 48, 11], [790, 120, 10], [160, 140, 10], [640, 150, 10]]));
  els.push(el('s2-moon', 'moon', 64, 40, 84, 84, '#f7e3ac', '#fff6d8'));
  els.push(el('s2-cloud-1', 'cloud', 250, 60, 170, 42, '#2c3f73', ROOF2));
  els.push(el('s2-cloud-2', 'cloud', 560, 116, 150, 40, '#2c3f73', ROOF2));
  els.push(el('s2-bird-1', 'bird', 420, 130, 40, 20, INK, ROOF));
  els.push(el('s2-bird-2', 'bird', 478, 104, 34, 17, INK, ROOF));
  els.push(el('s2-bird-3', 'bird', 300, 168, 36, 18, INK, ROOF));
  els.push(el('s2-hill-1', 'hill', 0, 192, 345, 150, '#1b2c54', '#243a6e'));
  els.push(el('s2-hill-2', 'hill', 660, 182, 340, 160, '#1b2c54', '#243a6e'));

  // Riverside tower on the right bank, pine on the left hill.
  els.push(el('s2-tower', 'tower', 856, 84, 92, 216, WALL, RED));
  els.push(el('s2-tower-sign', 'sign', 884, 96, 36, 54, CREAM, RED, 'H'));
  els.push(el('s2-tower-win', 'window', 888, 168, 28, 36, GOLD, GOLD2));
  els.push(el('s2-pine-1', 'pine', 208, 178, 72, 132, GREEN, GREEN2));

  // Willows framing the banks, drawn over the tower's foot.
  els.push(el('s2-willow-1', 'tree', 16, 225, 140, 255, GREEN, GREEN2));
  els.push(el('s2-willow-2', 'tree', 838, 240, 140, 250, GREEN, GREEN2));
  els.push(el('s2-tree-1', 'tree', 752, 302, 82, 150, '#2f6b57', TEAL2));

  // The bridge and everyone on it.
  els.push(el('s2-bridge', 'bridge', 170, 296, 660, 178, STONE, STONE2));
  els.push(el('s2-banner', 'banner', 483, 318, 34, 92, RED, GOLD2, 'L'));
  els.push(el('s2-lamp-1', 'lamp', 292, 222, 30, 78, INK, GOLD));
  els.push(el('s2-lamp-2', 'lamp', 485, 206, 30, 78, INK, GOLD));
  els.push(el('s2-lamp-3', 'lamp', 678, 222, 30, 78, INK, GOLD));
  els.push(el('s2-person-1', 'person', 392, 238, 32, 72, PLUM, CREAM));
  els.push(el('s2-person-2', 'person', 440, 252, 26, 58, GOLD, CREAM));
  els.push(el('s2-person-3', 'person', 596, 238, 32, 72, TEAL, CREAM, null, true));

  // Water: reflections first, then boats, then the floating lanterns.
  els.push(el('s2-refl-moon', 'reflection', 76, 446, 64, 12, '#d9c98f', GOLD2));
  els.push(el('s2-refl-bridge', 'reflection', 350, 478, 300, 14, '#7d8fb5', STONE2));
  els.push(el('s2-crate-1', 'crate', 30, 472, 48, 40, WOOD, WOOD2));
  els.push(el('s2-jar-1', 'jar', 932, 464, 36, 48, TEAL, TEAL2));
  els.push(el('s2-boat-1', 'boat', 78, 468, 186, 62, WOOD, WOOD2));
  els.push(el('s2-boat-1-person', 'person', 150, 414, 34, 66, '#c98a3d', CREAM));
  els.push(el('s2-boat-1-lantern', 'lantern', 232, 428, 28, 36, RED, GOLD2));
  els.push(el('s2-boat-2', 'boat', 716, 492, 196, 64, WOOD2, WOOD, null, true));
  els.push(el('s2-boat-2-lantern', 'lantern', 884, 452, 28, 36, GOLD, GOLD2));

  const floats = [[96, 552], [238, 578], [356, 540], [470, 584], [586, 546],
                  [690, 580], [812, 552], [482, 498], [300, 502]];
  const floatColors = [[GOLD, GOLD2], [RED, RED2], [TEAL, TEAL2], [GOLD, GOLD2],
                       [RED, RED2], [GOLD, GOLD2], [TEAL, TEAL2], [GOLD, GOLD2], [RED, RED2]];
  floats.forEach(([x, y], i) => {
    els.push(el(`s2-float-${i + 1}`, 'lantern', x, y, 36, 26, floatColors[i][0], floatColors[i][1]));
  });
  els.push(el('s2-refl-1', 'reflection', 92, 586, 44, 11, '#c9a86a', GOLD2));
  els.push(el('s2-refl-2', 'reflection', 466, 614, 44, 10, '#c9a86a', GOLD2));
  els.push(el('s2-refl-3', 'reflection', 808, 586, 44, 11, '#6fae9f', TEAL2));

  return {
    id: 'river-of-lights', name: 'River of Lights', tag: 'Bridge and river lanterns', par: 150,
    sky: ['#0d1838', '#274069'], ground: '#173a5e',
    elements: els,
    diffs: [
      { id: 's2-d1', el: 's2-float-2', op: 'remove', hit: { x: 256, y: 591, r: 32 } },
      { id: 's2-d2', el: 's2-float-10', op: 'add',
        element: el('s2-float-10', 'lantern', 872, 576, 36, 26, GOLD, GOLD2),
        hit: { x: 890, y: 589, r: 32 } },
      { id: 's2-d3', el: 's2-boat-2-lantern', op: 'recolor', c: TEAL, c2: TEAL2, hit: { x: 898, y: 470, r: 34 } },
      { id: 's2-d4', el: 's2-float-5', op: 'move', dx: 64, dy: 10, hit: { x: 636, y: 564, r: 44 } },
      { id: 's2-d5', el: 's2-moon', op: 'resize', s: 0.76, hit: { x: 106, y: 82, r: 46 } },
      { id: 's2-d6', el: 's2-banner', op: 'relabel', glyph: 'R', hit: { x: 500, y: 364, r: 38 } },
      { id: 's2-d7', el: 's2-tower-win', op: 'recolor', c: '#33457c', c2: ROOF2, hit: { x: 902, y: 186, r: 34 } },
    ],
  };
}

// ---------------------------------------------------------------- scene 3
// Temple Garden: pagoda, pines, stone lanterns, gate with a drum.
function templeGarden() {
  const els = [];
  els.push(...stars('s3', [[70, 56, 11], [300, 44, 10], [420, 92, 12], [540, 50, 10], [700, 110, 10], [790, 52, 11], [180, 120, 10]]));
  els.push(el('s3-moon', 'moon', 856, 38, 80, 80, '#f7e3ac', '#fff6d8'));
  els.push(el('s3-cloud-1', 'cloud', 330, 66, 160, 42, '#33457c', ROOF2));
  els.push(el('s3-cloud-2', 'cloud', 640, 140, 140, 38, '#33457c', ROOF2));
  els.push(el('s3-kite', 'kite', 598, 68, 64, 84, RED, GOLD));
  els.push(el('s3-bird-1', 'bird', 452, 150, 38, 19, INK, ROOF));
  els.push(el('s3-hill-1', 'hill', 0, 172, 425, 168, '#1d2a52', '#27386a'));
  els.push(el('s3-hill-2', 'hill', 580, 162, 420, 178, '#1d2a52', '#27386a'));

  // Garden wall running behind everything at ground level.
  els.push(el('s3-wall', 'wall', 0, 332, 1000, 88, WALL2, ROOF));

  // Five-tier pagoda on the left, one lit window per visible tier.
  els.push(el('s3-pagoda', 'pagoda', 110, 54, 200, 452, RED, GOLD));
  els.push(el('s3-pagoda-win-1', 'window', 196, 150, 28, 36, GOLD, GOLD2));
  els.push(el('s3-pagoda-win-2', 'window', 196, 250, 28, 36, GOLD, GOLD2));
  els.push(el('s3-pagoda-win-3', 'window', 196, 350, 28, 36, GOLD, GOLD2));

  // Gate on the right with its name board, banners and lanterns.
  els.push(el('s3-gate', 'gate', 706, 286, 248, 232, WOOD, RED));
  els.push(el('s3-gate-sign', 'sign', 800, 306, 56, 40, CREAM, RED, 'G'));
  els.push(el('s3-banner-1', 'banner', 726, 360, 32, 110, RED, GOLD2, 'F'));
  els.push(el('s3-banner-2', 'banner', 902, 360, 32, 110, RED, GOLD2, 'P'));
  els.push(el('s3-gate-lantern-1', 'lantern', 742, 330, 26, 34, GOLD, GOLD2));
  els.push(el('s3-gate-lantern-2', 'lantern', 894, 330, 26, 34, GOLD, GOLD2));

  // Pines and a maple fill the middle ground.
  els.push(el('s3-pine-1', 'pine', 330, 190, 150, 260, GREEN, GREEN2));
  els.push(el('s3-pine-2', 'pine', 518, 148, 122, 222, GREEN, GREEN2));
  els.push(el('s3-pine-3', 'pine', 468, 298, 92, 172, '#356b45', GREEN2));
  els.push(el('s3-maple', 'tree', 610, 298, 112, 182, '#c65b39', '#e8935a'));
  els.push(el('s3-pine-4', 'pine', 34, 302, 112, 212, GREEN, GREEN2));
  els.push(el('s3-bird-2', 'bird', 392, 208, 38, 20, INK, ROOF));

  // Stone lanterns along the path, the drum, and garden clutter.
  els.push(el('s3-stone-lamp-1', 'stone', 360, 470, 40, 84, STONE, GOLD));
  els.push(el('s3-stone-lamp-2', 'stone', 520, 486, 40, 84, STONE, GOLD));
  els.push(el('s3-stone-lamp-3', 'stone', 660, 470, 40, 84, STONE, GOLD));
  els.push(el('s3-stone-lamp-4', 'stone', 452, 528, 34, 72, STONE2, GOLD));
  els.push(el('s3-drum', 'drum', 586, 430, 84, 74, RED, CREAM));
  els.push(el('s3-monk', 'person', 556, 358, 34, 84, '#c98a3d', CREAM));
  els.push(el('s3-seat-stone', 'stone', 286, 574, 76, 34, STONE, STONE2));
  // A resident cat by the pagoda base, so the added cat (s3-d2) is not
  // the only cat in the garden and does not give itself away.
  els.push(el('s3-cat-resident', 'cat', 196, 556, 44, 36, '#4a4a58', '#8d94a6'));
  els.push(el('s3-crate-1', 'crate', 120, 540, 56, 46, WOOD, WOOD2));
  els.push(el('s3-jar-1', 'jar', 134, 504, 28, 38, TEAL, TEAL2));
  els.push(el('s3-jar-2', 'jar', 640, 540, 40, 54, PLUM, PLUM2));
  els.push(el('s3-table-1', 'table', 820, 556, 100, 38, WOOD, WOOD2));
  els.push(el('s3-jar-3', 'jar', 856, 520, 28, 38, GOLD, GOLD2));
  els.push(el('s3-person-1', 'person', 742, 452, 36, 92, TEAL, CREAM));
  els.push(el('s3-umbrella', 'umbrella', 716, 408, 92, 44, '#c65b39', '#e8935a'));
  els.push(el('s3-step-1', 'stone', 420, 588, 64, 22, STONE, STONE2));
  els.push(el('s3-step-2', 'stone', 560, 594, 70, 22, STONE, STONE2));
  els.push(el('s3-step-3', 'stone', 700, 588, 64, 22, STONE, STONE2));
  els.push(el('s3-pond-refl', 'reflection', 56, 594, 180, 15, '#8fa3c9', STONE2));
  els.push(el('s3-pond-lantern', 'lantern', 118, 564, 34, 25, GOLD, GOLD2));

  return {
    id: 'temple-garden', name: 'Temple Garden', tag: 'Pagoda and stone lanterns', par: 180,
    sky: ['#121a3e', '#2e3d73'], ground: '#26392c',
    elements: els,
    diffs: [
      { id: 's3-d1', el: 's3-stone-lamp-2', op: 'remove', hit: { x: 540, y: 528, r: 38 } },
      { id: 's3-d2', el: 's3-cat', op: 'add',
        element: el('s3-cat', 'cat', 300, 538, 44, 38, '#e8e0d0', '#b8a888'),
        hit: { x: 322, y: 557, r: 34 } },
      { id: 's3-d3', el: 's3-banner-2', op: 'recolor', c: PLUM, c2: PLUM2, hit: { x: 918, y: 415, r: 38 } },
      { id: 's3-d4', el: 's3-drum', op: 'move', dx: -56, dy: 0, hit: { x: 600, y: 467, r: 46 } },
      { id: 's3-d5', el: 's3-pagoda-win-2', op: 'resize', s: 1.45, hit: { x: 210, y: 268, r: 36 } },
      { id: 's3-d6', el: 's3-gate-sign', op: 'relabel', glyph: 'Z', hit: { x: 828, y: 326, r: 36 } },
      { id: 's3-d7', el: 's3-umbrella', op: 'recolor', c: PLUM, c2: PLUM2, hit: { x: 762, y: 430, r: 40 } },
    ],
  };
}

// ---------------------------------------------------------------- scene 4
// Kite Hill Fair (gpt-6-luna, v2): kites over a hillside fairground.
function kiteHill() {
  const elements = [
    el('s4-moon', 'moon', 790, 48, 82, 82, '#f7e3ac', '#fff6d8'),
    ...stars('s4-star', [[65, 50, 9], [145, 88, 10], [260, 42, 12], [382, 76, 11], [525, 36, 13], [658, 92, 9], [926, 54, 12]]),
    el('s4-cloud-1', 'cloud', 112, 115, 115, 37, PLUM, PLUM2),
    el('s4-cloud-2', 'cloud', 672, 151, 92, 30, PLUM, PLUM2),
    el('s4-hill-1', 'hill', -28, 284, 440, 180, GREEN, GREEN2),
    el('s4-hill-2', 'hill', 278, 258, 458, 208, GREEN2, GREEN),
    el('s4-hill-3', 'hill', 641, 292, 390, 169, GREEN, GREEN2),
    el('s4-hill-4', 'hill', -20, 483, 1040, 145, '#344b3b', '#263b32'),
    el('s4-pine-1', 'pine', 62, 270, 73, 137, GREEN2, GREEN),
    el('s4-pine-2', 'pine', 183, 286, 57, 110, GREEN, GREEN2),
    el('s4-pine-3', 'pine', 870, 264, 88, 149, GREEN2, GREEN),
    el('s4-tree-1', 'tree', 728, 279, 95, 133, GREEN, GREEN2),
    el('s4-tree-2', 'tree', 342, 309, 73, 107, GREEN2, GREEN),
    el('s4-kite-1', 'kite', 119, 161, 43, 58, RED, RED2),
    el('s4-kite-2', 'kite', 300, 103, 51, 67, TEAL, TEAL2),
    el('s4-kite-3', 'kite', 491, 174, 39, 54, GOLD, GOLD2),
    el('s4-kite-4', 'kite', 677, 81, 46, 60, PLUM, PLUM2),
    el('s4-kite-5', 'kite', 875, 178, 52, 68, RED2, RED),
    el('s4-bird-1', 'bird', 552, 125, 29, 20, CREAM, GOLD2),
    el('s4-bird-2', 'bird', 610, 148, 23, 16, CREAM, GOLD2, undefined, true),
    el('s4-awning-1', 'awning', 95, 378, 137, 48, RED, RED2),
    el('s4-awning-2', 'awning', 768, 384, 145, 47, TEAL, TEAL2),
    el('s4-stall-1', 'stall', 103, 397, 125, 110, WOOD, WOOD2),
    el('s4-stall-2', 'stall', 778, 403, 132, 108, WOOD2, WOOD),
    el('s4-person-1', 'person', 287, 416, 25, 56, PLUM, CREAM),
    el('s4-person-2', 'person', 624, 426, 28, 52, RED, CREAM),
    el('s4-person-3', 'person', 467, 447, 23, 48, TEAL, CREAM),
    el('s4-person-4', 'person', 932, 426, 24, 53, GOLD, CREAM),
    el('s4-lantern-1', 'lantern', 250, 363, 19, 34, GOLD, GOLD2),
    el('s4-lantern-2', 'lantern', 731, 363, 19, 34, GOLD, GOLD2),
    el('s4-lantern-3', 'lantern', 440, 390, 17, 30, GOLD2, GOLD),
    el('s4-lantern-4', 'lantern', 548, 386, 17, 30, GOLD2, GOLD),
    el('s4-crate-1', 'crate', 393, 460, 38, 35, WOOD, WOOD2),
    el('s4-crate-2', 'crate', 700, 465, 34, 31, WOOD2, WOOD),
    el('s4-stone-1', 'stone', 51, 478, 65, 24, STONE, STONE2),
    el('s4-stone-2', 'stone', 846, 486, 58, 22, STONE2, STONE),
    el('s4-banner-1', 'banner', 485, 314, 54, 77, RED, GOLD, 'F')
  ];
  return {
    id: 'kite-hill', name: 'Kite Hill Fair', tag: 'Kites over the fairground', par: 195,
    sky: ['#101a3d', '#2b3a6e'], ground: '#26392c', elements,
    diffs: [
      { id: 's4-d1', el: 's4-kite-4', op: 'remove', hit: { x: 700, y: 111, r: 34 } },
      { id: 's4-d2', el: 's4-lantern-extra', op: 'add', element: el('s4-lantern-extra', 'lantern', 506, 389, 28, 34, GOLD2, GOLD), hit: { x: 520, y: 406, r: 32 } },
      { id: 's4-d3', el: 's4-tree-1', op: 'recolor', c: RED, c2: TEAL2, hit: { x: 775.5, y: 345.5, r: 39 } },
      { id: 's4-d4', el: 's4-person-2', op: 'move', dx: 42, dy: 0, hit: { x: 659, y: 452, r: 40 } },
      { id: 's4-d5', el: 's4-banner-1', op: 'resize', s: 0.75, hit: { x: 512, y: 352.5, r: 32 } },
      { id: 's4-d6', el: 's4-banner-1', op: 'relabel', glyph: 'R', hit: { x: 512, y: 352.5, r: 32 } },
      { id: 's4-d7', el: 's4-bird-1', op: 'move', dx: 0, dy: 40, hit: { x: 566.5, y: 145, r: 30 } }
    ]
  };
}

// ---------------------------------------------------------------- scene 5
// Harbor of Boats (gpt-6-luna, v2): boats, tower and reflections.
function harborBoats() {
  const elements = [
    el('s5-moon', 'moon', 153, 43, 82, 82, '#f7e3ac', '#fff6d8'),
    ...stars('s5-star', [[48, 67, 9], [274, 44, 11], [369, 91, 13], [547, 55, 10], [754, 83, 12], [932, 47, 9]]),
    el('s5-cloud-1', 'cloud', 322, 106, 105, 34, PLUM, PLUM2),
    el('s5-cloud-2', 'cloud', 731, 132, 119, 39, PLUM, PLUM2),
    el('s5-hill-1', 'hill', -37, 220, 361, 125, PLUM2, PLUM),
    el('s5-hill-2', 'hill', 704, 205, 340, 144, PLUM2, PLUM),
    el('s5-reflection-1', 'reflection', 61, 336, 85, 16, GOLD, GOLD2),
    el('s5-reflection-2', 'reflection', 181, 370, 111, 13, TEAL2, TEAL),
    el('s5-reflection-3', 'reflection', 325, 322, 79, 15, GOLD2, GOLD),
    el('s5-reflection-4', 'reflection', 446, 385, 119, 17, TEAL2, TEAL),
    el('s5-reflection-5', 'reflection', 593, 344, 91, 14, GOLD, GOLD2),
    el('s5-reflection-6', 'reflection', 725, 405, 102, 16, TEAL2, TEAL),
    el('s5-reflection-7', 'reflection', 862, 353, 93, 15, GOLD2, GOLD),
    el('s5-reflection-8', 'reflection', 72, 434, 124, 13, TEAL2, TEAL),
    el('s5-boat-1', 'boat', 76, 278, 113, 52, RED, WOOD2),
    el('s5-boat-2', 'boat', 246, 309, 128, 57, TEAL, WOOD),
    el('s5-boat-3', 'boat', 429, 266, 119, 54, PLUM, WOOD2),
    el('s5-boat-4', 'boat', 632, 311, 134, 57, GOLD, WOOD),
    el('s5-boat-5', 'boat', 820, 274, 119, 55, RED2, WOOD2),
    el('s5-bridge-1', 'bridge', 0, 464, 1000, 136, WOOD, WOOD2),
    el('s5-stone-1', 'stone', 87, 450, 102, 29, STONE, STONE2),
    el('s5-stone-2', 'stone', 352, 451, 119, 28, STONE2, STONE),
    el('s5-stone-3', 'stone', 699, 451, 111, 29, STONE, STONE2),
    el('s5-lantern-1', 'lantern', 125, 410, 23, 39, GOLD, GOLD2),
    el('s5-lantern-2', 'lantern', 343, 409, 23, 39, GOLD, GOLD2),
    el('s5-lantern-3', 'lantern', 609, 409, 23, 39, GOLD2, GOLD, 'L'),
    el('s5-lantern-4', 'lantern', 865, 409, 23, 39, GOLD, GOLD2),
    el('s5-person-1', 'person', 218, 418, 25, 50, PLUM, CREAM),
    el('s5-person-2', 'person', 527, 420, 26, 48, RED, CREAM),
    el('s5-person-3', 'person', 774, 416, 24, 51, TEAL, CREAM),
    el('s5-crate-1', 'crate', 294, 442, 39, 31, WOOD, WOOD2),
    el('s5-crate-2', 'crate', 576, 440, 37, 32, WOOD2, WOOD),
    el('s5-crate-3', 'crate', 917, 441, 39, 31, WOOD, WOOD2),
    el('s5-tower-1', 'tower', 20, 198, 71, 253, STONE, STONE2),
    el('s5-lamp-1', 'lamp', 53, 298, 24, 45, GOLD, GOLD2),
    el('s5-lamp-2', 'lamp', 944, 369, 24, 45, GOLD, GOLD2),
    el('s5-bird-1', 'bird', 470, 149, 27, 18, CREAM, GOLD),
    el('s5-bird-2', 'bird', 516, 163, 23, 16, CREAM, GOLD, undefined, true),
    el('s5-window-1', 'window', 37, 238, 36, 45, TEAL, TEAL2),
    el('s5-window-2', 'window', 37, 319, 36, 45, TEAL, TEAL2)
  ];
  return {
    id: 'harbor-boats', name: 'Harbor of Boats', tag: 'Lanterns on the water', par: 220,
    sky: ['#0d1838', '#274069'], ground: '#173a5e', elements,
    diffs: [
      { id: 's5-d1', el: 's5-boat-1', op: 'recolor', c: TEAL2, c2: WOOD, hit: { x: 132.5, y: 304, r: 38 } },
      { id: 's5-d2', el: 's5-reflection-4', op: 'move', dx: 42, dy: 0, hit: { x: 526.5, y: 393.5, r: 36 } },
      { id: 's5-d3', el: 's5-boat-2', op: 'remove', hit: { x: 310, y: 337.5, r: 38 } },
      { id: 's5-d4', el: 's5-reflection-extra', op: 'add', element: el('s5-reflection-extra', 'reflection', 780, 372, 72, 18, GOLD, GOLD2), hit: { x: 816, y: 381, r: 32 } },
      { id: 's5-d5', el: 's5-tower-1', op: 'resize', s: 1.3, hit: { x: 55.5, y: 324.5, r: 40 } },
      { id: 's5-d6', el: 's5-lantern-3', op: 'relabel', glyph: 'A', hit: { x: 620.5, y: 428.5, r: 32 } },
      { id: 's5-d7', el: 's5-crate-2', op: 'recolor', c: RED, c2: GOLD2, hit: { x: 594.5, y: 456, r: 30 } }
    ]
  };
}

// ---------------------------------------------------------------- scene 6
// Moon Gate Court (gpt-6-luna, v2): gate, twin pagodas, courtyard.
function moonGate() {
  const elements = [
    el('s6-moon', 'moon', 819, 45, 82, 82, '#f7e3ac', '#fff6d8'),
    ...stars('s6-star', [[52, 55, 9], [188, 87, 11], [324, 45, 12], [465, 76, 10], [658, 44, 13], [940, 93, 9]]),
    el('s6-cloud-1', 'cloud', 110, 119, 92, 29, PLUM, PLUM2),
    el('s6-cloud-2', 'cloud', 599, 132, 104, 31, PLUM, PLUM2),
    el('s6-wall-1', 'wall', -10, 248, 271, 203, '#75665a', '#8b7967'),
    el('s6-wall-2', 'wall', 742, 241, 274, 211, '#75665a', '#8b7967'),
    el('s6-wall-3', 'wall', 269, 315, 462, 137, '#66535a', '#80696b'),
    el('s6-gate-1', 'gate', 378, 184, 245, 268, RED, RED2),
    el('s6-pagoda-1', 'pagoda', 65, 163, 164, 191, RED, RED2),
    el('s6-pagoda-2', 'pagoda', 774, 155, 171, 196, PLUM, PLUM2),
    el('s6-roof-1', 'roof', 48, 150, 197, 50, GOLD, GOLD2),
    el('s6-roof-2', 'roof', 757, 142, 204, 54, GOLD, GOLD2),
    el('s6-tree-1', 'tree', 275, 242, 87, 156, GREEN, GREEN2),
    el('s6-tree-2', 'tree', 648, 247, 81, 148, GREEN2, GREEN),
    el('s6-tree-3', 'tree', 911, 286, 70, 126, GREEN, GREEN2),
    el('s6-pine-1', 'pine', 22, 291, 66, 126, GREEN2, GREEN),
    el('s6-pine-2', 'pine', 936, 302, 59, 113, GREEN2, GREEN),
    el('s6-lantern-1', 'lantern', 295, 341, 20, 38, GOLD, GOLD2),
    el('s6-lantern-2', 'lantern', 348, 361, 18, 35, GOLD2, GOLD),
    el('s6-lantern-3', 'lantern', 634, 345, 20, 38, GOLD, GOLD2),
    el('s6-lantern-4', 'lantern', 688, 364, 18, 35, GOLD2, GOLD),
    el('s6-lantern-5', 'lantern', 492, 421, 18, 33, GOLD, GOLD2),
    el('s6-stone-1', 'stone', 283, 464, 86, 27, STONE2, STONE),
    el('s6-stone-2', 'stone', 378, 478, 94, 24, STONE, STONE2),
    el('s6-stone-3', 'stone', 482, 463, 91, 28, STONE2, STONE),
    el('s6-stone-4', 'stone', 584, 478, 97, 24, STONE, STONE2),
    el('s6-stone-5', 'stone', 690, 463, 83, 27, STONE2, STONE),
    el('s6-jar-1', 'jar', 236, 429, 30, 39, TEAL, TEAL2),
    el('s6-jar-2', 'jar', 741, 431, 31, 37, PLUM, PLUM2),
    el('s6-jar-3', 'jar', 862, 430, 29, 38, TEAL2, TEAL),
    el('s6-person-1', 'person', 420, 391, 24, 58, RED, CREAM),
    el('s6-person-2', 'person', 553, 400, 23, 50, PLUM, CREAM),
    el('s6-person-3', 'person', 805, 397, 24, 52, TEAL, CREAM),
    el('s6-banner-1', 'banner', 476, 233, 48, 72, GOLD, RED, 'M'),
    el('s6-drum-1', 'drum', 325, 433, 45, 35, RED, RED2),
    el('s6-window-1', 'window', 106, 224, 40, 49, TEAL, TEAL2),
    el('s6-window-2', 'window', 812, 219, 41, 50, TEAL, TEAL2),
    el('s6-hill-1', 'hill', -20, 505, 1040, 123, '#34483a', '#26382f'),
    el('s6-fg-1', 'stone', 48, 548, 44, 24, STONE2, STONE),
    el('s6-fg-2', 'jar', 286, 546, 34, 48, WOOD2, WOOD),
    el('s6-fg-3', 'stone', 408, 570, 54, 22, STONE, STONE2),
    el('s6-fg-4', 'lantern', 904, 538, 34, 52, GOLD2, WOOD2),
    el('s6-fg-5', 'stone', 970, 568, 42, 20, STONE2, STONE)
  ];
  return {
    id: 'moon-gate', name: 'Moon Gate Court', tag: 'The last courtyard', par: 245,
    sky: ['#121a3e', '#2e3d73'], ground: '#26392c', elements,
    diffs: [
      { id: 's6-d1', el: 's6-window-1', op: 'remove', hit: { x: 126, y: 248.5, r: 31 } },
      { id: 's6-d2', el: 's6-stone-extra', op: 'add', element: el('s6-stone-extra', 'stone', 531, 492, 55, 27, STONE, STONE2), hit: { x: 558.5, y: 505.5, r: 30 } },
      { id: 's6-d3', el: 's6-lantern-4', op: 'recolor', c: PLUM, c2: GOLD, hit: { x: 697, y: 381.5, r: 30 } },
      { id: 's6-d4', el: 's6-pagoda-2', op: 'move', dx: -42, dy: 0, hit: { x: 838.5, y: 253, r: 40 } },
      { id: 's6-d5', el: 's6-tree-2', op: 'resize', s: 0.78, hit: { x: 688.5, y: 321, r: 36 } },
      { id: 's6-d6', el: 's6-banner-1', op: 'relabel', glyph: 'R', hit: { x: 500, y: 269, r: 31 } },
      { id: 's6-d7', el: 's6-jar-2', op: 'recolor', c: GOLD2, c2: TEAL, hit: { x: 756.5, y: 449.5, r: 30 } }
    ]
  };
}

export const SCENES = [lanternRow(), riverOfLights(), templeGarden(), kiteHill(), harborBoats(), moonGate()];
