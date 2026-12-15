// LANTERN ROW — integrator UI: state machine, HUD, input, audio, shot modes.
// Scenes, painting and pure rules live in scenes.js / render.js / logic.js
// (frozen contract in SPEC.md). This file only wires them together.
// Panel space is 1000 x 625 on both canvases; CSS scales them to fit.
import { SCENES } from './scenes.js';
import { drawPanel } from './render.js';
import {
  createGame, hitTest, applyFind, applyMistake, applyHint,
  remaining, isWin, finishBonus, starsFor,
} from './logic.js';

const PANEL_W = 1000;
const PANEL_H = 625;
const HINTS_PER_SCENE = 3;
const PRAISE = ['Found it!', 'Sharp eyes!', 'There it is!', 'Well spotted!', 'Lantern lit!'];

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot'); // play | title | late | win | null
const SHOT_T = 1.25; // frozen ambient time for deterministic screenshots
if (shotMode) document.body.classList.add('shot');

const $ = (id) => document.getElementById(id);
const els = {
  app: $('app'),
  titleScreen: $('titleScreen'), gameScreen: $('gameScreen'),
  titleArt: $('titleArt'), sceneCards: $('sceneCards'),
  sceneName: $('sceneName'),
  remainingCount: $('remainingCount'), lanternDots: $('lanternDots'),
  foundCount: $('foundCount'), progressDots: $('progressDots'),
  scoreVal: $('scoreVal'), timerLab: $('timerLab'), timerVal: $('timerVal'),
  comboVal: $('comboVal'), hintBtn: $('hintBtn'), hintLanterns: $('hintLanterns'),
  pauseBtn: $('pauseBtn'), restartBtn: $('restartBtn'),
  muteBtn: $('muteBtn'), titleBtn: $('titleBtn'),
  message: $('message'),
  pauseOverlay: $('pauseOverlay'), winOverlay: $('winOverlay'),
  resumeBtn: $('resumeBtn'), pauseRestartBtn: $('pauseRestartBtn'), pauseTitleBtn: $('pauseTitleBtn'),
  winTitle: $('winTitle'), winStars: $('winStars'), winTime: $('winTime'),
  winMistakes: $('winMistakes'), winHints: $('winHints'), winBonus: $('winBonus'),
  winScore: $('winScore'), winBest: $('winBest'),
  nextBtn: $('nextBtn'), replayBtn: $('replayBtn'), winTitleBtn: $('winTitleBtn'),
  panels: [$('panel0'), $('panel1')],
  wraps: [$('wrap0'), $('wrap1')],
};
const panelCtx = els.panels.map((c) => c.getContext('2d'));
const titleCtx = els.titleArt.getContext('2d');

// ---------------------------------------------------------------- state
const state = {
  mode: 'title', // title | play | pause | win
  sceneIndex: 0,
  scene: SCENES[0],
  logicState: null,
  found: new Set(),
  foundIds: [],
  foundAt: new Map(), // diffId -> performance.now() for the ring pop
  score: 0,
  combo: 0,
  bestCombo: 0,
  mistakes: 0,
  hintsLeft: HINTS_PER_SCENE,
  hintsUsed: 0,
  elapsed: 0, // seconds, accumulates only while playing
  bonus: 0,
  stars: 0,
  hintDiffId: null,
  hintUntil: 0,
  ripples: [], // {side, x, y, started}
  crosshair: { side: 0, x: PANEL_W / 2, y: PANEL_H / 2, visible: false },
  hover: { side: -1, x: 0, y: 0 },
  pauseT: 0,
  praiseIndex: 0,
};

let muted = false;
try { muted = window.localStorage.getItem('lantern-row-muted') === '1'; } catch { muted = false; }

// ------------------------------------------------- defensive logic calls
// The logic module is written in parallel to the same frozen contract.
// These wrappers accept the plausible signatures and fall back to the
// scoring rules in SPEC.md, so the UI can never soft-lock on a mismatch.
function safeCall(fn, ...args) {
  try { return fn(...args); } catch { return undefined; }
}
function syncLogicState() {
  const s = state.logicState;
  if (!s || typeof s !== 'object') return;
  try {
    s.scene = state.scene;
    s.sceneId = state.scene.id;
    s.par = state.scene.par;
    s.found = [...state.found]; // logic.js keeps found as an array of ids
    s.foundIds = state.foundIds;
    s.score = state.score;
    s.combo = state.combo;
    s.mistakes = state.mistakes;
    s.hintsLeft = state.hintsLeft;
    s.hintsUsed = state.hintsUsed;
    s.elapsed = state.elapsed;
    s.seconds = Math.floor(state.elapsed);
    s.time = Math.floor(state.elapsed);
  } catch { /* frozen state object: our own fields stay authoritative */ }
}
function adoptLogicResult(result) {
  if (result && typeof result === 'object' && result !== state.logicState) {
    state.logicState = result;
  }
}
function remainingCount() {
  const own = state.scene.diffs.length - state.found.size;
  if (!state.logicState) return own;
  syncLogicState();
  const r = safeCall(remaining, state.logicState, state.scene);
  if (typeof r !== 'number' || !Number.isFinite(r) || r < 0 || r > state.scene.diffs.length) return own;
  if (r === 0 && own > 0) return own; // never declare a win the found-set disagrees with
  return Math.round(r);
}
function computeFinishBonus() {
  const seconds = Math.floor(state.elapsed);
  syncLogicState();
  const candidates = [
    safeCall(finishBonus, state.scene, seconds),
    safeCall(finishBonus, state.logicState),
    safeCall(finishBonus, state.scene.par, seconds),
  ];
  for (const c of candidates) {
    if (typeof c === 'number' && Number.isFinite(c) && c >= 0 && c <= state.scene.par * 2 + 60) {
      return Math.round(c);
    }
  }
  return Math.max(0, state.scene.par - seconds) * 2;
}
function computeStars() {
  const seconds = Math.floor(state.elapsed);
  syncLogicState();
  const candidates = [
    safeCall(starsFor, state.scene, { elapsed: seconds, mistakes: state.mistakes, hintsUsed: state.hintsUsed }),
    safeCall(starsFor, state.logicState),
    safeCall(starsFor, state.scene, seconds, state.mistakes, state.hintsUsed),
  ];
  for (const c of candidates) {
    if (Number.isInteger(c) && c >= 1 && c <= 3) return c;
  }
  let stars = 1;
  if (seconds <= state.scene.par * 1.25 && state.mistakes + state.hintsUsed <= 4) stars = 2;
  if (seconds <= state.scene.par && state.mistakes + state.hintsUsed <= 1) stars = 3;
  return stars;
}
function logicSaysWin() {
  syncLogicState();
  const a = safeCall(isWin, state.logicState, state.scene);
  if (typeof a === 'boolean') return a;
  const b = safeCall(isWin, state.scene, state.found);
  return typeof b === 'boolean' ? b : null;
}

// ---------------------------------------------------------------- audio
let audioCtx = null;
function ensureAudio() {
  if (shotMode) return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function tone(freq, { dur = 0.25, type = 'sine', gain = 0.16, delay = 0, slideTo = null } = {}) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}
function pluck(freq, delay = 0, gain = 0.16) {
  tone(freq, { dur: 0.5, type: 'triangle', gain, delay });
  tone(freq * 2, { dur: 0.28, type: 'sine', gain: gain * 0.35, delay });
  tone(freq * 3, { dur: 0.14, type: 'sine', gain: gain * 0.12, delay });
}
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
const sfx = {
  click() { tone(880, { dur: 0.06, type: 'triangle', gain: 0.05 }); },
  find(combo) {
    const base = PENTATONIC[Math.min(combo - 1, PENTATONIC.length - 3)];
    pluck(base, 0, 0.18);
    pluck(base * 1.5, 0.07, 0.13);
    pluck(base * 2, 0.14, 0.1);
  },
  mistake() {
    tone(140, { dur: 0.28, type: 'sine', gain: 0.22, slideTo: 62 });
    tone(70, { dur: 0.32, type: 'triangle', gain: 0.14, slideTo: 45 });
  },
  hint() {
    tone(1567.98, { dur: 0.7, type: 'sine', gain: 0.1 });
    tone(2093.0, { dur: 0.9, type: 'sine', gain: 0.07, delay: 0.12 });
  },
  win() {
    [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5].forEach((f, i) => pluck(f, i * 0.11, 0.17));
    pluck(1567.98, 0.72, 0.14);
    pluck(2093.0, 0.84, 0.1);
  },
  denied() { tone(220, { dur: 0.16, type: 'square', gain: 0.04, slideTo: 180 }); },
};

// ------------------------------------------------------------ persistence
function bestKey(sceneId) { return `lantern-row-best-${sceneId}`; }
function readBest(sceneId) {
  try {
    const raw = window.localStorage.getItem(bestKey(sceneId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.score !== 'number') return null;
    return parsed;
  } catch { return null; }
}
function saveBest(sceneId, record) {
  try { window.localStorage.setItem(bestKey(sceneId), JSON.stringify(record)); } catch { /* private mode */ }
}

// ---------------------------------------------------------------- helpers
function fmtTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function setMessage(html) { els.message.innerHTML = html; }
function diffById(id) { return state.scene.diffs.find((d) => d.id === id) || null; }

function fitToWindow() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  els.app.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
window.addEventListener('resize', fitToWindow);

// ------------------------------------------------------------------- HUD
function renderHud() {
  const left = remainingCount();
  els.remainingCount.textContent = `${left} LEFT`;
  els.lanternDots.innerHTML = state.scene.diffs
    .map((d) => `<span class="dot${state.found.has(d.id) ? ' lit' : ''}"></span>`)
    .join('');
  els.foundCount.textContent = `${state.found.size} OF ${state.scene.diffs.length} FOUND`;
  els.progressDots.innerHTML = state.scene.diffs
    .map((d) => `<span class="pdot${state.found.has(d.id) ? ' lit' : ''}"></span>`)
    .join('');
  els.scoreVal.textContent = String(state.score);
  els.timerLab.textContent = `TIME · PAR ${fmtTime(state.scene.par)}`;
  els.timerVal.textContent = fmtTime(state.elapsed);
  els.timerVal.classList.toggle('over', state.elapsed > state.scene.par);
  els.comboVal.textContent = state.combo >= 2 ? `✦ ×${state.combo}` : '—';
  els.comboVal.classList.toggle('hot', state.combo >= 3);
  els.hintLanterns.innerHTML = Array.from({ length: HINTS_PER_SCENE }, (_, i) =>
    `<span class="hlantern${i < state.hintsLeft ? '' : ' spent'}"></span>`).join('');
  els.hintBtn.disabled = state.mode !== 'play' || state.hintsLeft <= 0;
  els.muteBtn.textContent = muted ? '♪ Muted' : '♪ Sound';
}

// ------------------------------------------------------------- title cards
function renderCards() {
  els.sceneCards.innerHTML = '';
  SCENES.forEach((scene, index) => {
    const best = readBest(scene.id);
    const card = document.createElement('div');
    card.className = 'card';
    const bestLine = best
      ? `Best <b>${best.score}</b> · ${'★'.repeat(best.stars || 0)}${'☆'.repeat(3 - (best.stars || 0))} · ${fmtTime(best.time || 0)}`
      : 'Not played yet — be the first to light it.';
    card.innerHTML = `
      <div class="num">SCENE ${index + 1} OF ${SCENES.length}</div>
      <h2>${scene.name}</h2>
      <div class="tag">${scene.tag || ''}</div>
      <div class="meta"><b>${scene.diffs.length} differences</b> · par <b>${fmtTime(scene.par)}</b> · 3 hint lanterns</div>
      <div class="best">${bestLine}</div>
      <button class="btn gold play" type="button">▶ Play</button>`;
    card.querySelector('.play').addEventListener('click', (e) => {
      e.currentTarget.blur();
      sfx.click();
      startScene(index);
    });
    els.sceneCards.appendChild(card);
  });
}

// ------------------------------------------------------------- flow control
function showTitle() {
  state.mode = 'title';
  els.gameScreen.hidden = true;
  els.titleScreen.hidden = false;
  els.pauseOverlay.hidden = true;
  els.winOverlay.hidden = true;
  renderCards();
}
function startScene(index) {
  state.sceneIndex = Math.max(0, Math.min(SCENES.length - 1, index));
  state.scene = SCENES[state.sceneIndex];
  state.logicState = safeCall(createGame, state.scene)
    ?? safeCall(createGame, state.scene.id)
    ?? null;
  state.found = new Set();
  state.foundIds = [];
  state.foundAt = new Map();
  state.score = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.mistakes = 0;
  state.hintsLeft = HINTS_PER_SCENE;
  state.hintsUsed = 0;
  state.elapsed = 0;
  state.bonus = 0;
  state.stars = 0;
  state.hintDiffId = null;
  state.hintUntil = 0;
  state.ripples = [];
  state.crosshair = { side: 0, x: PANEL_W / 2, y: PANEL_H / 2, visible: false };
  state.hover = { side: -1, x: 0, y: 0 };
  state.mode = 'play';
  els.titleScreen.hidden = true;
  els.gameScreen.hidden = false;
  els.pauseOverlay.hidden = true;
  els.winOverlay.hidden = true;
  els.sceneName.innerHTML = `${state.scene.name}<span class="tag">${state.scene.tag || ''}</span>`;
  setMessage(`<span class="goldTxt">${state.scene.diffs.length} differences</span> hide in ${state.scene.name}. Click either picture!`);
  syncLogicState();
  renderHud();
}
function pauseGame() {
  if (state.mode !== 'play') return;
  state.mode = 'pause';
  state.pauseT = performance.now() / 1000;
  els.pauseOverlay.hidden = false;
  renderHud();
}
function resumeGame() {
  if (state.mode !== 'pause') return;
  state.mode = 'play';
  els.pauseOverlay.hidden = true;
  renderHud();
}
function enterWin() {
  state.mode = 'win';
  state.bonus = shotMode === 'win' ? Math.max(0, state.scene.par - Math.floor(state.elapsed)) * 2
    : computeFinishBonus();
  state.score += state.bonus;
  state.stars = shotMode === 'win' ? 3 : computeStars();
  syncLogicState();

  const seconds = Math.floor(state.elapsed);
  const previousBest = readBest(state.scene.id);
  const isNewBest = !previousBest || state.score > previousBest.score;
  if (isNewBest && !shotMode) {
    saveBest(state.scene.id, { score: state.score, stars: state.stars, time: seconds });
  }

  const isLast = state.sceneIndex >= SCENES.length - 1;
  els.winTitle.textContent = isLast ? 'The Whole Fair Is Lit!' : 'Scene Complete!';
  els.winStars.innerHTML = [1, 2, 3]
    .map((i) => (i <= state.stars ? '★' : '<span class="dim">★</span>')).join('');
  els.winTime.textContent = `${fmtTime(seconds)} / par ${fmtTime(state.scene.par)}`;
  els.winMistakes.textContent = String(state.mistakes);
  els.winHints.textContent = String(state.hintsUsed);
  els.winBonus.textContent = `+${state.bonus}`;
  els.winScore.textContent = String(state.score);
  els.winBest.textContent = isNewBest
    ? '✦ New best score for this scene!'
    : `Best: ${previousBest.score} · ${'★'.repeat(previousBest.stars || 0)}`;
  els.nextBtn.hidden = isLast;
  els.winOverlay.hidden = false;
  setMessage('<span class="good">Every difference found.</span> The lanterns approve.');
  renderHud();
  sfx.win();
}

// ---------------------------------------------------------------- gameplay
function pickDiff(x, y) {
  // Prefer the logic module's verdict when it names a plausible target;
  // otherwise fall back to the hit circles carried by each diff.
  syncLogicState();
  const raw = safeCall(hitTest, state.scene, state.found, x, y);
  let id = null;
  if (typeof raw === 'string') id = raw;
  else if (raw && typeof raw === 'object') id = raw.id ?? raw.diffId ?? null;
  else if (Number.isInteger(raw)) id = state.scene.diffs[raw]?.id ?? null;
  if (id && !state.found.has(id)) {
    const d = diffById(id);
    if (d && Math.hypot(x - d.hit.x, y - d.hit.y) <= Math.max(d.hit.r, 40) + 24) return d;
  }
  let best = null;
  let bestDist = Infinity;
  for (const d of state.scene.diffs) {
    if (state.found.has(d.id)) continue;
    const dist = Math.hypot(x - d.hit.x, y - d.hit.y);
    if (dist <= Math.max(d.hit.r, 34) + 8 && dist < bestDist) {
      best = d;
      bestDist = dist;
    }
  }
  return best;
}

function registerFind(diff) {
  // Let logic.js score the find first (it tracks combo before this find),
  // then mirror the result into the UI state.
  syncLogicState();
  const logicPoints = safeCall(applyFind, state.logicState, diff.id);
  const gained = (typeof logicPoints === 'number' && logicPoints > 0)
    ? logicPoints
    : 100 + 20 * state.combo;
  state.found.add(diff.id);
  state.foundIds = [...state.found];
  state.foundAt.set(diff.id, performance.now());
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.score += gained;
  if (state.hintDiffId === diff.id) state.hintDiffId = null;
  syncLogicState();
  sfx.find(state.combo);

  const left = remainingCount();
  if (left <= 0 || logicSaysWin() === true && state.found.size >= state.scene.diffs.length) {
    renderHud();
    enterWin();
    return;
  }
  const praise = PRAISE[state.praiseIndex % PRAISE.length];
  state.praiseIndex += 1;
  const comboNote = state.combo >= 2 ? ` Combo ×${state.combo}!` : '';
  setMessage(`<span class="good">${praise}</span> +${gained}${comboNote} — <span class="goldTxt">${left} left</span>.`);
  renderHud();
}

function registerMistake(side, x, y) {
  state.mistakes += 1;
  state.combo = 0;
  state.score = Math.max(0, state.score - 25);
  state.ripples.push({ side, x, y, started: performance.now() });
  syncLogicState();
  adoptLogicResult(safeCall(applyMistake, state.logicState));
  syncLogicState();
  sfx.mistake();
  const wrap = els.wraps[side];
  wrap.classList.remove('shake');
  void wrap.offsetWidth; // restart the shake animation
  wrap.classList.add('shake');
  setMessage('<span class="bad">Not there.</span> −25 points, combo lost. Look again…');
  renderHud();
}

function clickPanel(side, x, y) {
  if (state.mode !== 'play') return false;
  const cx = Math.max(0, Math.min(PANEL_W, x));
  const cy = Math.max(0, Math.min(PANEL_H, y));
  state.crosshair.side = side;
  state.crosshair.x = cx;
  state.crosshair.y = cy;
  const diff = pickDiff(cx, cy);
  if (diff) {
    registerFind(diff);
    return true;
  }
  // Clicking an already-found ring is a gentle no-op, not a mistake.
  const onFound = state.scene.diffs.some((d) => state.found.has(d.id)
    && Math.hypot(cx - d.hit.x, cy - d.hit.y) <= Math.max(d.hit.r, 34) + 8);
  if (onFound) {
    setMessage('That one is already lit. <span class="goldTxt">Keep looking!</span>');
    return false;
  }
  registerMistake(side, cx, cy);
  return false;
}

function useHint() {
  if (state.mode !== 'play') return;
  if (state.hintsLeft <= 0) {
    sfx.denied();
    setMessage('<span class="bad">No hint lanterns left.</span> Your eyes are on their own.');
    return;
  }
  const unfound = state.scene.diffs.filter((d) => !state.found.has(d.id));
  if (!unfound.length) return;
  // Hint the difference nearest the player's crosshair: help without a tour.
  const anchor = state.crosshair;
  const target = unfound.reduce((best, d) => {
    const dist = Math.hypot(d.hit.x - anchor.x, d.hit.y - anchor.y);
    return !best || dist < best.dist ? { d, dist } : best;
  }, null).d;
  state.hintsLeft -= 1;
  state.hintsUsed += 1;
  state.score = Math.max(0, state.score - 40);
  state.hintDiffId = target.id;
  state.hintUntil = performance.now() + 2400;
  syncLogicState();
  safeCall(applyHint, state.logicState, state.scene); // charges logic state; UI target stays nearest-crosshair
  syncLogicState();
  sfx.hint();
  setMessage('<span class="goldTxt">A hint lantern glows…</span> watch for the pulsing ring (−40).');
  renderHud();
}

function toggleMute() {
  muted = !muted;
  try { window.localStorage.setItem('lantern-row-muted', muted ? '1' : '0'); } catch { /* ignore */ }
  renderHud();
  if (!muted) sfx.click();
}

// ------------------------------------------------------------------ input
els.panels.forEach((canvas, side) => {
  const toPanel = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * PANEL_W,
      y: ((event.clientY - rect.top) / rect.height) * PANEL_H,
    };
  };
  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    const p = toPanel(event);
    clickPanel(side, p.x, p.y);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toPanel(event);
    state.hover = { side, x: p.x, y: p.y };
  });
  canvas.addEventListener('pointerleave', () => { state.hover.side = -1; });
});

function bindButton(el, action) {
  el.addEventListener('click', (event) => {
    event.currentTarget.blur(); // keep Space for the keyboard crosshair
    ensureAudio();
    action();
  });
}
bindButton(els.hintBtn, useHint);
bindButton(els.pauseBtn, () => { sfx.click(); pauseGame(); });
bindButton(els.restartBtn, () => { sfx.click(); startScene(state.sceneIndex); });
bindButton(els.muteBtn, toggleMute);
bindButton(els.titleBtn, () => { sfx.click(); showTitle(); });
bindButton(els.resumeBtn, () => { sfx.click(); resumeGame(); });
bindButton(els.pauseRestartBtn, () => { sfx.click(); startScene(state.sceneIndex); });
bindButton(els.pauseTitleBtn, () => { sfx.click(); showTitle(); });
bindButton(els.nextBtn, () => { sfx.click(); startScene(state.sceneIndex + 1); });
bindButton(els.replayBtn, () => { sfx.click(); startScene(state.sceneIndex); });
bindButton(els.winTitleBtn, () => { sfx.click(); showTitle(); });

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'play' && !shotMode) pauseGame();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (state.mode === 'title') {
    if (key >= '1' && key <= String(SCENES.length)) startScene(Number(key) - 1);
    else if (key === 'enter' || key === ' ') { event.preventDefault(); startScene(0); }
    else if (key === 'm') toggleMute();
    return;
  }
  if (key === 'm') { toggleMute(); return; }
  if (state.mode === 'pause') {
    if (key === 'p' || key === 'escape' || key === 'enter') resumeGame();
    else if (key === 'r') startScene(state.sceneIndex);
    return;
  }
  if (state.mode === 'win') {
    if (key === 'enter' || key === ' ') {
      event.preventDefault();
      if (state.sceneIndex < SCENES.length - 1) startScene(state.sceneIndex + 1);
      else showTitle();
    } else if (key === 'r') startScene(state.sceneIndex);
    else if (key === 'escape') showTitle();
    return;
  }
  // play mode
  const step = event.shiftKey ? 7 : 26;
  const ch = state.crosshair;
  switch (key) {
    case 'arrowleft':
      event.preventDefault(); ch.visible = true; ch.x -= step;
      if (ch.x < 0 && ch.side === 1) { ch.side = 0; ch.x += PANEL_W; }
      ch.x = Math.max(0, Math.min(PANEL_W, ch.x));
      break;
    case 'arrowright':
      event.preventDefault(); ch.visible = true; ch.x += step;
      if (ch.x > PANEL_W && ch.side === 0) { ch.side = 1; ch.x -= PANEL_W; }
      ch.x = Math.max(0, Math.min(PANEL_W, ch.x));
      break;
    case 'arrowup':
      event.preventDefault(); ch.visible = true;
      ch.y = Math.max(0, ch.y - step);
      break;
    case 'arrowdown':
      event.preventDefault(); ch.visible = true;
      ch.y = Math.min(PANEL_H, ch.y + step);
      break;
    case 'tab':
      event.preventDefault(); ch.visible = true; ch.side = ch.side === 0 ? 1 : 0;
      break;
    case ' ':
    case 'enter':
      event.preventDefault(); ensureAudio();
      if (!ch.visible) { ch.visible = true; break; } // first press only reveals the crosshair
      clickPanel(ch.side, ch.x, ch.y);
      break;
    case 'h': useHint(); break;
    case 'p':
    case 'escape': pauseGame(); break;
    case 'r': startScene(state.sceneIndex); break;
    default: break;
  }
});

// ---------------------------------------------------------------- drawing
function easeOutBack(u) {
  const c = 1.70158;
  const v = u - 1;
  return 1 + (c + 1) * v * v * v + c * v * v;
}
function drawFoundMarker(ctx, diff, now) {
  const { x, y, r } = diff.hit;
  let scale = 1;
  if (!shotMode) {
    const age = (now - (state.foundAt.get(diff.id) ?? now)) / 380;
    if (age < 1) scale = Math.max(0.2, easeOutBack(Math.max(0, age)));
  }
  const ringR = (Math.max(r, 34) + 7) * scale;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, ringR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245,196,81,0.13)';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#f5c451';
  ctx.shadowColor = 'rgba(245,196,81,0.9)';
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(x, y, ringR - 7, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255,243,214,0.95)';
  ctx.stroke();
  // check badge on the ring, upper right
  const bx = x + ringR * Math.SQRT1_2;
  const by = y - ringR * Math.SQRT1_2;
  ctx.beginPath();
  ctx.arc(bx, by, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#f5c451';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#7a4d00';
  ctx.stroke();
  ctx.fillStyle = '#3a2403';
  ctx.font = '900 24px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✓', bx, by + 1);
  ctx.restore();
}
function drawHintPulse(ctx, now) {
  if (!state.hintDiffId || shotMode) return;
  const diff = diffById(state.hintDiffId);
  if (!diff) return;
  const remainMs = state.hintUntil - now;
  if (remainMs <= 0) { state.hintDiffId = null; return; }
  const phase = ((2400 - remainMs) % 600) / 600; // four pulses over 2.4 s
  const baseR = Math.max(diff.hit.r, 34) + 8;
  ctx.save();
  for (let i = 0; i < 2; i += 1) {
    const u = (phase + i * 0.5) % 1;
    ctx.beginPath();
    ctx.arc(diff.hit.x, diff.hit.y, baseR + u * 46, 0, Math.PI * 2);
    ctx.lineWidth = 6 - u * 3;
    ctx.strokeStyle = `rgba(255,223,142,${0.95 * (1 - u)})`;
    ctx.shadowColor = 'rgba(245,196,81,0.9)';
    ctx.shadowBlur = 18;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(diff.hit.x, diff.hit.y, baseR, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = 'rgba(255,243,214,0.95)';
  ctx.stroke();
  ctx.restore();
}
function drawRipples(ctx, side, now) {
  state.ripples = state.ripples.filter((r) => now - r.started < 550);
  for (const ripple of state.ripples) {
    if (ripple.side !== side) continue;
    const u = (now - ripple.started) / 550;
    ctx.save();
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, 12 + u * 58, 0, Math.PI * 2);
    ctx.lineWidth = 6 - u * 3;
    ctx.strokeStyle = `rgba(255,107,94,${0.95 * (1 - u)})`;
    ctx.stroke();
    const s = 13;
    ctx.lineWidth = 6;
    ctx.strokeStyle = `rgba(255,80,66,${1 - u * 0.6})`;
    ctx.beginPath();
    ctx.moveTo(ripple.x - s, ripple.y - s); ctx.lineTo(ripple.x + s, ripple.y + s);
    ctx.moveTo(ripple.x + s, ripple.y - s); ctx.lineTo(ripple.x - s, ripple.y + s);
    ctx.stroke();
    ctx.restore();
  }
}
function drawCrosshair(ctx, side) {
  if (shotMode || state.mode !== 'play') return;
  const ch = state.crosshair;
  if (ch.visible && ch.side === side) {
    ctx.save();
    ctx.strokeStyle = '#ffdf8e';
    ctx.lineWidth = 4;
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(ch.x, ch.y, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (const [dx, dy] of [[0, -38], [0, 38], [-38, 0], [38, 0]]) {
      ctx.moveTo(ch.x + dx * 0.72, ch.y + dy * 0.72);
      ctx.lineTo(ch.x + dx, ch.y + dy);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ch.x, ch.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3d6';
    ctx.fill();
    ctx.restore();
  } else if (state.hover.side === side) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(state.hover.x, state.hover.y, 26, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,243,214,0.55)';
    ctx.stroke();
    ctx.restore();
  }
}
function drawGamePanels(t, now) {
  for (let side = 0; side < 2; side += 1) {
    const ctx = panelCtx[side];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, PANEL_W, PANEL_H);
    drawPanel(ctx, state.scene, side, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0); // markers always in panel space
    for (const diff of state.scene.diffs) {
      if (state.found.has(diff.id)) drawFoundMarker(ctx, diff, now);
    }
    drawHintPulse(ctx, now);
    drawRipples(ctx, side, now);
    drawCrosshair(ctx, side);
  }
}
function drawTitleArt(t) {
  titleCtx.setTransform(1, 0, 0, 1, 0, 0);
  titleCtx.clearRect(0, 0, PANEL_W, PANEL_H);
  drawPanel(titleCtx, SCENES[0], 0, t);
  titleCtx.setTransform(1, 0, 0, 1, 0, 0);
}

// -------------------------------------------------------------- shot modes
function presetFound(count) {
  state.scene.diffs.slice(0, count).forEach((diff, i) => {
    state.found.add(diff.id);
    state.foundAt.set(diff.id, performance.now() - 1000 - i);
  });
  state.foundIds = [...state.found];
  state.combo = count;
  state.bestCombo = count;
  state.score = Array.from({ length: count }, (_, i) => 100 + 20 * i)
    .reduce((a, b) => a + b, 0);
}
function applyShotMode() {
  if (shotMode === 'title') {
    showTitle();
    return;
  }
  if (shotMode === 'play') {
    startScene(0);
    presetFound(3);
    state.elapsed = 47.2;
    setMessage('<span class="good">Well spotted!</span> +140 Combo ×3! — <span class="goldTxt">4 left</span>.');
  } else if (shotMode === 'late') {
    startScene(Math.min(5, SCENES.length - 1)); // Moon Gate Court, the finale
    presetFound(2);
    state.score -= 25; // one earlier mistake, for a believable HUD
    state.mistakes = 1;
    state.hintsLeft = 2;
    state.hintsUsed = 1;
    state.elapsed = 98.4;
    setMessage('<span class="good">Found it!</span> +120 Combo ×2! — <span class="goldTxt">5 left</span>.');
  } else if (shotMode === 'win') {
    startScene(Math.min(1, SCENES.length - 1)); // River of Lights settlement
    presetFound(state.scene.diffs.length);
    state.elapsed = 74.0;
    enterWin();
    return;
  } else {
    showTitle();
    return;
  }
  state.mode = 'play';
  syncLogicState();
  renderHud();
}

// -------------------------------------------------------------------- loop
let lastFrame = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (state.mode === 'play' && !shotMode) {
    state.elapsed += dt;
    els.timerVal.textContent = fmtTime(state.elapsed);
    els.timerVal.classList.toggle('over', state.elapsed > state.scene.par);
  }
  const t = shotMode ? SHOT_T
    : state.mode === 'pause' ? state.pauseT
      : now / 1000;
  if (state.mode === 'title') drawTitleArt(t);
  else drawGamePanels(t, now);
}

// -------------------------------------------------------------------- boot
fitToWindow();
if (shotMode) applyShotMode();
else showTitle();
renderHud();
requestAnimationFrame(frame);

// Smoke-test surface: state, current scene, and a panel-space click.
window.__game = {
  get state() { return state; },
  get scene() { return state.scene; },
  clickPanel,
  startScene,
  useHint,
  SCENES,
};
window.__shotReady = true;
