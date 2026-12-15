// LANTERN ROW — pure game logic. No DOM, no rendering, no randomness.
//
// Contract (SPEC.md, frozen 2026-12-15): panel space is 1000x625, element
// x/y is the top-left corner with w/h size, and every scene carries exactly
// 7 diffs. A diff is { id, el, op, hit:{x,y,r}, ... } where op is one of
// remove|add|recolor|move|resize|relabel. The 'add' op carries its full
// element under `element` (the `add` key, or an object-valued `el`, are
// also accepted so scene data stays forgiving to author).

export const PANEL_W = 1000;
export const PANEL_H = 625;
export const DIFFS_PER_SCENE = 7;
export const MIN_HIT_RADIUS = 26;
export const HINTS_PER_SCENE = 3;

const FIND_POINTS = 100;
const COMBO_STEP = 20;
const MISTAKE_COST = 25;
const HINT_COST = 40;

const OPS = new Set(['remove', 'add', 'recolor', 'move', 'resize', 'relabel']);
const KINDS = new Set([
  'moon', 'star', 'cloud', 'roof', 'wall', 'stall', 'awning', 'lantern',
  'sign', 'crate', 'jar', 'table', 'cat', 'bird', 'boat', 'bridge', 'tree',
  'pine', 'pagoda', 'stone', 'lamp', 'person', 'banner', 'window',
  'reflection', 'hill', 'tower', 'gate', 'drum', 'umbrella', 'kite',
]);

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// The element an 'add' diff inserts, wherever the author put it.
function addedElement(diff) {
  if (diff.element && typeof diff.element === 'object') return diff.element;
  if (diff.add && typeof diff.add === 'object') return diff.add;
  if (diff.el && typeof diff.el === 'object') return diff.el;
  return null;
}

/**
 * Elements of the altered panel: scene.elements with every diff applied.
 * Returns fresh objects; the scene is never mutated. Diffs that reference
 * a missing element are ignored here (validateScene reports them).
 */
export function alteredElements(scene) {
  const out = [];
  const byId = new Map();
  for (const el of scene?.elements ?? []) {
    const copy = { ...el };
    out.push(copy);
    if (copy.id != null && !byId.has(copy.id)) byId.set(copy.id, copy);
  }

  for (const diff of scene?.diffs ?? []) {
    if (diff.op === 'add') {
      const fresh = addedElement(diff);
      if (fresh) {
        const copy = { ...fresh };
        out.push(copy);
        if (copy.id != null && !byId.has(copy.id)) byId.set(copy.id, copy);
      }
      continue;
    }
    const target = byId.get(diff.el);
    if (!target) continue;
    switch (diff.op) {
      case 'remove': {
        const i = out.indexOf(target);
        if (i >= 0) out.splice(i, 1);
        byId.delete(diff.el);
        break;
      }
      case 'recolor':
        if (diff.c !== undefined) target.c = diff.c;
        if (diff.c2 !== undefined) target.c2 = diff.c2;
        break;
      case 'move':
        target.x += diff.dx ?? 0;
        target.y += diff.dy ?? 0;
        break;
      case 'resize': {
        // Scale around the element's center so it grows in place.
        const s = diff.s ?? 1;
        const w = target.w * s;
        const h = target.h * s;
        target.x -= (w - target.w) / 2;
        target.y -= (h - target.h) / 2;
        target.w = w;
        target.h = h;
        break;
      }
      case 'relabel':
        if (diff.glyph !== undefined) target.glyph = diff.glyph;
        break;
      default:
        break; // unknown op: validateScene flags it, rendering just skips
    }
  }
  return out;
}

// SPEC.md names this operation applyDiffs; keep both names pointing at the
// one implementation so renderer and tests can use either.
export const applyDiffs = alteredElements;

/**
 * Which unfound diff (if any) contains panel point (x, y)?
 * Boundary counts as a hit; when radii overlap the nearest center wins,
 * so one click can never credit two differences. foundIds may be a Set,
 * an array, or omitted.
 */
export function hitTest(scene, foundIds, x, y) {
  if (!isNum(x) || !isNum(y)) return null;
  const found = foundIds instanceof Set ? foundIds : new Set(foundIds ?? []);
  let bestId = null;
  let bestDist = Infinity;
  for (const diff of scene?.diffs ?? []) {
    if (found.has(diff.id) || !diff.hit) continue;
    const dist = Math.hypot(x - diff.hit.x, y - diff.hit.y);
    if (dist <= diff.hit.r && dist < bestDist) {
      bestId = diff.id;
      bestDist = dist;
    }
  }
  return bestId;
}

/** Fresh play state for a scene. startedAt/elapsed are driven by the UI. */
export function createGame(scene) {
  return {
    sceneId: scene?.id ?? null,
    found: [],
    mistakes: 0,
    hintsLeft: HINTS_PER_SCENE,
    hintsUsed: 0,
    combo: 0,
    bestCombo: 0,
    score: 0,
    startedAt: null,
    elapsed: 0,
    status: 'play',
  };
}

/**
 * Credit a find: 100 points plus 20 per current combo step, then the
 * combo grows. A duplicate find is ignored and pays 0.
 * Returns the points gained.
 */
export function applyFind(state, diffId) {
  if (state.found.includes(diffId)) return 0;
  const points = FIND_POINTS + COMBO_STEP * state.combo;
  state.score += points;
  state.combo += 1;
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;
  state.found.push(diffId);
  return points;
}

/** Wrong click: -25 points (score floors at 0), combo resets. */
export function applyMistake(state) {
  state.mistakes += 1;
  state.combo = 0;
  state.score = Math.max(0, state.score - MISTAKE_COST);
  return state.score;
}

/**
 * Spend a hint lantern: -40 points (floored at 0), returns the first
 * unfound diff for the UI to pulse. Returns null — charging nothing —
 * when no lanterns remain or everything is already found.
 */
export function applyHint(state, scene) {
  if (state.hintsLeft <= 0) return null;
  const target = (scene?.diffs ?? []).find((d) => !state.found.includes(d.id));
  if (!target) return null;
  state.hintsLeft -= 1;
  state.hintsUsed += 1;
  state.score = Math.max(0, state.score - HINT_COST);
  return target;
}

/** How many differences are still hiding. */
export function remaining(state, scene) {
  const found = new Set(state.found);
  return (scene?.diffs ?? []).filter((d) => !found.has(d.id)).length;
}

/** Won when every diff is found. A zero-diff scene is invalid, never won. */
export function isWin(state, scene) {
  const total = scene?.diffs?.length ?? 0;
  return total > 0 && remaining(state, scene) === 0;
}

/** Speed bonus at settlement: 2 points per second under par, rounded. */
export function finishBonus(scene, elapsedSec) {
  if (!isNum(scene?.par) || !isNum(elapsedSec)) return 0;
  return Math.round(Math.max(0, scene.par - Math.max(0, elapsedSec)) * 2);
}

/**
 * 3 stars: at/under par, at most 2 mistakes, no hints.
 * 2 stars: within 1.6x par and at most 5 mistakes. Otherwise 1.
 */
export function starsFor(scene, { elapsed, mistakes, hintsUsed } = {}) {
  const par = scene?.par;
  if (!isNum(par)) return 1;
  if (elapsed <= par && mistakes <= 2 && hintsUsed === 0) return 3;
  if (elapsed <= par * 1.6 && mistakes <= 5) return 2;
  return 1;
}

// ---- scene validation (used by tests against the real scene data) ----

function checkElement(el, label, problems) {
  if (!el || typeof el !== 'object') {
    problems.push(`${label}: element is missing`);
    return;
  }
  const name = el.id ?? label;
  if (!el.id) problems.push(`${label}: element has no id`);
  if (!KINDS.has(el.kind)) problems.push(`element ${name}: unknown kind "${el.kind}"`);
  if (![el.x, el.y, el.w, el.h].every(isNum)) {
    problems.push(`element ${name}: x/y/w/h must be finite numbers`);
    return;
  }
  if (el.w <= 0 || el.h <= 0) {
    problems.push(`element ${name}: size must be positive (w=${el.w}, h=${el.h})`);
  }
  // Elements may bleed past an edge (hills, roofs), but one lying fully
  // outside the panel can never be seen or clicked.
  if (el.x + el.w < 0 || el.x > PANEL_W || el.y + el.h < 0 || el.y > PANEL_H) {
    problems.push(`element ${name}: bounds lie fully outside the ${PANEL_W}x${PANEL_H} panel`);
  }
}

/**
 * Structural check of one scene against the frozen contract.
 * Returns an array of human-readable problems; [] means valid.
 */
export function validateScene(scene) {
  const problems = [];
  if (!scene || typeof scene !== 'object') return ['scene is not an object'];
  if (!scene.id) problems.push('scene has no id');
  if (!isNum(scene.par) || scene.par <= 0) {
    problems.push(`scene ${scene.id ?? '?'}: par must be a positive number of seconds`);
  }

  const elements = Array.isArray(scene.elements) ? scene.elements : null;
  if (!elements) problems.push('scene elements must be an array');
  const diffs = Array.isArray(scene.diffs) ? scene.diffs : null;
  if (!diffs) problems.push('scene diffs must be an array');
  if (!elements || !diffs) return problems;

  if (diffs.length !== DIFFS_PER_SCENE) {
    problems.push(`scene ${scene.id}: expected ${DIFFS_PER_SCENE} diffs, found ${diffs.length}`);
  }

  const elementIds = new Set();
  for (const el of elements) {
    checkElement(el, 'scene', problems);
    if (el?.id) {
      if (elementIds.has(el.id)) problems.push(`duplicate element id "${el.id}"`);
      elementIds.add(el.id);
    }
  }

  const diffIds = new Set();
  for (const diff of diffs) {
    const name = diff?.id ?? '(unnamed diff)';
    if (!diff?.id) problems.push('a diff has no id');
    else if (diffIds.has(diff.id)) problems.push(`duplicate diff id "${diff.id}"`);
    else diffIds.add(diff.id);

    if (!OPS.has(diff?.op)) {
      problems.push(`diff ${name}: unknown op "${diff?.op}"`);
      continue;
    }

    const hit = diff.hit;
    if (!hit || ![hit.x, hit.y, hit.r].every(isNum)) {
      problems.push(`diff ${name}: hit {x,y,r} is missing or not numeric`);
    } else {
      if (hit.x < 0 || hit.x > PANEL_W || hit.y < 0 || hit.y > PANEL_H) {
        problems.push(`diff ${name}: hit center (${hit.x},${hit.y}) is out of panel bounds`);
      }
      if (hit.r < MIN_HIT_RADIUS) {
        problems.push(`diff ${name}: hit radius ${hit.r} is below the ${MIN_HIT_RADIUS} minimum`);
      }
    }

    if (diff.op === 'add') {
      const fresh = addedElement(diff);
      if (!fresh) {
        problems.push(`diff ${name}: add diff carries no element`);
      } else {
        checkElement(fresh, `diff ${name} add`, problems);
        if (fresh.id && elementIds.has(fresh.id)) {
          problems.push(`diff ${name}: added element id "${fresh.id}" duplicates a scene element`);
        }
      }
      continue;
    }

    if (!elementIds.has(diff.el)) {
      problems.push(`diff ${name}: references unknown element "${diff.el}"`);
      continue;
    }
    if (diff.op === 'recolor' && diff.c === undefined && diff.c2 === undefined) {
      problems.push(`diff ${name}: recolor carries neither c nor c2`);
    }
    if (diff.op === 'move' && (!isNum(diff.dx) || !isNum(diff.dy) || (diff.dx === 0 && diff.dy === 0))) {
      problems.push(`diff ${name}: move needs a non-zero dx/dy`);
    }
    if (diff.op === 'resize' && (!isNum(diff.s) || diff.s <= 0 || diff.s === 1)) {
      problems.push(`diff ${name}: resize scale s must be positive and not 1`);
    }
    if (diff.op === 'relabel' && !diff.glyph) {
      problems.push(`diff ${name}: relabel carries no glyph`);
    }
  }
  return problems;
}
