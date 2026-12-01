// ORE RUSH — entry point: game loop, screen state machine, ?shot= staging
// and the window.__game test hook. The simulation lives in world.js; this
// file only wires input, audio, rendering and persistence together.

import { CFG } from "./config.js";
import { seedFromString } from "./random.js";
import { SoundBank } from "./audio.js";
import { Input } from "./input.js";
import { createWorld, resetWorld, stepWorld, snapshot } from "./world.js";
import { createStarfield, render } from "./render.js";
import { stageShot } from "./shots.js";

const W = CFG.view.width;
const H = CFG.view.height;
const STEP = 1 / 60;
const BEST_KEY = "ore-rush-best-score";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");

const params = new URLSearchParams(window.location.search);
const seedParam = params.get("seed") || "1";
const seed = seedFromString(seedParam);
const shotKind = params.get("shot");

const input = new Input(canvas);
const sfx = new SoundBank();
const stars = createStarfield(seed, 130);

// --- best score (guarded: storage can be unavailable) -----------------------
function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const n = raw === null ? 0 : parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (err) {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch (err) {
    /* best score is a nicety, never a crash */
  }
}

// --- state ------------------------------------------------------------------
let world;
let screen; // "title" | "playing" | "paused" | "over"
let best = loadBest();
let newBest = false;
let muted = false;
let frozen = false; // ?shot= staging freezes the sim for a stable picture
let shotDone = false;
let lastTime = performance.now();
let accumulator = 0;
let elapsed = 0;

function startGame() {
  world = createWorld(seed);
  newBest = false;
  screen = "playing";
  input.clearQueue();
  sfx.ensure();
  sfx.uiClick();
  setStatus("Playing — blast rocks, grab ore.");
}

function restartGame() {
  if (world) resetWorld(world);
  else world = createWorld(seed);
  newBest = false;
  screen = "playing";
  input.clearQueue();
  sfx.ensure();
}

function toTitle() {
  world = createWorld(seed);
  newBest = false;
  screen = "title";
  input.clearQueue();
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

// --- ?shot= staging ------------------------------------------------------------
if (shotKind) {
  const staged = stageShot(shotKind, seed);
  world = staged.world;
  screen = staged.screen;
  frozen = true;
  if (shotKind === "end") {
    best = Math.max(best, world.score);
    newBest = world.score > 0 && world.score >= best;
  }
  setStatus("Staged screenshot: " + shotKind);
} else {
  toTitle();
}

// --- events -> sound -----------------------------------------------------------
function playEvents(events) {
  for (const e of events) {
    if (e.type === "shoot") sfx.shoot();
    else if (e.type === "break") sfx.rockBreak(e.size);
    else if (e.type === "pickup") sfx.orePickup(e.mult);
    else if (e.type === "powerup") sfx.powerup();
    else if (e.type === "wave") sfx.waveStart();
    else if (e.type === "waveClear") sfx.waveClear();
    else if (e.type === "hit") sfx.shipHit();
    else if (e.type === "extraLife") sfx.extraLife();
    else if (e.type === "gameOver") {
      sfx.gameOver();
      if (world.score > best) {
        best = world.score;
        newBest = true;
        saveBest(best);
      }
      setStatus("Game over — final score " + world.score + ".");
    }
  }
}

// --- main loop ---------------------------------------------------------------
function frame(now) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(100, now - lastTime);
  lastTime = now;
  elapsed += dtMs / 1000;

  // Global keys, handled on every screen.
  if (input.consume("KeyM")) {
    muted = !muted;
    sfx.setMuted(muted);
  }

  if (screen === "title") {
    if (input.consume("Enter") || input.consume("Space") || input.consume("MouseClick") || input.consume("TouchTap")) {
      startGame();
    }
  } else if (screen === "playing") {
    if (input.consume("KeyP")) {
      screen = "paused";
      setStatus("Paused.");
    } else if (input.consume("KeyR")) {
      restartGame();
    } else if (!frozen) {
      accumulator += dtMs / 1000;
      let steps = 0;
      while (accumulator >= STEP && steps < 5) {
        const control = input.read(world.player);
        const events = stepWorld(world, STEP, control);
        playEvents(events);
        accumulator -= STEP;
        steps += 1;
        if (world.over) {
          screen = "over";
          accumulator = 0;
          break;
        }
      }
      if (steps === 5) accumulator = 0;
    }
  } else if (screen === "paused") {
    if (input.consume("KeyP") || input.consume("Enter")) {
      screen = "playing";
      setStatus("Playing — blast rocks, grab ore.");
    } else if (input.consume("KeyR")) {
      restartGame();
    }
  } else if (screen === "over") {
    if (input.consume("KeyR") || input.consume("Enter")) {
      restartGame();
    }
  }

  render(ctx, world, stars, {
    screen,
    best,
    newBest,
    muted,
    time: elapsed,
  });

  // Staged screenshots: signal readiness once a frame has been drawn.
  if (frozen && !shotDone) {
    shotDone = true;
    window.__shotDone = true;
  }
}

// Pause automatically when the tab loses focus mid-game.
document.addEventListener("visibilitychange", () => {
  if (document.hidden && screen === "playing" && !frozen) {
    screen = "paused";
    setStatus("Paused.");
  }
});

// --- test hook ---------------------------------------------------------------
// The headless play-tests drive the game through this hook: they read the
// live state, send real keyboard/mouse input, and check the screens.
window.__game = {
  get screen() {
    return screen;
  },
  get world() {
    return world;
  },
  get best() {
    return best;
  },
  get newBest() {
    return newBest;
  },
  get muted() {
    return muted;
  },
  snapshot() {
    return snapshot(world);
  },
  start: startGame,
  restart: restartGame,
  toTitle,
  seed,
};

setStatus(screen === "title" ? "ORE RUSH — press Enter or click to start." : "Staged screenshot.");
requestAnimationFrame(frame);
