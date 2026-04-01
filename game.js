const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const lapCountEl = document.getElementById("lap-count");
const lapTimeEl = document.getElementById("lap-time");
const bestLapEl = document.getElementById("best-lap");
const overallTimeEl = document.getElementById("overall-time");
const boostStateEl = document.getElementById("boost-state");
const handlingModeEl = document.getElementById("handling-mode");
const levelSelectEl = document.getElementById("level-select");
const statusEl = document.getElementById("status");

const TOTAL_LAPS = 3;
const PLAYER_BOOSTS_PER_LAP = 2;
const BOOST_DURATION_MS = 2000;
const SPEED_MULTIPLIER = 1.6;
const TWO_PI = Math.PI * 2;

const HANDLING_MODES = {
  mild: {
    label: "Mild Arcade",
    steerStrength: 4.4,
    steerBase: 0.5,
    steerScale: 0.85,
    steerMax: 1.3,
    gripOn: 7.2,
    gripOff: 4.2,
  },
  full: {
    label: "Full Arcade",
    steerStrength: 6.0,
    steerBase: 0.7,
    steerScale: 1.1,
    steerMax: 1.75,
    gripOn: 5.1,
    gripOff: 2.8,
  },
  sim: {
    label: "Sim-lite",
    steerStrength: 3.2,
    steerBase: 0.3,
    steerScale: 0.7,
    steerMax: 1.0,
    gripOn: 11.5,
    gripOff: 6.0,
  },
};

const LEVELS = [
  {
    name: "Level 1 - Classic Oval",
    baseRadius: 270,
    baseWidth: 118,
    widthWave: 8,
    widthFreq: 2,
    components: [],
  },
  {
    name: "Level 2 - Egg Bend",
    baseRadius: 265,
    baseWidth: 114,
    widthWave: 10,
    widthFreq: 3,
    components: [
      { amp: 22, freq: 2, phase: 0.5 },
      { amp: 10, freq: 3, phase: 1.2 },
    ],
  },
  {
    name: "Level 3 - Triple Curve",
    baseRadius: 255,
    baseWidth: 108,
    widthWave: 13,
    widthFreq: 4,
    components: [
      { amp: 26, freq: 3, phase: 0.1 },
      { amp: 12, freq: 5, phase: 0.7 },
    ],
  },
  {
    name: "Level 4 - Chicane Loop",
    baseRadius: 247,
    baseWidth: 102,
    widthWave: 16,
    widthFreq: 5,
    components: [
      { amp: 24, freq: 2, phase: 1.7 },
      { amp: 22, freq: 4, phase: 0.2 },
      { amp: 10, freq: 6, phase: 1.1 },
    ],
  },
  {
    name: "Level 5 - Serpent Crown",
    baseRadius: 238,
    baseWidth: 96,
    widthWave: 18,
    widthFreq: 6,
    components: [
      { amp: 26, freq: 3, phase: 0.2 },
      { amp: 18, freq: 5, phase: 1.0 },
      { amp: 12, freq: 7, phase: 2.1 },
    ],
  },
];

const track = {
  cx: canvas.width / 2,
  cy: canvas.height / 2,
  levelIndex: 0,
};

const car = {
  x: 0,
  y: 0,
  angle: 0,
  speed: 0,
  vx: 0,
  vy: 0,
  width: 18,
  length: 34,
};

function createNpcCar(config) {
  return {
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    vx: 0,
    vy: 0,
    width: 18,
    length: 34,
    theta: config.theta,
    startTheta: config.theta,
    progress: 0,
    lap: 1,
    lapStartTime: 0,
    lastLapTime: 0,
    bestLap: Infinity,
    targetLapMs: 0,
    slowdown: 1,
    paceValue: 1,
    paceTarget: 1,
    nextPaceShiftAt: 0,
    lineOffset: 0,
    lineOffsetTarget: 0,
    nextLineShiftAt: 0,
    wobblePhase: Math.random() * TWO_PI,
    wobbleFreq: 1.2 + Math.random() * 1.1,
    mistakeUntil: 0,
    nextMistakeAt: 0,
    mistakeOffset: 0,
    nextCrashStatusAt: 0,
    boostActive: false,
    boostEndTime: 0,
    boostsRemaining: 0,
    plannedBoostsThisLap: 0,
    nextBoostProgress: 0,
    boostProgressStep: 0,
    finished: false,
    ...config,
  };
}

const npc = createNpcCar({
  name: "Blue",
  bodyColor: "#1f60ff",
  windowColor: "#a9c0ff",
  theta: -0.14,
  laneBaseOffset: -12,
  minPace: 0.93,
  maxPace: 1.07,
  lineWander: 16,
  mistakeGapMin: 7000,
  mistakeGapMax: 16000,
  mistakeDurationMin: 700,
  mistakeDurationMax: 1800,
  mistakeOffsetMin: 24,
  mistakeOffsetMax: 48,
  boostsPerLapMin: 1,
  boostsPerLapMax: 2,
  boostFactor: 1.18,
  baseMinPace: 0.93,
  baseMaxPace: 1.07,
  baseLineWander: 16,
  baseMistakeGapMin: 7000,
  baseMistakeGapMax: 16000,
});

const npcGreen = createNpcCar({
  name: "Green",
  bodyColor: "#1da844",
  windowColor: "#a8efb9",
  theta: -0.28,
  laneBaseOffset: 10,
  minPace: 0.9,
  maxPace: 1.08,
  lineWander: 24,
  mistakeGapMin: 5000,
  mistakeGapMax: 11000,
  mistakeDurationMin: 900,
  mistakeDurationMax: 2200,
  mistakeOffsetMin: 32,
  mistakeOffsetMax: 62,
  boostsPerLapMin: 3,
  boostsPerLapMax: 3,
  boostFactor: 1.2,
  baseMinPace: 0.9,
  baseMaxPace: 1.08,
  baseLineWander: 24,
  baseMistakeGapMin: 5000,
  baseMistakeGapMax: 11000,
});

const keys = {
  ArrowUp: false,
  ArrowDown: false,
  ArrowLeft: false,
  ArrowRight: false,
  Space: false,
};

const race = {
  started: false,
  finished: false,
  handlingMode: "mild",
  handlingPopupText: "",
  handlingPopupUntil: 0,
  currentLap: 1,
  raceStartTime: 0,
  lapStartTime: 0,
  bestLap: Infinity,
  lastFrameTime: performance.now(),
  elapsedOverall: 0,
  elapsedLap: 0,
  lapProgress: 0,
  lastTheta: 0,
  boostsRemaining: PLAYER_BOOSTS_PER_LAP,
  boostActive: false,
  boostEndTime: 0,
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeAngle(theta) {
  let value = theta;
  while (value < -Math.PI) value += TWO_PI;
  while (value > Math.PI) value -= TWO_PI;
  return value;
}

function formatTime(ms) {
  const safeMs = Math.max(0, ms);
  const minutes = Math.floor(safeMs / 60000);
  const seconds = Math.floor((safeMs % 60000) / 1000);
  const millis = Math.floor(safeMs % 1000);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

function currentLevel() {
  return LEVELS[track.levelIndex];
}

function levelDifficultyFactor() {
  return track.levelIndex;
}

function getTrackRadius(theta) {
  const level = currentLevel();
  let radius = level.baseRadius;
  for (const comp of level.components) {
    radius += comp.amp * Math.sin(comp.freq * theta + comp.phase);
  }
  return radius;
}

function getTrackWidth(theta) {
  const level = currentLevel();
  const width = level.baseWidth + level.widthWave * Math.sin(level.widthFreq * theta + 0.6);
  return clamp(width, 78, 140);
}

function getTrackPoint(theta, laneOffset) {
  const radius = getTrackRadius(theta) + laneOffset;
  return {
    x: track.cx + radius * Math.cos(theta),
    y: track.cy + radius * Math.sin(theta),
  };
}

function getTrackTangentAngle(theta, laneOffset) {
  const step = 0.004;
  const p1 = getTrackPoint(theta, laneOffset);
  const p2 = getTrackPoint(theta + step, laneOffset);
  return Math.atan2(p2.y - p1.y, p2.x - p1.x);
}

function radialDistance(x, y) {
  return Math.hypot(x - track.cx, y - track.cy);
}

function isPointOnTrack(x, y) {
  const theta = Math.atan2(y - track.cy, x - track.cx);
  const centerRadius = getTrackRadius(theta);
  const halfWidth = getTrackWidth(theta) / 2;
  const distance = radialDistance(x, y);
  return distance >= centerRadius - halfWidth && distance <= centerRadius + halfWidth;
}

function randomNpcLapMs() {
  const levelBoost = levelDifficultyFactor() * 280;
  const low = Math.max(9500, 12000 - levelBoost);
  const high = Math.max(low + 1200, 17000 - levelBoost);
  return low + Math.random() * (high - low);
}

function randomNpcPaceTarget(npcCar) {
  return npcCar.minPace + Math.random() * (npcCar.maxPace - npcCar.minPace);
}

function randomNpcLineOffsetTarget(npcCar) {
  return -npcCar.lineWander + Math.random() * (npcCar.lineWander * 2);
}

function scheduleNpcMistake(npcCar, now) {
  npcCar.nextMistakeAt = now + npcCar.mistakeGapMin + Math.random() * (npcCar.mistakeGapMax - npcCar.mistakeGapMin);
}

function randomNpcBoostCount(npcCar) {
  return Math.floor(npcCar.boostsPerLapMin + Math.random() * (npcCar.boostsPerLapMax - npcCar.boostsPerLapMin + 1));
}

function applyLevelNpcTuning() {
  const diff = levelDifficultyFactor();

  npc.minPace = npc.baseMinPace + diff * 0.01;
  npc.maxPace = npc.baseMaxPace + diff * 0.012;
  npc.lineWander = Math.max(10, npc.baseLineWander - diff * 1.2);
  npc.mistakeGapMin = npc.baseMistakeGapMin + diff * 600;
  npc.mistakeGapMax = npc.baseMistakeGapMax + diff * 1000;

  npcGreen.minPace = npcGreen.baseMinPace + diff * 0.012;
  npcGreen.maxPace = npcGreen.baseMaxPace + diff * 0.014;
  npcGreen.lineWander = Math.max(16, npcGreen.baseLineWander - diff * 0.8);
  npcGreen.mistakeGapMin = npcGreen.baseMistakeGapMin + diff * 450;
  npcGreen.mistakeGapMax = npcGreen.baseMistakeGapMax + diff * 700;
}

function syncNpcPose(npcCar) {
  const point = getTrackPoint(npcCar.theta, npcCar.laneBaseOffset);
  npcCar.x = point.x;
  npcCar.y = point.y;
  npcCar.angle = getTrackTangentAngle(npcCar.theta, npcCar.laneBaseOffset);
}

function setStartingGrid() {
  const playerTheta = 0;
  const playerPoint = getTrackPoint(playerTheta, 0);
  car.x = playerPoint.x;
  car.y = playerPoint.y;
  car.angle = getTrackTangentAngle(playerTheta, 0);
  car.speed = 0;
  car.vx = 0;
  car.vy = 0;

  syncNpcPose(npc);
  syncNpcPose(npcGreen);
}

function resetNpcState(npcCar) {
  npcCar.theta = npcCar.startTheta;
  npcCar.progress = 0;
  npcCar.lap = 1;
  npcCar.lapStartTime = 0;
  npcCar.lastLapTime = 0;
  npcCar.bestLap = Infinity;
  npcCar.targetLapMs = 0;
  npcCar.slowdown = 1;
  npcCar.paceValue = 1;
  npcCar.paceTarget = 1;
  npcCar.nextPaceShiftAt = 0;
  npcCar.lineOffset = 0;
  npcCar.lineOffsetTarget = 0;
  npcCar.nextLineShiftAt = 0;
  npcCar.mistakeUntil = 0;
  npcCar.nextMistakeAt = 0;
  npcCar.mistakeOffset = 0;
  npcCar.nextCrashStatusAt = 0;
  npcCar.boostActive = false;
  npcCar.boostEndTime = 0;
  npcCar.boostsRemaining = 0;
  npcCar.plannedBoostsThisLap = 0;
  npcCar.nextBoostProgress = 0;
  npcCar.boostProgressStep = 0;
  npcCar.finished = false;
  npcCar.speed = 0;
  npcCar.vx = 0;
  npcCar.vy = 0;
}

function resetRace() {
  race.started = false;
  race.finished = false;
  race.currentLap = 1;
  race.raceStartTime = 0;
  race.lapStartTime = 0;
  race.bestLap = Infinity;
  race.elapsedOverall = 0;
  race.elapsedLap = 0;
  race.lapProgress = 0;
  race.boostsRemaining = PLAYER_BOOSTS_PER_LAP;
  race.boostActive = false;
  race.boostEndTime = 0;
}

function prepareNpcLap(npcCar, now) {
  npcCar.targetLapMs = randomNpcLapMs();
  npcCar.lapStartTime = now;
  npcCar.paceTarget = randomNpcPaceTarget(npcCar);
  npcCar.lineOffsetTarget = randomNpcLineOffsetTarget(npcCar);
  npcCar.nextPaceShiftAt = now + 1200 + Math.random() * 2200;
  npcCar.nextLineShiftAt = now + 900 + Math.random() * 1800;
  npcCar.plannedBoostsThisLap = randomNpcBoostCount(npcCar);
  npcCar.boostsRemaining = npcCar.plannedBoostsThisLap;
  npcCar.boostProgressStep = TWO_PI / (npcCar.plannedBoostsThisLap + 1);
  npcCar.nextBoostProgress = npcCar.boostProgressStep;
  npcCar.boostActive = false;
  npcCar.boostEndTime = 0;
  scheduleNpcMistake(npcCar, now);
}

function startRace(now) {
  if (race.started || race.finished) {
    return;
  }

  race.started = true;
  race.raceStartTime = now;
  race.lapStartTime = now;
  race.lapProgress = 0;
  race.elapsedOverall = 0;
  race.elapsedLap = 0;
  race.boostsRemaining = PLAYER_BOOSTS_PER_LAP;
  race.boostActive = false;
  race.lastTheta = Math.atan2(car.y - track.cy, car.x - track.cx);

  prepareNpcLap(npc, now);
  prepareNpcLap(npcGreen, now);
  statusEl.textContent = `Race started on ${currentLevel().name}.`;
}

function restartRace(now) {
  resetRace();
  resetNpcState(npc);
  resetNpcState(npcGreen);
  setStartingGrid();
  race.lastTheta = Math.atan2(car.y - track.cy, car.x - track.cx);
  statusEl.textContent = "Race reset. Press Space or Up Arrow to start.";
  startRace(now);
}

function applyLevel(levelIndex, showStatus) {
  track.levelIndex = clamp(levelIndex, 0, LEVELS.length - 1);
  applyLevelNpcTuning();

  resetRace();
  resetNpcState(npc);
  resetNpcState(npcGreen);
  setStartingGrid();
  race.lastTheta = Math.atan2(car.y - track.cy, car.x - track.cx);

  if (showStatus) {
    statusEl.textContent = `${currentLevel().name} selected. Press Space or Up Arrow to start.`;
  }
}

function updateLapProgress() {
  if (race.finished) {
    return;
  }

  const theta = Math.atan2(car.y - track.cy, car.x - track.cx);

  if (!race.started) {
    race.lastTheta = theta;
    return;
  }

  const delta = normalizeAngle(theta - race.lastTheta);
  if (Math.abs(car.speed) > 12) {
    race.lapProgress += Math.max(0, delta);
  }

  race.lastTheta = theta;

  if (race.lapProgress >= TWO_PI) {
    const now = performance.now();
    const lapTime = now - race.lapStartTime;
    race.bestLap = Math.min(race.bestLap, lapTime);

    if (race.currentLap >= TOTAL_LAPS) {
      race.finished = true;
      race.elapsedOverall = now - race.raceStartTime;
      statusEl.textContent = `Finished! Overall ${formatTime(race.elapsedOverall)} | Best ${formatTime(race.bestLap)}`;
      car.speed = 0;
      car.vx = 0;
      car.vy = 0;
      race.boostActive = false;
    } else {
      race.currentLap += 1;
      race.lapStartTime = now;
      race.lapProgress = 0;
      race.lastTheta = theta;
      race.boostsRemaining = PLAYER_BOOSTS_PER_LAP;
      race.boostActive = false;
      statusEl.textContent = `Lap ${race.currentLap} started.`;
    }
  }
}

function updateNpc(npcCar, dt, now) {
  if (!race.started || race.finished || npcCar.finished) {
    return;
  }

  if (npcCar.targetLapMs <= 0) {
    prepareNpcLap(npcCar, now);
  }

  if (npcCar.boostActive && now >= npcCar.boostEndTime) {
    npcCar.boostActive = false;
  }

  if (!npcCar.boostActive && npcCar.boostsRemaining > 0 && npcCar.progress >= npcCar.nextBoostProgress) {
    npcCar.boostActive = true;
    npcCar.boostEndTime = now + BOOST_DURATION_MS;
    npcCar.boostsRemaining -= 1;
    npcCar.nextBoostProgress += npcCar.boostProgressStep;
  }

  if (now >= npcCar.nextPaceShiftAt) {
    npcCar.paceTarget = randomNpcPaceTarget(npcCar);
    npcCar.nextPaceShiftAt = now + 1200 + Math.random() * 2200;
  }

  if (now >= npcCar.nextLineShiftAt) {
    npcCar.lineOffsetTarget = randomNpcLineOffsetTarget(npcCar);
    npcCar.nextLineShiftAt = now + 900 + Math.random() * 1800;
  }

  npcCar.paceValue += (npcCar.paceTarget - npcCar.paceValue) * Math.min(dt * 1.8, 1);
  npcCar.lineOffset += (npcCar.lineOffsetTarget - npcCar.lineOffset) * Math.min(dt * 1.6, 1);

  if (now >= npcCar.nextMistakeAt && now > npcCar.mistakeUntil) {
    npcCar.mistakeUntil = now + npcCar.mistakeDurationMin + Math.random() * (npcCar.mistakeDurationMax - npcCar.mistakeDurationMin);
    npcCar.mistakeOffset = (Math.random() < 0.5 ? -1 : 1) * (npcCar.mistakeOffsetMin + Math.random() * (npcCar.mistakeOffsetMax - npcCar.mistakeOffsetMin));
    scheduleNpcMistake(npcCar, now);
  }

  const mistakeActive = now < npcCar.mistakeUntil;
  if (!mistakeActive) {
    npcCar.mistakeOffset *= 0.92;
  }

  npcCar.slowdown += (1 - npcCar.slowdown) * Math.min(dt * 2.8, 1);
  const baseOmega = TWO_PI / (npcCar.targetLapMs / 1000);
  const mistakeSpeedFactor = mistakeActive ? 0.9 : 1;
  const boostSpeedFactor = npcCar.boostActive ? npcCar.boostFactor : 1;
  const omega = baseOmega * npcCar.slowdown * npcCar.paceValue * mistakeSpeedFactor * boostSpeedFactor;

  const prevX = npcCar.x;
  const prevY = npcCar.y;
  npcCar.theta += omega * dt;
  npcCar.progress += omega * dt;

  const wobble = Math.sin(now * 0.001 * npcCar.wobbleFreq + npcCar.wobblePhase) * 5;
  const lineError = npcCar.lineOffset + wobble + npcCar.mistakeOffset;
  const laneOffset = npcCar.laneBaseOffset + lineError;
  const point = getTrackPoint(npcCar.theta, laneOffset);
  npcCar.x = point.x;
  npcCar.y = point.y;
  npcCar.vx = (npcCar.x - prevX) / Math.max(dt, 0.0001);
  npcCar.vy = (npcCar.y - prevY) / Math.max(dt, 0.0001);
  npcCar.speed = Math.hypot(npcCar.vx, npcCar.vy);
  npcCar.angle = getTrackTangentAngle(npcCar.theta, laneOffset);

  if (!isPointOnTrack(npcCar.x, npcCar.y)) {
    npcCar.slowdown = Math.max(0.58, npcCar.slowdown * 0.9);
    npcCar.mistakeOffset *= 0.96;
    if (now >= npcCar.nextCrashStatusAt) {
      statusEl.textContent = `${npcCar.name} car made a mistake and slowed down.`;
      npcCar.nextCrashStatusAt = now + 2200;
    }
  }

  if (npcCar.progress >= TWO_PI) {
    npcCar.progress -= TWO_PI;
    npcCar.lastLapTime = now - npcCar.lapStartTime;
    npcCar.bestLap = Math.min(npcCar.bestLap, npcCar.lastLapTime);

    if (npcCar.lap >= TOTAL_LAPS) {
      npcCar.finished = true;
      npcCar.speed = 0;
      npcCar.vx = 0;
      npcCar.vy = 0;
    } else {
      npcCar.lap += 1;
      prepareNpcLap(npcCar, now);
    }
  }
}

function handleCarCollisionPair(carA, carB) {
  const dx = carB.x - carA.x;
  const dy = carB.y - carA.y;
  const distance = Math.hypot(dx, dy);
  const minDistance = (carA.length + carB.length) * 0.38;

  if (distance <= 0 || distance >= minDistance) {
    return;
  }

  const nx = dx / distance;
  const ny = dy / distance;
  const overlap = minDistance - distance;

  carA.x -= nx * (overlap * 0.5);
  carA.y -= ny * (overlap * 0.5);
  carB.x += nx * (overlap * 0.5);
  carB.y += ny * (overlap * 0.5);

  const knock = 40;
  carA.vx -= nx * knock;
  carA.vy -= ny * knock;
  carB.vx += nx * knock;
  carB.vy += ny * knock;

  carA.speed *= 0.82;
  carB.speed *= 0.82;
  if (typeof carA.slowdown === "number") {
    carA.slowdown = Math.max(0.62, carA.slowdown * 0.8);
  }
  if (typeof carB.slowdown === "number") {
    carB.slowdown = Math.max(0.62, carB.slowdown * 0.8);
  }
  statusEl.textContent = "Bump! Cars slowed.";
}

function handleAllCollisions() {
  handleCarCollisionPair(car, npc);
  handleCarCollisionPair(car, npcGreen);
  handleCarCollisionPair(npc, npcGreen);
}

function triggerBoost(now) {
  if (!race.started || race.finished) {
    return;
  }

  if (!race.boostActive && race.boostsRemaining > 0) {
    race.boostActive = true;
    race.boostsRemaining -= 1;
    race.boostEndTime = now + BOOST_DURATION_MS;
    statusEl.textContent = "Boost active!";
  }
}

function setHandlingMode(modeKey) {
  if (!HANDLING_MODES[modeKey]) {
    return;
  }

  race.handlingMode = modeKey;
  const label = HANDLING_MODES[modeKey].label;
  statusEl.textContent = `Handling: ${label}`;
  race.handlingPopupText = label;
  race.handlingPopupUntil = performance.now() + 1000;
}

function drawHandlingPopup(now) {
  if (now > race.handlingPopupUntil || !race.handlingPopupText) {
    return;
  }

  const alpha = clamp((race.handlingPopupUntil - now) / 1000, 0, 1);
  const boxW = 260;
  const boxH = 64;
  const x = (canvas.width - boxW) / 2;
  const y = 28;

  ctx.save();
  ctx.globalAlpha = 0.92 * alpha;
  ctx.fillStyle = "#0f1724";
  ctx.strokeStyle = "#dbe7ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#ffe08a";
  ctx.font = "bold 16px Trebuchet MS, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Handling Mode", canvas.width / 2, y + 24);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px Trebuchet MS, Segoe UI, sans-serif";
  ctx.fillText(race.handlingPopupText, canvas.width / 2, y + 49);
  ctx.restore();
}

function updatePhysics(dt) {
  if (race.finished) {
    car.vx = 0;
    car.vy = 0;
    return;
  }

  const handling = HANDLING_MODES[race.handlingMode];

  const accel = 145 * SPEED_MULTIPLIER;
  const reverseAccel = 70 * SPEED_MULTIPLIER;
  const baseDrag = 0.985;
  const offTrackDrag = 0.95;
  const maxForward = (race.boostActive ? 310 : 220) * SPEED_MULTIPLIER;
  const maxReverse = -85 * SPEED_MULTIPLIER;

  if (keys.ArrowUp) {
    car.speed += accel * dt;
  }
  if (keys.ArrowDown) {
    car.speed -= reverseAccel * dt;
  }

  car.speed *= baseDrag;

  if (!isPointOnTrack(car.x, car.y)) {
    car.speed *= offTrackDrag;
    statusEl.textContent = race.started ? "Off track: speed reduced." : statusEl.textContent;
  }

  car.speed = clamp(car.speed, maxReverse, maxForward);

  const steerStrength = handling.steerStrength;
  const direction = car.speed >= 0 ? 1 : -1;
  const steerFactor = clamp(
    handling.steerBase + (Math.abs(car.speed) / maxForward) * handling.steerScale,
    handling.steerBase,
    handling.steerMax
  );

  if (keys.ArrowLeft) {
    car.angle -= steerStrength * steerFactor * dt * direction;
  }
  if (keys.ArrowRight) {
    car.angle += steerStrength * steerFactor * dt * direction;
  }

  const desiredVx = Math.cos(car.angle) * car.speed;
  const desiredVy = Math.sin(car.angle) * car.speed;

  const gripRate = isPointOnTrack(car.x, car.y) ? handling.gripOn : handling.gripOff;
  const gripAlpha = clamp(gripRate * dt, 0, 1);
  car.vx += (desiredVx - car.vx) * gripAlpha;
  car.vy += (desiredVy - car.vy) * gripAlpha;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  const margin = 20;
  car.x = clamp(car.x, margin, canvas.width - margin);
  car.y = clamp(car.y, margin, canvas.height - margin);

  if (car.x === margin || car.x === canvas.width - margin) {
    car.vx *= 0.6;
  }
  if (car.y === margin || car.y === canvas.height - margin) {
    car.vy *= 0.6;
  }
}

function drawTrackRing(innerOffset, outerOffset, fillStyle) {
  const steps = 300;
  ctx.beginPath();

  for (let i = 0; i <= steps; i += 1) {
    const theta = (i / steps) * TWO_PI;
    const p = getTrackPoint(theta, outerOffset(theta));
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }

  for (let i = steps; i >= 0; i -= 1) {
    const theta = (i / steps) * TWO_PI;
    const p = getTrackPoint(theta, innerOffset(theta));
    ctx.lineTo(p.x, p.y);
  }

  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function drawTrackLine(offsetFn, strokeStyle, width, dashed) {
  const steps = 260;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const theta = (i / steps) * TWO_PI;
    const p = getTrackPoint(theta, offsetFn(theta));
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = width;
  ctx.setLineDash(dashed ? [10, 14] : []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawTrack() {
  ctx.fillStyle = "#2f7a3a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawTrackRing(
    (theta) => -getTrackWidth(theta) / 2,
    (theta) => getTrackWidth(theta) / 2,
    "#5f636f"
  );

  drawTrackLine((theta) => getTrackWidth(theta) / 2, "#f4f4f4", 12, false);
  drawTrackLine((theta) => -getTrackWidth(theta) / 2, "#f4f4f4", 12, false);
  drawTrackLine((theta) => getTrackWidth(theta) / 2, "#c83434", 5, false);
  drawTrackLine((theta) => -getTrackWidth(theta) / 2, "#c83434", 5, false);

  drawTrackLine(() => 0, "#d9dbe0", 3, true);

  const startTheta = 0;
  const centerRadius = getTrackRadius(startTheta);
  const halfWidth = getTrackWidth(startTheta) / 2;
  const innerR = centerRadius - halfWidth;
  const outerR = centerRadius + halfWidth;
  const tileW = 10;
  const tileH = 10;
  const startRows = 2;
  const totalWidth = outerR - innerR;
  const startCols = Math.floor(totalWidth / tileW);
  const unitX = Math.cos(startTheta);
  const unitY = Math.sin(startTheta);
  const perpX = -unitY;
  const perpY = unitX;

  for (let row = 0; row < startRows; row += 1) {
    for (let col = 0; col < startCols; col += 1) {
      const isBlack = (row + col) % 2 === 0;
      const radial = innerR + col * tileW;
      const baseX = track.cx + unitX * radial;
      const baseY = track.cy + unitY * radial;
      ctx.fillStyle = isBlack ? "#0f0f0f" : "#fafafa";
      ctx.beginPath();
      ctx.moveTo(baseX + perpX * (row * tileH - tileH), baseY + perpY * (row * tileH - tileH));
      ctx.lineTo(baseX + perpX * (row * tileH), baseY + perpY * (row * tileH));
      ctx.lineTo(baseX + unitX * tileW + perpX * (row * tileH), baseY + unitY * tileW + perpY * (row * tileH));
      ctx.lineTo(baseX + unitX * tileW + perpX * (row * tileH - tileH), baseY + unitY * tileW + perpY * (row * tileH - tileH));
      ctx.closePath();
      ctx.fill();
    }
  }

  const arrowThetas = [0.25, 1.55, 2.85, 4.1, 5.35];
  ctx.fillStyle = "#fff7c8";
  for (const theta of arrowThetas) {
    const p = getTrackPoint(theta, 0);
    const heading = getTrackTangentAngle(theta, 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-12, -8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawNpcCar(npcCar) {
  ctx.save();
  ctx.translate(npcCar.x, npcCar.y);
  ctx.rotate(npcCar.angle);

  ctx.fillStyle = npcCar.bodyColor;
  ctx.fillRect(-npcCar.length / 2, -npcCar.width / 2, npcCar.length, npcCar.width);

  ctx.fillStyle = npcCar.windowColor;
  ctx.fillRect(0, -npcCar.width / 2 + 3, npcCar.length / 2 - 3, npcCar.width - 6);

  if (npcCar.boostActive) {
    ctx.fillStyle = "#ffdf7e";
    ctx.beginPath();
    ctx.moveTo(-npcCar.length / 2, 0);
    ctx.lineTo(-npcCar.length / 2 - 12, -4);
    ctx.lineTo(-npcCar.length / 2 - 12, 4);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawCar() {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  ctx.fillStyle = "#d72626";
  ctx.fillRect(-car.length / 2, -car.width / 2, car.length, car.width);

  ctx.fillStyle = "#f7a8a8";
  ctx.fillRect(0, -car.width / 2 + 3, car.length / 2 - 3, car.width - 6);

  if (race.boostActive) {
    ctx.fillStyle = "#ffdb6e";
    ctx.beginPath();
    ctx.moveTo(-car.length / 2, 0);
    ctx.lineTo(-car.length / 2 - 14, -4);
    ctx.lineTo(-car.length / 2 - 14, 4);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function updateUi(now) {
  if (race.started && !race.finished) {
    race.elapsedOverall = now - race.raceStartTime;
    race.elapsedLap = now - race.lapStartTime;
  }

  lapCountEl.textContent = `${race.currentLap} / ${TOTAL_LAPS}`;
  lapTimeEl.textContent = formatTime(race.elapsedLap);
  bestLapEl.textContent = race.bestLap === Infinity ? "--:--.---" : formatTime(race.bestLap);
  overallTimeEl.textContent = formatTime(race.elapsedOverall);
  handlingModeEl.textContent = HANDLING_MODES[race.handlingMode].label;

  if (race.finished) {
    boostStateEl.textContent = "--";
  } else if (race.boostActive) {
    boostStateEl.textContent = `Active (${race.boostsRemaining} left)`;
  } else {
    boostStateEl.textContent = `${race.boostsRemaining} left`;
  }
}

function tick(now) {
  const dt = Math.min((now - race.lastFrameTime) / 1000, 0.035);
  race.lastFrameTime = now;

  if (race.boostActive && now >= race.boostEndTime) {
    race.boostActive = false;
    statusEl.textContent = "Boost ended.";
  }

  if (!race.started && (keys.ArrowUp || keys.ArrowDown)) {
    startRace(now);
  }

  updatePhysics(dt);
  updateNpc(npc, dt, now);
  updateNpc(npcGreen, dt, now);
  handleAllCollisions();
  updateLapProgress();

  drawTrack();
  drawNpcCar(npc);
  drawNpcCar(npcGreen);
  drawCar();
  drawHandlingPopup(now);
  updateUi(now);

  requestAnimationFrame(tick);
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Digit1") {
    setHandlingMode("mild");
    return;
  }

  if (event.code === "Digit2") {
    setHandlingMode("full");
    return;
  }

  if (event.code === "Digit3") {
    setHandlingMode("sim");
    return;
  }

  if (event.code === "Space") {
    event.preventDefault();
    keys.Space = true;

    const now = performance.now();
    if (race.finished) {
      restartRace(now);
      return;
    }

    if (!race.started) {
      startRace(now);
      return;
    }

    triggerBoost(now);
    return;
  }

  if (event.key in keys) {
    keys[event.key] = true;
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  if (event.code === "Space") {
    keys.Space = false;
    return;
  }

  if (event.key in keys) {
    keys[event.key] = false;
  }
});

if (levelSelectEl) {
  levelSelectEl.addEventListener("change", () => {
    applyLevel(Number(levelSelectEl.value), true);
  });
}

applyLevel(0, false);
requestAnimationFrame((now) => {
  race.lastFrameTime = now;
  race.lastTheta = Math.atan2(car.y - track.cy, car.x - track.cx);
  tick(now);
});
