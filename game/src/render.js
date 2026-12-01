// ORE RUSH — all canvas drawing. The renderer only reads the world; it
// never changes it. One frame = background, field, ship, effects, HUD,
// then whichever screen (title / pause / game over) is active.

import { CFG, PALETTE } from "./config.js";
import { makeRng } from "./random.js";

const W = CFG.view.width;
const H = CFG.view.height;

// Deterministic starfield: same seed, same sky, every run.
export function createStarfield(seed, count) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng.range(0, W),
      y: rng.range(0, H),
      r: rng.range(0.6, 2.1),
      tw: rng.range(0, Math.PI * 2),
      tint: rng.pick(["#cfe6ff", "#ffffff", "#ffd9a0", "#b8fff1"]),
    });
  }
  return stars;
}

function drawBackground(ctx, stars, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, PALETTE.bgTop);
  grad.addColorStop(1, PALETTE.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Faint nebula blobs, fixed in place.
  ctx.save();
  ctx.globalAlpha = 0.5;
  nebula(ctx, 220, 180, 260, "rgba(64, 80, 220, 0.16)");
  nebula(ctx, 1060, 620, 300, "rgba(160, 60, 180, 0.13)");
  nebula(ctx, 900, 140, 200, "rgba(40, 180, 160, 0.10)");
  ctx.restore();

  // Grid, barely there, to give motion a reference.
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 80) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 0; y <= H; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Twinkling stars.
  for (const s of stars) {
    const a = 0.45 + 0.4 * Math.sin(time * 1.4 + s.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function nebula(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, rock, time) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.angle);
  const n = rock.shape.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = rock.radius * rock.shape[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = rock.gold ? "#3a2a08" : PALETTE.rockCore;
  ctx.fill();
  ctx.lineWidth = rock.size === "large" ? 3 : 2;
  ctx.strokeStyle = rock.gold ? PALETTE.goldRock : rock.hunter ? PALETTE.hunter : PALETTE.rock;
  ctx.shadowColor = ctx.strokeStyle;
  ctx.shadowBlur = 12;
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Cracks: a few inner lines so the rock reads as stone, not a blob.
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-rock.radius * 0.4, -rock.radius * 0.2);
  ctx.lineTo(0, rock.radius * 0.1);
  ctx.lineTo(rock.radius * 0.45, -rock.radius * 0.35);
  ctx.stroke();
  if (rock.hunter) {
    // The hunter's eye: the nearest threat is easy to spot.
    ctx.fillStyle = "#ff3d81";
    ctx.beginPath();
    ctx.arc(rock.radius * 0.25, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(rock.radius * 0.25, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (rock.gold) {
    ctx.fillStyle = PALETTE.goldRock;
    ctx.font = "bold 13px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Au", 0, 1);
  }
  ctx.restore();
}

function drawOre(ctx, ore) {
  const pulse = 1 + 0.18 * Math.sin(ore.bob);
  const r = ore.radius * pulse;
  ctx.save();
  ctx.translate(ore.x, ore.y);
  ctx.rotate(ore.bob * 0.4);
  ctx.fillStyle = ore.gold ? PALETTE.goldOre : PALETTE.ore;
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.7, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(-r * 0.2, -r * 0.25, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPowerup(ctx, item, time) {
  const colors = { spread: PALETTE.spread, shield: PALETTE.shield, magnet: PALETTE.magnet };
  const letters = { spread: "S", shield: "H", magnet: "M" };
  const names = { spread: "SPREAD", shield: "SHIELD", magnet: "MAGNET" };
  const color = colors[item.kind];
  const bob = Math.sin(time * 3 + item.x) * 3;
  ctx.save();
  ctx.translate(item.x, item.y + bob);
  ctx.fillStyle = "rgba(5, 10, 30, 0.85)";
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.font = "bold 16px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letters[item.kind], 0, 1);
  ctx.font = "10px monospace";
  ctx.fillStyle = PALETTE.dimText;
  ctx.fillText(names[item.kind], 0, item.radius + 12);
  ctx.restore();
}

function drawShip(ctx, p, time) {
  // Blink while invulnerable so the player can see the grace period.
  if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  // Thruster flame, flickering with time (not Math.random, so a staged
  // screenshot renders the same flame every time).
  if (p.thrusting) {
    const flick = 14 + 8 * Math.sin(time * 31) + 4 * Math.sin(time * 57);
    const grad = ctx.createLinearGradient(-14, 0, -14 - flick - 12, 0);
    grad.addColorStop(0, "rgba(255, 220, 90, 0.95)");
    grad.addColorStop(1, "rgba(255, 90, 40, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-14 - flick - 10, 0);
    ctx.lineTo(-13, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept neon dart.
  ctx.fillStyle = "#0b2b3a";
  ctx.strokeStyle = PALETTE.ship;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = PALETTE.ship;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -12);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Cockpit.
  ctx.fillStyle = PALETTE.shipCore;
  ctx.beginPath();
  ctx.arc(6, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShieldRing(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = "rgba(125, 140, 255, 0.8)";
  ctx.lineWidth = 2;
  ctx.shadowColor = "#7d8cff";
  ctx.shadowBlur = 12;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -time * 30;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius + 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const pt of particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, floaters) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 16px monospace";
  for (const f of floaters) {
    const a = Math.max(0, f.life / f.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 8;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -11, 0, -5);
  ctx.bezierCurveTo(6, -11, 9, -3, 0, 5);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = "#ff5470";
    ctx.shadowColor = "#ff5470";
    ctx.shadowBlur = 10;
    ctx.fill();
  } else {
    ctx.strokeStyle = "rgba(255, 84, 112, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------

function drawHud(ctx, world) {
  const snap = world;
  // Score, big and centred.
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = PALETTE.text;
  ctx.shadowColor = "#4df3ff";
  ctx.shadowBlur = 14;
  ctx.font = "bold 44px monospace";
  ctx.fillText(String(snap.score).padStart(6, "0"), W / 2, 52);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = "13px monospace";
  ctx.fillText("S C O R E", W / 2, 74);

  // Combo bar under the score.
  if (snap.combo > 1) {
    const mult = Math.min(snap.combo, CFG.combo.maxMult);
    const frac = Math.max(0, snap.comboTimer / CFG.combo.windowSeconds);
    const barW = 150;
    const bx = W / 2 - barW / 2;
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(bx, 86, barW, 8);
    ctx.fillStyle = mult >= CFG.combo.maxMult ? "#ffd94d" : "#7dffb0";
    ctx.fillRect(bx, 86, barW * frac, 8);
    ctx.fillStyle = mult >= CFG.combo.maxMult ? "#ffd94d" : "#eaf6ff";
    ctx.font = "bold 16px monospace";
    ctx.fillText("COMBO x" + mult, W / 2, 116);
  }

  // Wave, top-left.
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.text;
  ctx.font = "bold 22px monospace";
  ctx.fillText("WAVE " + snap.wave, 24, 44);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = "13px monospace";
  ctx.fillText("ROCKS LEFT: " + snap.rocks.length, 24, 66);

  // Lives as hearts, top-right.
  const lives = snap.lives;
  const shown = Math.min(lives, 6);
  for (let i = 0; i < shown; i++) {
    drawHeart(ctx, W - 30 - i * 30, 40, 18, true);
  }
  if (lives > 6) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "right";
    ctx.fillText("+" + (lives - 6), W - 30 - shown * 30 + 12, 46);
  }
  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = "13px monospace";
  ctx.fillText("LIVES", W - 24, 66);

  // Power-up timers, bottom-left.
  const timers = [];
  if (snap.power.spread > 0) timers.push(["SPREAD", snap.power.spread, PALETTE.spread]);
  if (snap.power.shield > 0) timers.push(["SHIELD", snap.power.shield, PALETTE.shield]);
  if (snap.power.magnet > 0) timers.push(["MAGNET", snap.power.magnet, PALETTE.magnet]);
  ctx.textAlign = "left";
  timers.forEach(([name, t, color], i) => {
    const y = H - 24 - i * 24;
    ctx.fillStyle = color;
    ctx.font = "bold 14px monospace";
    ctx.fillText(name + " " + Math.ceil(t) + "s", 24, y);
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(150, y - 10, 90, 6);
    const total = name === "SPREAD" ? 14 : name === "SHIELD" ? 20 : 16;
    ctx.fillStyle = color;
    ctx.fillRect(150, y - 10, 90 * Math.max(0, t / total), 6);
  });

  // Tutorial toasts, bottom-centre.
  ctx.textAlign = "center";
  ctx.font = "15px monospace";
  let toastY = H - 44;
  for (const toast of snap.toasts) {
    if (toast.shown && toast.life > 0) {
      ctx.globalAlpha = Math.min(1, toast.life);
      ctx.fillStyle = "#cfe6ff";
      ctx.fillText(toast.text, W / 2, toastY);
      toastY -= 24;
    }
  }
  ctx.globalAlpha = 1;

  // Wave banner, centre.
  if (snap.banner) {
    const a = Math.min(1, snap.banner.t);
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = "#4df3ff";
    ctx.shadowBlur = 18;
    ctx.font = "bold 52px monospace";
    ctx.fillText(snap.banner.text, W / 2, H / 2 - 40);
    ctx.shadowBlur = 0;
    if (snap.banner.sub) {
      ctx.fillStyle = PALETTE.dimText;
      ctx.font = "18px monospace";
      ctx.fillText(snap.banner.sub, W / 2, H / 2 - 8);
    }
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(4, 8, 24, 0.82)";
  ctx.strokeStyle = "rgba(77, 243, 255, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

export function drawTitle(ctx, best) {
  ctx.save();
  ctx.fillStyle = "rgba(4, 8, 24, 0.45)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";

  // Logo.
  ctx.fillStyle = "#4df3ff";
  ctx.shadowColor = "#4df3ff";
  ctx.shadowBlur = 26;
  ctx.font = "bold 96px monospace";
  ctx.fillText("ORE RUSH", W / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffd94d";
  ctx.shadowColor = "#ffd94d";
  ctx.shadowBlur = 16;
  ctx.font = "bold 30px monospace";
  ctx.fillText("— N E O N   S A L V A G E —", W / 2, 300);
  ctx.shadowBlur = 0;

  ctx.fillStyle = PALETTE.text;
  ctx.font = "18px monospace";
  ctx.fillText("Blast the rocks. Grab the ore. Chain the combo to x8.", W / 2, 352);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = "16px monospace";
  ctx.fillText("Gold rocks pay 4x · Hunters steer at you from wave 3", W / 2, 382);

  // Controls card.
  panel(ctx, W / 2 - 300, 420, 600, 150);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "16px monospace";
  const lines = [
    "WASD / ARROWS ......... FLY",
    "MOUSE ................. AIM",
    "CLICK / SPACE ......... FIRE",
    "P PAUSE · M MUTE · R RESTART",
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 452 + i * 28));

  if (best > 0) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "bold 18px monospace";
    ctx.fillText("BEST SCORE  " + best.toLocaleString("en-US"), W / 2, 610);
  }

  // Start prompt, gently pulsing.
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 350);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px monospace";
  ctx.fillText("PRESS ENTER OR CLICK TO START", W / 2, 668);
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawPause(ctx) {
  ctx.save();
  ctx.fillStyle = "rgba(4, 8, 24, 0.6)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.text;
  ctx.shadowColor = "#4df3ff";
  ctx.shadowBlur = 18;
  ctx.font = "bold 56px monospace";
  ctx.fillText("PAUSED", W / 2, H / 2 - 10);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = "18px monospace";
  ctx.fillText("Press P to resume · R to restart", W / 2, H / 2 + 34);
  ctx.restore();
}

export function drawGameOver(ctx, world, best, isNewBest) {
  ctx.save();
  ctx.fillStyle = "rgba(4, 8, 24, 0.62)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 320, 170, 640, 430);
  ctx.textAlign = "center";

  ctx.fillStyle = "#ff5470";
  ctx.shadowColor = "#ff5470";
  ctx.shadowBlur = 18;
  ctx.font = "bold 54px monospace";
  ctx.fillText("GAME OVER", W / 2, 250);
  ctx.shadowBlur = 0;

  if (isNewBest) {
    ctx.fillStyle = "#ffd94d";
    ctx.shadowColor = "#ffd94d";
    ctx.shadowBlur = 12;
    ctx.font = "bold 22px monospace";
    ctx.fillText("★ NEW BEST ★", W / 2, 292);
    ctx.shadowBlur = 0;
  }

  ctx.fillStyle = PALETTE.dimText;
  ctx.font = "15px monospace";
  ctx.fillText("F I N A L   S C O R E", W / 2, 330);
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "#4df3ff";
  ctx.shadowBlur = 14;
  ctx.font = "bold 58px monospace";
  ctx.fillText(String(world.score).padStart(6, "0"), W / 2, 392);
  ctx.shadowBlur = 0;

  ctx.fillStyle = PALETTE.text;
  ctx.font = "18px monospace";
  const rows = [
    "WAVE REACHED .... " + world.wave,
    "ROCKS DESTROYED . " + world.rocksDestroyed,
    "ORE COLLECTED ... " + world.oreCollected,
    "BEST SCORE ...... " + best.toLocaleString("en-US"),
  ];
  rows.forEach((row, i) => ctx.fillText(row, W / 2, 440 + i * 30));

  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 350);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px monospace";
  ctx.fillText("PRESS R TO PLAY AGAIN", W / 2, 576);
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Frame entry point. `ui` carries the screen and meta state from main.js.
// ---------------------------------------------------------------------------

export function render(ctx, world, stars, ui) {
  const time = ui.time;
  ctx.save();
  // Screen shake, applied to the whole field.
  if (world.shake > 0) {
    const s = world.shake;
    ctx.translate((Math.sin(time * 91) + Math.sin(time * 47)) * s * 0.35, (Math.cos(time * 83) + Math.sin(time * 59)) * s * 0.35);
  }
  drawBackground(ctx, stars, time);
  if (ui.screen !== "title") {
    for (const rock of world.rocks) drawRock(ctx, rock, time);
    for (const ore of world.ores) drawOre(ctx, ore);
    for (const item of world.powerups) drawPowerup(ctx, item, time);
    // Bullets: short glowing streaks.
    for (const b of world.bullets) {
      ctx.strokeStyle = PALETTE.bullet;
      ctx.lineWidth = 3;
      ctx.shadowColor = PALETTE.bullet;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    if (world.player.alive) {
      drawShip(ctx, world.player, time);
      if (world.power.shield > 0) drawShieldRing(ctx, world.player, time);
    }
    drawParticles(ctx, world.particles);
    drawFloaters(ctx, world.floaters);
  }
  ctx.restore();

  // Hit flash: a red wash over everything, fading fast.
  if (world.hitFlash > 0) {
    ctx.fillStyle = "rgba(255, 40, 70, " + Math.min(0.35, world.hitFlash) + ")";
    ctx.fillRect(0, 0, W, H);
  }

  if (ui.screen === "title") {
    drawTitle(ctx, ui.best);
  } else {
    drawHud(ctx, world);
    if (ui.screen === "paused") drawPause(ctx);
    else if (ui.screen === "over") drawGameOver(ctx, world, ui.best, ui.newBest);
  }

  // Mute indicator, bottom-right.
  if (ui.muted) {
    ctx.textAlign = "right";
    ctx.fillStyle = PALETTE.dimText;
    ctx.font = "13px monospace";
    ctx.fillText("MUTED (M)", W - 24, H - 24);
  }
}
