// LANTERN ROW scene data: three moonlit panels, seven differences each.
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
  els.push(el('s1-banner-1', 'banner', 312, 190, 34, 118, RED, GOLD2, '灯'));
  els.push(el('s1-banner-2', 'banner', 652, 190, 34, 118, TEAL, CREAM, '会'));

  // The eight stalls: body, striped awning, hanging sign, one lantern.
  const glyphs = ['茶', '酒', '灯', '面', '书', '花', '糖', '饼'];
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
    id: 'lantern-row', name: 'Lantern Row', hanzi: '灯市长街', par: 120,
    sky: ['#101a3d', '#2b3a6e'], ground: '#3a3350',
    elements: els,
    diffs: [
      { id: 's1-d1', el: 's1-lantern-3', op: 'remove', hit: { x: 281, y: 383, r: 34 } },
      { id: 's1-d2', el: 's1-awning-5', op: 'recolor', c: '#3f7fbf', c2: '#8fb8e8', hit: { x: 556, y: 341, r: 40 } },
      { id: 's1-d3', el: 's1-sign-1', op: 'relabel', glyph: '汤', hit: { x: 76, y: 404, r: 34 } },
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
  els.push(el('s2-tower-sign', 'sign', 884, 96, 36, 54, CREAM, RED, '楼'));
  els.push(el('s2-tower-win', 'window', 888, 168, 28, 36, GOLD, GOLD2));
  els.push(el('s2-pine-1', 'pine', 208, 178, 72, 132, GREEN, GREEN2));

  // Willows framing the banks, drawn over the tower's foot.
  els.push(el('s2-willow-1', 'tree', 16, 225, 140, 255, GREEN, GREEN2));
  els.push(el('s2-willow-2', 'tree', 838, 240, 140, 250, GREEN, GREEN2));
  els.push(el('s2-tree-1', 'tree', 752, 302, 82, 150, '#2f6b57', TEAL2));

  // The bridge and everyone on it.
  els.push(el('s2-bridge', 'bridge', 170, 296, 660, 178, STONE, STONE2));
  els.push(el('s2-banner', 'banner', 483, 318, 34, 92, RED, GOLD2, '灯'));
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
    id: 'river-of-lights', name: 'River of Lights', hanzi: '河灯桥', par: 150,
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
      { id: 's2-d6', el: 's2-banner', op: 'relabel', glyph: '河', hit: { x: 500, y: 364, r: 38 } },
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
  els.push(el('s3-gate-sign', 'sign', 800, 306, 56, 40, CREAM, RED, '寺'));
  els.push(el('s3-banner-1', 'banner', 726, 360, 32, 110, RED, GOLD2, '福'));
  els.push(el('s3-banner-2', 'banner', 902, 360, 32, 110, RED, GOLD2, '禄'));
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
    id: 'temple-garden', name: 'Temple Garden', hanzi: '寺院庭院', par: 180,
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
      { id: 's3-d6', el: 's3-gate-sign', op: 'relabel', glyph: '禅', hit: { x: 828, y: 326, r: 36 } },
      { id: 's3-d7', el: 's3-umbrella', op: 'recolor', c: PLUM, c2: PLUM2, hit: { x: 762, y: 430, r: 40 } },
    ],
  };
}

export const SCENES = [lanternRow(), riverOfLights(), templeGarden()];
