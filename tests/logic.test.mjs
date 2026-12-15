// Unit tests for game/src/logic.js — pure logic, no DOM.
// Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  alteredElements,
  hitTest,
  createGame,
  applyFind,
  applyMistake,
  applyHint,
  remaining,
  isWin,
  finishBonus,
  starsFor,
  validateScene,
} from '../game/src/logic.js';

// A small but contract-valid scene: 7 diffs covering every op.
function makeScene() {
  return {
    id: 'test-scene',
    name: 'Test Row',
    tag: 'Test stalls',
    par: 120,
    sky: ['#101a3a', '#2a1e4f'],
    elements: [
      { id: 'moon1', kind: 'moon', x: 820, y: 40, w: 90, h: 90, c: '#f5e6b8' },
      { id: 'lantern1', kind: 'lantern', x: 100, y: 200, w: 60, h: 80, c: '#d64541', c2: '#8e2323' },
      { id: 'sign1', kind: 'sign', x: 300, y: 180, w: 80, h: 50, c: '#3a2a1a', glyph: 'T' },
      { id: 'crate1', kind: 'crate', x: 500, y: 420, w: 70, h: 70, c: '#8a6238' },
      { id: 'cat1', kind: 'cat', x: 650, y: 460, w: 60, h: 40, c: '#222222' },
      { id: 'jar1', kind: 'jar', x: 200, y: 430, w: 50, h: 60, c: '#4a6b8a' },
      { id: 'stall1', kind: 'stall', x: 50, y: 300, w: 180, h: 160, c: '#6b3a2a' },
    ],
    diffs: [
      { id: 'd-remove', el: 'jar1', op: 'remove', hit: { x: 225, y: 460, r: 40 } },
      {
        id: 'd-add', op: 'add',
        element: { id: 'bird1', kind: 'bird', x: 400, y: 80, w: 50, h: 30, c: '#e8e8f0' },
        hit: { x: 425, y: 95, r: 35 },
      },
      { id: 'd-recolor', el: 'lantern1', op: 'recolor', c: '#ffd166', c2: '#ff8c42', hit: { x: 130, y: 240, r: 45 } },
      { id: 'd-move', el: 'cat1', op: 'move', dx: 40, dy: -10, hit: { x: 700, y: 470, r: 40 } },
      { id: 'd-resize', el: 'moon1', op: 'resize', s: 1.5, hit: { x: 865, y: 85, r: 60 } },
      { id: 'd-relabel', el: 'sign1', op: 'relabel', glyph: 'W', hit: { x: 340, y: 205, r: 40 } },
      { id: 'd-shift', el: 'crate1', op: 'move', dx: -30, dy: 0, hit: { x: 505, y: 455, r: 45 } },
    ],
  };
}

const byId = (els, id) => els.find((e) => e.id === id);

// ---------- alteredElements ----------

test('alteredElements applies every op', () => {
  const out = alteredElements(makeScene());
  assert.equal(byId(out, 'jar1'), undefined, 'remove drops the element');
  assert.equal(byId(out, 'bird1')?.kind, 'bird', 'add inserts the new element');
  assert.equal(byId(out, 'lantern1').c, '#ffd166', 'recolor swaps main color');
  assert.equal(byId(out, 'lantern1').c2, '#ff8c42', 'recolor swaps second color');
  assert.equal(byId(out, 'cat1').x, 690, 'move shifts x by dx');
  assert.equal(byId(out, 'cat1').y, 450, 'move shifts y by dy');
  assert.equal(byId(out, 'moon1').w, 135, 'resize scales w');
  assert.equal(byId(out, 'moon1').h, 135, 'resize scales h');
  assert.equal(byId(out, 'moon1').x, 797.5, 'resize keeps the element centered');
  assert.equal(byId(out, 'moon1').y, 17.5, 'resize keeps the element centered');
  assert.equal(byId(out, 'sign1').glyph, 'W', 'relabel swaps the glyph');
  assert.equal(byId(out, 'crate1').x, 470, 'second move applies too');
  assert.equal(out.length, 7, 'one removed, one added: length unchanged');
});

test('alteredElements does not mutate the scene', () => {
  const scene = makeScene();
  const snapshot = structuredClone(scene);
  const out = alteredElements(scene);
  assert.deepEqual(scene, snapshot, 'input scene untouched');
  assert.notEqual(out, scene.elements, 'returns a new array');
  assert.notEqual(byId(out, 'cat1'), byId(scene.elements, 'cat1'), 'elements are copies');
});

test('alteredElements accepts add payloads under el/add keys too', () => {
  const scene = makeScene();
  scene.diffs = [
    { id: 'a1', op: 'add', el: { id: 'kite1', kind: 'kite', x: 10, y: 10, w: 40, h: 40, c: '#fff' }, hit: { x: 30, y: 30, r: 30 } },
    { id: 'a2', op: 'add', add: { id: 'drum1', kind: 'drum', x: 900, y: 500, w: 60, h: 60, c: '#c33' }, hit: { x: 930, y: 530, r: 40 } },
  ];
  const out = alteredElements(scene);
  assert.ok(byId(out, 'kite1'), 'el-as-element add works');
  assert.ok(byId(out, 'drum1'), 'add-key add works');
});

test('alteredElements ignores diffs pointing at missing elements', () => {
  const scene = makeScene();
  scene.diffs = [{ id: 'ghost', el: 'nope', op: 'recolor', c: '#000', hit: { x: 1, y: 1, r: 30 } }];
  assert.equal(alteredElements(scene).length, scene.elements.length);
});

// ---------- hitTest ----------

test('hitTest finds a diff inside its radius, boundary inclusive', () => {
  const scene = makeScene();
  assert.equal(hitTest(scene, [], 225, 460), 'd-remove', 'center hits');
  assert.equal(hitTest(scene, [], 265, 460), 'd-remove', 'point exactly r away hits');
  assert.equal(hitTest(scene, [], 266, 460), null, 'just outside misses');
  assert.equal(hitTest(scene, [], 10, 610), null, 'far away misses');
  assert.equal(hitTest(scene, [], Number.NaN, 100), null, 'NaN point misses');
});

test('hitTest never re-hits an already-found diff (array or Set)', () => {
  const scene = makeScene();
  assert.equal(hitTest(scene, ['d-remove'], 225, 460), null);
  assert.equal(hitTest(scene, new Set(['d-remove']), 225, 460), null);
  assert.equal(hitTest(scene, undefined, 225, 460), 'd-remove', 'missing found list is empty');
});

test('hitTest returns the nearest center when radii overlap', () => {
  const scene = makeScene();
  scene.diffs = [
    { id: 'left', el: 'jar1', op: 'remove', hit: { x: 200, y: 300, r: 80 } },
    { id: 'right', el: 'cat1', op: 'remove', hit: { x: 260, y: 300, r: 80 } },
  ];
  assert.equal(hitTest(scene, [], 245, 300), 'right', 'closer to right center');
  assert.equal(hitTest(scene, [], 215, 300), 'left', 'closer to left center');
  assert.equal(hitTest(scene, ['right'], 245, 300), 'left', 'found one skipped, unfound still credited');
});

// ---------- game state / scoring ----------

test('createGame starts in the documented state', () => {
  assert.deepEqual(createGame(makeScene()), {
    sceneId: 'test-scene', found: [], mistakes: 0, hintsLeft: 3, hintsUsed: 0,
    combo: 0, bestCombo: 0, score: 0, startedAt: null, elapsed: 0, status: 'play',
  });
});

test('applyFind pays 100 + 20 per combo step and tracks best combo', () => {
  const s = createGame(makeScene());
  assert.equal(applyFind(s, 'd-remove'), 100);
  assert.equal(applyFind(s, 'd-add'), 120);
  assert.equal(applyFind(s, 'd-move'), 140);
  assert.equal(s.score, 360);
  assert.equal(s.combo, 3);
  assert.equal(s.bestCombo, 3);
  assert.deepEqual(s.found, ['d-remove', 'd-add', 'd-move']);
});

test('applyFind ignores a duplicate find', () => {
  const s = createGame(makeScene());
  applyFind(s, 'd-remove');
  assert.equal(applyFind(s, 'd-remove'), 0, 'duplicate pays nothing');
  assert.equal(s.score, 100);
  assert.equal(s.combo, 1, 'duplicate does not grow the combo');
  assert.equal(s.found.length, 1);
});

test('applyMistake costs 25, resets combo, and floors score at 0', () => {
  const s = createGame(makeScene());
  applyFind(s, 'd-remove'); // 100
  applyFind(s, 'd-add'); // +120 = 220, combo 2
  applyMistake(s);
  assert.equal(s.score, 195);
  assert.equal(s.mistakes, 1);
  assert.equal(s.combo, 0);
  assert.equal(s.bestCombo, 2, 'best combo survives a mistake');
  assert.equal(applyFind(s, 'd-move'), 100, 'combo restarts from zero after a mistake');

  const poor = createGame(makeScene());
  poor.score = 10;
  applyMistake(poor);
  assert.equal(poor.score, 0, 'score never goes negative');
});

test('applyHint spends a lantern, costs 40, returns first unfound diff', () => {
  const scene = makeScene();
  const s = createGame(scene);
  applyFind(s, 'd-remove'); // 100
  const hint = applyHint(s, scene);
  assert.equal(hint.id, 'd-add', 'first unfound diff in scene order');
  assert.equal(s.hintsLeft, 2);
  assert.equal(s.hintsUsed, 1);
  assert.equal(s.score, 60, 'hint costs 40');
});

test('applyHint floors score at 0 and stops when lanterns run out', () => {
  const scene = makeScene();
  const s = createGame(scene);
  s.score = 15;
  assert.ok(applyHint(s, scene));
  assert.equal(s.score, 0, 'hint cost floors at 0');
  assert.ok(applyHint(s, scene));
  assert.ok(applyHint(s, scene));
  assert.equal(s.hintsLeft, 0);
  assert.equal(applyHint(s, scene), null, 'exhausted hints return null');
  assert.equal(s.hintsUsed, 3, 'failed hint does not count as used');
});

test('applyHint charges nothing when nothing is left to find', () => {
  const scene = makeScene();
  const s = createGame(scene);
  for (const d of scene.diffs) applyFind(s, d.id);
  const scoreBefore = s.score;
  assert.equal(applyHint(s, scene), null);
  assert.equal(s.hintsLeft, 3, 'no lantern spent on an empty board');
  assert.equal(s.score, scoreBefore, 'no points charged');
});

test('remaining and isWin follow the found list', () => {
  const scene = makeScene();
  const s = createGame(scene);
  assert.equal(remaining(s, scene), 7);
  assert.equal(isWin(s, scene), false);
  for (const d of scene.diffs.slice(0, 6)) applyFind(s, d.id);
  assert.equal(remaining(s, scene), 1);
  assert.equal(isWin(s, scene), false);
  applyFind(s, scene.diffs[6].id);
  assert.equal(remaining(s, scene), 0);
  assert.equal(isWin(s, scene), true);
});

test('a scene with zero diffs is never a win', () => {
  const scene = { ...makeScene(), diffs: [] };
  assert.equal(isWin(createGame(scene), scene), false);
});

// ---------- bonus / stars ----------

test('finishBonus pays 2 per second under par, rounded, never negative', () => {
  const scene = makeScene(); // par 120
  assert.equal(finishBonus(scene, 90), 60);
  assert.equal(finishBonus(scene, 120), 0);
  assert.equal(finishBonus(scene, 150), 0);
  assert.equal(finishBonus(scene, 119.7), 1, 'fractional seconds round');
  assert.equal(finishBonus(scene, 0), 240);
});

test('starsFor applies the par / mistake / hint bands', () => {
  const scene = makeScene(); // par 120, par*1.6 = 192
  assert.equal(starsFor(scene, { elapsed: 120, mistakes: 2, hintsUsed: 0 }), 3, 'clean run at par');
  assert.equal(starsFor(scene, { elapsed: 60, mistakes: 0, hintsUsed: 0 }), 3);
  assert.equal(starsFor(scene, { elapsed: 120, mistakes: 2, hintsUsed: 1 }), 2, 'a hint costs the third star');
  assert.equal(starsFor(scene, { elapsed: 121, mistakes: 0, hintsUsed: 0 }), 2, 'just over par');
  assert.equal(starsFor(scene, { elapsed: 100, mistakes: 3, hintsUsed: 0 }), 2, 'third mistake costs the third star');
  assert.equal(starsFor(scene, { elapsed: 192, mistakes: 5, hintsUsed: 3 }), 2, 'edge of the two-star band');
  assert.equal(starsFor(scene, { elapsed: 193, mistakes: 0, hintsUsed: 0 }), 1, 'past 1.6x par');
  assert.equal(starsFor(scene, { elapsed: 100, mistakes: 6, hintsUsed: 0 }), 1, 'sixth mistake drops to one star');
});

// ---------- validateScene ----------

test('validateScene accepts the contract-valid fixture', () => {
  assert.deepEqual(validateScene(makeScene()), []);
});

test('validateScene catches structural problems', () => {
  const cases = [
    ['wrong diff count', (s) => { s.diffs.pop(); }, /diff/i],
    ['hit center out of bounds', (s) => { s.diffs[0].hit.x = 1200; }, /hit/i],
    ['hit radius too small', (s) => { s.diffs[0].hit.r = 10; }, /radius|hit/i],
    ['missing hit', (s) => { delete s.diffs[0].hit; }, /hit/i],
    ['diff references unknown element', (s) => { s.diffs[0].el = 'ghost'; }, /ghost|element/i],
    ['duplicate element id', (s) => { s.elements.push({ ...s.elements[0] }); }, /duplicate/i],
    ['duplicate diff id', (s) => { s.diffs[1].id = s.diffs[0].id; }, /duplicate/i],
    ['element with no size', (s) => { s.elements[0].w = 0; }, /moon1|size|bounds/i],
    ['element fully outside panel', (s) => { s.elements[0].x = 5000; }, /moon1|bounds|outside/i],
    ['unknown op', (s) => { s.diffs[0].op = 'explode'; }, /op/i],
    ['add without an element', (s) => { delete s.diffs[1].element; }, /add|element/i],
    ['resize with bad scale', (s) => { s.diffs[4].s = 0; }, /resize|scale/i],
    ['move that goes nowhere', (s) => { s.diffs[3].dx = 0; s.diffs[3].dy = 0; }, /move/i],
    ['bad par', (s) => { s.par = 0; }, /par/i],
  ];
  for (const [name, mutate, pattern] of cases) {
    const scene = makeScene();
    mutate(scene);
    const problems = validateScene(scene);
    assert.ok(problems.length > 0, `${name}: expected problems, got none`);
    assert.ok(
      problems.some((p) => pattern.test(p)),
      `${name}: expected a problem matching ${pattern}, got ${JSON.stringify(problems)}`,
    );
  }
  assert.ok(validateScene(null).length > 0, 'null scene is a problem, not a crash');
  assert.ok(validateScene({}).length > 0, 'empty object reports problems');
});

// ---------- real scenes (once scenes.js lands) ----------

test('real scenes are valid with 7 diffs each', async (t) => {
  const scenesPath = fileURLToPath(new URL('../game/src/scenes.js', import.meta.url));
  if (!existsSync(scenesPath)) {
    t.skip('game/src/scenes.js does not exist yet');
    return;
  }
  const mod = await import(scenesPath);
  const scenes = mod.SCENES ?? mod.scenes ?? mod.default;
  assert.ok(Array.isArray(scenes) && scenes.length > 0, 'scenes.js exports a non-empty SCENES array');
  for (const scene of scenes) {
    assert.equal(scene.diffs.length, 7, `${scene.id} has 7 diffs`);
    assert.deepEqual(validateScene(scene), [], `${scene.id} validates clean`);
  }
});

// ---------- v2 catalogue (kimi-k3.1-pro, OpenCode Go) ----------
import { SCENES } from '../game/src/scenes.js';

test("scene catalogue is complete, valid, and ordered", () => {
  assert.equal(SCENES.length, 6);
  assert.equal(SCENES.reduce((n, s) => n + s.diffs.length, 0), 42);
  assert.equal(new Set(SCENES.map(s => s.id)).size, SCENES.length);
  for (const s of SCENES) assert.deepEqual(validateScene(s), [], s.id);
  for (let i = 1; i < SCENES.length; i++) {
    assert.ok(SCENES[i].par > SCENES[i - 1].par, "par must strictly increase");
  }
});

test("scene text, glyphs, and hit areas are valid", () => {
  const cjk = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
  for (const s of SCENES) {
    assert.doesNotMatch(s.name, cjk, s.id);
    assert.doesNotMatch(s.tag, cjk, s.id);
    for (const e of s.elements) {
      if (e.glyph !== undefined) {
        assert.match(e.glyph, /^[A-Z]$/, `${s.id}/${e.id}`);
      }
    }
    for (const d of s.diffs) {
      if (d.op === "relabel") {
        assert.match(d.glyph, /^[A-Z]$/, `${s.id}/${d.id}`);
      }
      const { x, y, r } = d.hit;
      assert.ok(r >= 26, `${s.id}/${d.id} radius`);
      assert.ok(x >= 0 && x <= 1000 && y >= 0 && y <= 625,
        `${s.id}/${d.id} bounds`);
    }
  }
});

test("altered element counts match add and remove operations", () => {
  for (const s of SCENES) {
    const delta = s.diffs.reduce((n, d) =>
      n + (d.op === "add" ? 1 : d.op === "remove" ? -1 : 0), 0);
    assert.equal(alteredElements(s).length, s.elements.length + delta, s.id);
  }
});

test("every diff centre hits a containing diff circle when none are found", () => {
  for (const s of SCENES) {
    for (const d of s.diffs) {
      const p = d.hit;
      const id = hitTest(s, new Set(), p.x, p.y);
      const result = s.diffs.find(candidate => candidate.id === id);
      assert.ok(result, `${s.id}/${d.id} returned ${id}`);
      const h = result.hit;
      assert.ok((p.x - h.x) ** 2 + (p.y - h.y) ** 2 <= h.r ** 2,
        `${s.id}/${d.id} returned a non-containing circle`);
    }
  }
});
