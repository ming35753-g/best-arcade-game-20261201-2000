// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot, so the frame is what a short game really looks
// like — and the same seed always gives the same frame. The play pilot
// hunts rocks and ore and keeps its distance; the end pilot flies blind
// and never fires, so the rocks catch it: a genuine game over, not a
// staged one.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 300;
const SAMPLE = 1 / 30;

/** The nearest rock to the ship, or null when the field is clear. */
function nearestRock(state) {
  let best = null;
  let bestDist = Infinity;
  for (const rock of state.rocks) {
    const d = Math.hypot(rock.x - state.player.x, rock.y - state.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = rock;
    }
  }
  return best;
}

/** The nearest ore chunk, or null. */
function nearestOre(state) {
  let best = null;
  let bestDist = Infinity;
  for (const ore of state.ores) {
    const d = Math.hypot(ore.x - state.player.x, ore.y - state.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = ore;
    }
  }
  return best;
}

/**
 * One control object for a step. The pilot steers toward the nearest ore
 * when it is close, otherwise toward a firing position on the nearest
 * rock, and veers away from any rock that gets too close. It always fires
 * at the nearest rock.
 */
function autopilot(state) {
  const p = state.player;
  const rock = nearestRock(state);
  const ore = nearestOre(state);
  let tx = FIELD.width / 2;
  let ty = FIELD.height / 2;
  let aimX = p.x;
  let aimY = p.y - 100;
  if (rock) {
    aimX = rock.x;
    aimY = rock.y;
    // Hold about 260 away from the rock: close enough to hit, far enough
    // to dodge when it splits.
    const d = Math.hypot(rock.x - p.x, rock.y - p.y) || 1;
    const want = 260;
    const toward = d > want + 30 ? 1 : d < want - 60 ? -1 : 0;
    tx = p.x + ((rock.x - p.x) / d) * toward * 120;
    ty = p.y + ((rock.y - p.y) / d) * toward * 120;
  }
  if (ore) {
    const d = Math.hypot(ore.x - p.x, ore.y - p.y);
    if (d < 240) {
      tx = ore.x;
      ty = ore.y;
    }
  }
  // Dodge: push away from any rock inside 110.
  let avoidX = 0;
  let avoidY = 0;
  for (const r of state.rocks) {
    const dx = p.x - r.x;
    const dy = p.y - r.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 110 + r.radius) {
      const push = (110 + r.radius - d) / 110;
      avoidX += (dx / d) * push;
      avoidY += (dy / d) * push;
    }
  }
  tx += avoidX * 160;
  ty += avoidY * 160;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy) || 1;
  const dead = 12;
  const moveX = dist > dead ? dx / dist : 0;
  const moveY = dist > dead ? dy / dist : 0;
  return { moveX, moveY, aimX, aimY, firing: rock !== null };
}

/** The blind pilot: drifts in a slow circle, never fires, never dodges. */
function blindPilot(state) {
  const p = state.player;
  const t = state.time;
  return {
    moveX: Math.cos(t * 0.4),
    moveY: Math.sin(t * 0.4),
    aimX: p.x,
    aimY: p.y - 100,
    firing: false,
  };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { moveX: 0, moveY: 0, aimX: world.state.player.x, aimY: world.state.player.y - 100, firing: false });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const pilot = name === 'end' ? blindPilot : autopilot;
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (world.step(STEP, pilot(world.state)).flags & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
