// Autopilot and screenshot staging for ORE RUSH.
//
// The autopilot plays the game the way a decent human would: it aims at
// the nearest rock, holds fire, steers toward ore, and veers away from
// rocks that get too close. The same autopilot drives the staged
// screenshots (?shot=start|play|end), so every shot is a deterministic
// render of real play from its seed — no hand-placed scenery.

import { CFG } from "./config.js";
import { createWorld, stepWorld } from "./world.js";

const W = CFG.view.width;
const H = CFG.view.height;
const STEP = 1 / 60;

// One autopilot control frame for the given world.
// mode "play": skilled play. mode "doom": flies into rocks, never fires —
// a fast, deterministic road to the game-over screen.
export function autopilotControl(world, mode) {
  const p = world.player;
  const idle = { thrustX: 0, thrustY: 0, aimX: p.x, aimY: p.y - 100, firing: false };
  if (!p.alive || world.over) return idle;

  if (mode === "doom") {
    // Steer straight at the nearest rock and never shoot.
    let best = null;
    let bestD = Infinity;
    for (const rock of world.rocks) {
      const d = Math.hypot(rock.x - p.x, rock.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = rock;
      }
    }
    if (!best) return idle;
    const dx = best.x - p.x;
    const dy = best.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    return { thrustX: dx / len, thrustY: dy / len, aimX: best.x, aimY: best.y, firing: false };
  }

  // --- skilled play ---------------------------------------------------------
  // Aim at the nearest rock (prefer small ones: they are worth the same
  // ore and die in one hit).
  let target = null;
  let targetScore = Infinity;
  for (const rock of world.rocks) {
    const d = Math.hypot(rock.x - p.x, rock.y - p.y);
    const weight = rock.size === "small" ? 0.7 : rock.size === "medium" ? 0.9 : 1;
    const score = d * weight;
    if (score < targetScore) {
      targetScore = score;
      target = rock;
    }
  }

  // Steer: ore first when it is close, otherwise keep a standoff from the
  // nearest rock and drift toward the target.
  let tx = 0;
  let ty = 0;
  let nearOre = null;
  let oreD = Infinity;
  for (const ore of world.ores) {
    const d = Math.hypot(ore.x - p.x, ore.y - p.y);
    if (d < oreD) {
      oreD = d;
      nearOre = ore;
    }
  }
  if (nearOre && oreD < 320) {
    tx = (nearOre.x - p.x) / oreD;
    ty = (nearOre.y - p.y) / oreD;
  } else if (target) {
    // Hold a standoff: close in when far, back off when too close.
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const want = 260;
    const toward = d > want ? 1 : -0.9;
    tx = (dx / d) * toward;
    ty = (dy / d) * toward;
  }

  // Dodge: a rock inside 110px pushes the ship away, hard.
  for (const rock of world.rocks) {
    const dx = p.x - rock.x;
    const dy = p.y - rock.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 120) {
      const push = (120 - d) / 60;
      tx += (dx / d) * push;
      ty += (dy / d) * push;
    }
  }

  // Stay off the walls: steer back inside a margin.
  const margin = 90;
  if (p.x < margin) tx += (margin - p.x) / margin;
  if (p.x > W - margin) tx -= (p.x - (W - margin)) / margin;
  if (p.y < margin) ty += (margin - p.y) / margin;
  if (p.y > H - margin) ty -= (p.y - (H - margin)) / margin;

  const mag = Math.hypot(tx, ty);
  if (mag > 1) {
    tx /= mag;
    ty /= mag;
  }

  return {
    thrustX: tx,
    thrustY: ty,
    aimX: target ? target.x : p.x,
    aimY: target ? target.y : p.y - 100,
    firing: !!target,
  };
}

// Fast-forward a world by `seconds` of skilled autopilot play, stepping at
// a fixed 60 Hz so the result depends only on the seed.
export function simulatePlay(world, seconds, mode) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    if (world.over) break;
    stepWorld(world, STEP, autopilotControl(world, mode || "play"));
  }
  return world;
}

// Stage a world for a screenshot. Returns { world, screen }.
//   start: the title screen over a fresh wave-1 field.
//   play:  ~24 s of autopilot play (wave 2-3, combo running).
//   end:   autopilot flies into rocks until the game-over screen shows.
export function stageShot(kind, seed) {
  if (kind === "start") {
    const world = createWorld(seed);
    return { world, screen: "title" };
  }
  if (kind === "play") {
    const world = createWorld(seed);
    simulatePlay(world, 24, "play");
    // Settle into a busy moment: never freeze on an empty just-cleared
    // field or under a wave banner — keep playing until rocks are live
    // and the banner has faded (at most 10 extra seconds).
    for (let extra = 0; extra < 10; extra += 0.5) {
      if (world.rocks.length > 0 && !world.banner) break;
      simulatePlay(world, 0.5, "play");
    }
    return { world, screen: "playing" };
  }
  if (kind === "end") {
    const world = createWorld(seed);
    // Play well first so the game-over panel shows a real final score,
    // then fly into the rocks until the ship is gone (cap: 3 minutes).
    simulatePlay(world, 20, "play");
    for (let t = 0; t < 180 && !world.over; t += STEP) {
      stepWorld(world, STEP, autopilotControl(world, "doom"));
    }
    return { world, screen: "over" };
  }
  return { world: createWorld(seed), screen: "title" };
}
