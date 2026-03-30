const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const lapCountEl = document.getElementById("lap-count");
const lapTimeEl = document.getElementById("lap-time");
const bestLapEl = document.getElementById("best-lap");
const overallTimeEl = document.getElementById("overall-time");
const boostStateEl = document.getElementById("boost-state");
const handlingModeEl = document.getElementById("handling-mode");
const statusEl = document.getElementById("status");

const TOTAL_LAPS = 3;
const PLAYER_BOOSTS_PER_LAP = 2;
const BOOST_DURATION_MS = 2000;
const SPEED_MULTIPLIER = 1.6;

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

const track = {
  cx: canvas.width / 2,
  cy: canvas.height / 2,
  outerA: 350,
  outerB: 230,
  innerA: 220,
  innerB: 110,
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

const laneA = (track.outerA + track.innerA) / 2;
const laneB = (track.outerB + track.innerB) / 2;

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
    wobblePhase: Math.random() * Math.PI * 2,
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
  theta: -0.17,
  laneBaseAOffset: -20,
  laneBaseBOffset: -12,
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
  boostAggression: 0.78,
  boostFactor: 1.18,
});

const npcGreen = createNpcCar({
  name: "Green",
  bodyColor: "#1da844",
  windowColor: "#a8efb9",
  theta: -0.34,
  laneBaseAOffset: 12,
  laneBaseBOffset: 8,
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
  boostAggression: 0.9,
  boostFactor: 1.2,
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

function randomNpcLapMs() {
  return 12000 + Math.random() * 5000;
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

function syncNpcPose(npcCar) {
  const laneNpcA = laneA + npcCar.laneBaseAOffset;
  const laneNpcB = laneB + npcCar.laneBaseBOffset;
  npcCar.x = track.cx + laneNpcA * Math.cos(npcCar.theta);
  npcCar.y = track.cy + laneNpcB * Math.sin(npcCar.theta);
  npcCar.angle = Math.atan2(laneNpcB * Math.cos(npcCar.theta), -laneNpcA * Math.sin(npcCar.theta));
}

function setStartingGrid() {
  const playerTheta = 0;
  car.x = track.cx + laneA * Math.cos(playerTheta);
  car.y = track.cy + laneB * Math.sin(playerTheta);
  car.angle = Math.atan2(laneB * Math.cos(playerTheta), -laneA * Math.sin(playerTheta));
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
  race.lastTheta = Math.atan2((car.y - track.cy) / laneB, (car.x - track.cx) / laneA);

  prepareNpcLap(npc, now);
  prepareNpcLap(npcGreen, now);
  statusEl.textContent = "Race started.";
}

function restartRace(now) {
  resetRace();
  resetNpcState(npc);
  resetNpcState(npcGreen);
  setStartingGrid();
  race.lastTheta = Math.atan2((car.y - track.cy) / laneB, (car.x - track.cx) / laneA);
  statusEl.textContent = "Race reset. Press Space or Up Arrow to start.";
  startRace(now);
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
  npcCar.boostProgressStep = (Math.PI * 2) / (npcCar.plannedBoostsThisLap + 1);
  npcCar.nextBoostProgress = npcCar.boostProgressStep;
  npcCar.boostActive = false;
  npcCar.boostEndTime = 0;
  scheduleNpcMistake(npcCar, now);
}

setStartingGrid();

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatTime(ms) {
  const safeMs = Math.max(0, ms);
  const minutes = Math.floor(safeMs / 60000);
  const seconds = Math.floor((safeMs % 60000) / 1000);
  const millis = Math.floor(safeMs % 1000);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

function ellipseValue(x, y, a, b) {
  const nx = (x - track.cx) / a;
  const ny = (y - track.cy) / b;
  return nx * nx + ny * ny;
}

function isOnTrack() {
  const outer = ellipseValue(car.x, car.y, track.outerA, track.outerB);
  const inner = ellipseValue(car.x, car.y, track.innerA, track.innerB);
  return outer <= 1 && inner >= 1;
}

function updateLapProgress() {
  if (race.finished) {
    return;
  }

  const theta = Math.atan2((car.y - track.cy) / laneB, (car.x - track.cx) / laneA);

  if (!race.started) {
    race.lastTheta = theta;
    return;
  }

  let delta = theta - race.lastTheta;
  if (delta > Math.PI) {
    delta -= Math.PI * 2;
  } else if (delta < -Math.PI) {
    delta += Math.PI * 2;
  }

  // Count only forward (counterclockwise) angular progress to avoid timer stalls from drift jitter.
  if (Math.abs(car.speed) > 12) {
    race.lapProgress += Math.max(0, delta);
  }

  race.lastTheta = theta;

  if (race.lapProgress >= Math.PI * 2) {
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
  const baseOmega = (Math.PI * 2) / (npcCar.targetLapMs / 1000);
  const mistakeSpeedFactor = mistakeActive ? 0.9 : 1;
  const boostSpeedFactor = npcCar.boostActive ? npcCar.boostFactor : 1;
  const omega = baseOmega * npcCar.slowdown * npcCar.paceValue * mistakeSpeedFactor * boostSpeedFactor;
  npcCar.theta += omega * dt;
  npcCar.progress += omega * dt;

  const wobble = Math.sin(now * 0.001 * npcCar.wobbleFreq + npcCar.wobblePhase) * 5;
  const lineError = npcCar.lineOffset + wobble + npcCar.mistakeOffset;
  const laneNpcA = laneA + npcCar.laneBaseAOffset + lineError;
  const laneNpcB = laneB + npcCar.laneBaseBOffset + lineError * 0.64;
  npcCar.x = track.cx + laneNpcA * Math.cos(npcCar.theta);
  npcCar.y = track.cy + laneNpcB * Math.sin(npcCar.theta);
  npcCar.vx = -laneNpcA * Math.sin(npcCar.theta) * omega;
  npcCar.vy = laneNpcB * Math.cos(npcCar.theta) * omega;
  npcCar.speed = Math.hypot(npcCar.vx, npcCar.vy);
  npcCar.angle = Math.atan2(npcCar.vy, npcCar.vx);

  const npcOnTrack = ellipseValue(npcCar.x, npcCar.y, track.outerA, track.outerB) <= 1
    && ellipseValue(npcCar.x, npcCar.y, track.innerA, track.innerB) >= 1;
  if (!npcOnTrack) {
    npcCar.slowdown = Math.max(0.58, npcCar.slowdown * 0.9);
    npcCar.mistakeOffset *= 0.96;
    if (now >= npcCar.nextCrashStatusAt) {
      statusEl.textContent = `${npcCar.name} car made a mistake and slowed down.`;
      npcCar.nextCrashStatusAt = now + 2200;
    }
  }

  if (npcCar.progress >= Math.PI * 2) {
    npcCar.progress -= Math.PI * 2;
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

  // Separate cars slightly so they do not remain interpenetrating.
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
  statusEl.textContent = "Bump! Both cars slowed.";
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

  if (!isOnTrack()) {
    // Crashes are soft penalties: you lose extra speed but keep control.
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

  // Arcade handling: quick rotation with slight drift from limited tire grip.
  const gripRate = isOnTrack() ? handling.gripOn : handling.gripOff;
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

function drawTrack() {
  ctx.fillStyle = "#2f7a3a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#5f636f";
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.outerA, track.outerB, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2f7a3a";
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.innerA, track.innerB, 0, 0, Math.PI * 2);
  ctx.fill();

  // Barrier lines around both track edges.
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#f4f4f4";
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.outerA, track.outerB, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.innerA, track.innerB, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.strokeStyle = "#c83434";
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.outerA, track.outerB, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.innerA, track.innerB, 0, 0, Math.PI * 2);
  ctx.stroke();

  const laneA = (track.outerA + track.innerA) / 2;
  const laneB = (track.outerB + track.innerB) / 2;
  ctx.strokeStyle = "#d9dbe0";
  ctx.setLineDash([10, 14]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, laneA, laneB, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Checkered start-finish marker drawn horizontally across track width.
  const innerX = track.cx + track.innerA;
  const outerX = track.cx + track.outerA;
  const checkerY = track.cy - 10;
  const tileW = 10;
  const tileH = 10;
  const startRows = 2;
  const startCols = Math.floor((outerX - innerX) / tileW);

  for (let row = 0; row < startRows; row += 1) {
    for (let col = 0; col < startCols; col += 1) {
      const isBlack = (row + col) % 2 === 0;
      ctx.fillStyle = isBlack ? "#0f0f0f" : "#fafafa";
      ctx.fillRect(innerX + col * tileW, checkerY + row * tileH, tileW, tileH);
    }
  }

  // Direction arrows (counterclockwise flow).
  const arrowAngles = [0, Math.PI * 0.65, Math.PI * 1.25, Math.PI * 1.85];
  ctx.fillStyle = "#fff7c8";
  for (const t of arrowAngles) {
    const px = track.cx + laneA * Math.cos(t);
    const py = track.cy + laneB * Math.sin(t);
    const heading = Math.atan2(laneB * Math.cos(t), -laneA * Math.sin(t));

    ctx.save();
    ctx.translate(px, py);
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

    triggerBoost(performance.now());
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

requestAnimationFrame((now) => {
  race.lastFrameTime = now;
  race.lastTheta = Math.atan2(
    (car.y - track.cy) / laneB,
    (car.x - track.cx) / laneA
  );
  tick(now);
});
