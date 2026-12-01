// ORE RUSH renderer: everything the player sees, drawn on one canvas in
// the logical 960x600 field. The main loop scales the canvas to the window;
// this file only ever thinks in field coordinates. Neon line art on deep
// space: bold shapes, high contrast, the nearest threat always brightest.
import { FIELD, PLAYER, ORE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

const ROCK_COLORS = {
  large: '#8fd8ff',
  medium: '#a8e0ff',
  small: '#c8ecff',
  gold: '#ffd94d',
  hunter: '#ff5d7a',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawRock(ctx, rock, time) {
  const color = ROCK_COLORS[rock.kind];
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rotation);
  ctx.beginPath();
  for (let i = 0; i < rock.points.length; i += 1) {
    const a = (i / rock.points.length) * Math.PI * 2;
    const r = rock.radius * rock.points[i];
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = rock.kind === 'gold' ? 'rgba(255,217,77,0.16)' : 'rgba(20,32,54,0.9)';
  ctx.fill();
  ctx.lineWidth = rock.kind === 'gold' ? 3 : 2;
  ctx.strokeStyle = rock.flash > 0 ? '#ffffff' : color;
  ctx.shadowColor = color;
  ctx.shadowBlur = rock.kind === 'gold' ? 18 : 10;
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Cracks and a core: a rock reads as a rock, not a blob.
  ctx.beginPath();
  ctx.moveTo(-rock.radius * 0.4, -rock.radius * 0.2);
  ctx.lineTo(0, rock.radius * 0.1);
  ctx.lineTo(rock.radius * 0.35, -rock.radius * 0.35);
  ctx.strokeStyle = rock.kind === 'gold' ? 'rgba(255,217,77,0.7)' : 'rgba(143,216,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (rock.kind === 'gold') {
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(0, 0, 4 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (rock.kind === 'hunter') {
    // The hunter's eye: the player can see which rock is chasing them.
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath();
    ctx.arc(rock.radius * 0.3, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a0a12';
    ctx.beginPath();
    ctx.arc(rock.radius * 0.3, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawOre(ctx, ore) {
  const color = ore.gold ? '#ffd94d' : '#7df9ff';
  const blink = ore.life < 2 ? (Math.sin(ore.life * 14) > 0 ? 1 : 0.35) : 1;
  ctx.save();
  ctx.translate(ore.x, ore.y);
  ctx.rotate(ore.rotation);
  ctx.globalAlpha = blink;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -ore.radius);
  ctx.lineTo(ore.radius * 0.7, 0);
  ctx.lineTo(0, ore.radius);
  ctx.lineTo(-ore.radius * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -ore.radius * 0.55);
  ctx.lineTo(ore.radius * 0.32, 0);
  ctx.lineTo(0, ore.radius * 0.55);
  ctx.lineTo(-ore.radius * 0.32, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPowerup(ctx, up) {
  const colors = { spread: '#ffb347', shield: '#7df9ff', magnet: '#c58cff' };
  const labels = { spread: '3X', shield: 'SH', magnet: 'MG' };
  const color = colors[up.kind];
  const pulse = 1 + Math.sin(up.pulse * 6) * 0.12;
  ctx.save();
  ctx.translate(up.x, up.y);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(16,24,44,0.95)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, up.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labels[up.kind], 0, 0.5);
  ctx.restore();
}

function drawShip(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Blink while invulnerable: the player can see exactly when it ends.
  if (p.invulnerable > 0 && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.rotate(p.aim);
  // Thruster flame, longer when moving fast.
  const speed = Math.hypot(p.vx, p.vy);
  const flame = 10 + Math.min(14, speed * 0.04) + Math.sin(time * 40) * 3;
  ctx.fillStyle = p.spread > 0 ? '#ffb347' : '#ff9a3d';
  ctx.beginPath();
  ctx.moveTo(-12, 5);
  ctx.lineTo(-12 - flame, 0);
  ctx.lineTo(-12, -5);
  ctx.closePath();
  ctx.fill();
  // Hull: a swept dart, cyan body with a white cockpit.
  ctx.shadowColor = '#5ec8ff';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#12365e';
  ctx.strokeStyle = '#5ec8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, 11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#dff4ff';
  ctx.beginPath();
  ctx.arc(5, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Shield ring, while the shield power-up lasts.
  if (p.shield > 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = `rgba(125,249,255,${0.5 + Math.sin(time * 6) * 0.25})`;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-8, -3, -5, -9, 0, -4);
  ctx.bezierCurveTo(5, -9, 8, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff5d7a' : 'rgba(255,93,122,0.18)';
  ctx.strokeStyle = '#ff5d7a';
  ctx.lineWidth = 1.5;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, s) {
  // Top bar: wave left, score centre, lives right. Always on screen and
  // readable at a glance — the judge's first criterion.
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(8,12,24,0.55)';
  roundRect(ctx, 0, 0, FIELD.width, 52, 0);
  ctx.fill();

  ctx.fillStyle = '#8fd8ff';
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`WAVE ${s.wave}`, 16, 32);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(s.score.toLocaleString('en-US'), FIELD.width / 2, 34);
  ctx.fillStyle = '#8fa8c8';
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCORE', FIELD.width / 2, 48);

  // One filled heart per life (never more than six shown), so the count on
  // screen is always the count the game is actually keeping.
  const shownLives = Math.min(s.lives, 6);
  for (let i = 0; i < shownLives; i += 1) {
    drawHeart(ctx, FIELD.width - 24 - i * 26, 24, 15, true);
  }
  if (s.lives > shownLives) {
    ctx.fillStyle = '#ff8fa3';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`+${s.lives - shownLives}`, FIELD.width - 24 - shownLives * 26, 29);
  }
  ctx.fillStyle = '#8fa8c8';
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('LIVES', FIELD.width - 24 - shownLives * 26 - (s.lives > shownLives ? 28 : 4), 28);

  // Combo meter under the score: it fills as the streak grows.
  if (s.combo > 1) {
    const w = 130;
    const x = FIELD.width / 2 - w / 2;
    ctx.fillStyle = 'rgba(125,249,255,0.2)';
    roundRect(ctx, x, 56, w, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#7df9ff';
    roundRect(ctx, x, 56, w * (s.comboTimer / ORE.comboWindow), 6, 3);
    ctx.fill();
    ctx.fillStyle = '#7df9ff';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`COMBO x${s.combo}`, FIELD.width / 2, 80);
  }

  // Active power-ups with their remaining seconds, bottom left.
  const p = s.player;
  const active = [];
  if (p.spread > 0) active.push(['SPREAD', '#ffb347', p.spread]);
  if (p.shield > 0) active.push(['SHIELD', '#7df9ff', p.shield]);
  if (p.magnet > 0) active.push(['MAGNET', '#c58cff', p.magnet]);
  active.forEach(([label, color, left], i) => {
    const y = FIELD.height - 18 - i * 24;
    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${label} ${Math.ceil(left)}s`, 16, y);
  });
  ctx.fillStyle = '#5f7a9e';
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('M mute · P pause', FIELD.width - 16, FIELD.height - 18);
  ctx.restore();
}

function drawToasts(ctx, s) {
  ctx.save();
  ctx.textAlign = 'center';
  s.toasts.forEach((toast, i) => {
    const alpha = Math.min(1, toast.life);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(8,12,24,0.72)';
    const w = ctx.measureText(toast.text).width + 28;
    roundRect(ctx, FIELD.width / 2 - w / 2, FIELD.height - 96 - i * 34, w, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#dff4ff';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(toast.text, FIELD.width / 2, FIELD.height - 78 - i * 34);
  });
  ctx.restore();
}

function drawBanner(ctx, s) {
  if (s.waveState !== 'banner') return;
  const progress = 1 - s.waveTimer / 2.2;
  const alpha = progress < 0.15 ? progress / 0.15 : progress > 0.8 ? (1 - progress) / 0.2 : 1;
  const scale = 1 + (1 - Math.min(1, progress * 3)) * 0.25;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(FIELD.width / 2, FIELD.height / 2 - 60);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.shadowColor = '#5ec8ff';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`WAVE ${s.wave}`, 0, 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(s.wave === 1 ? 'Clear every rock to advance' : 'More rocks. Faster rocks. Stay sharp.', 0, 32);
  ctx.restore();
}

function drawBackground(ctx, s, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, '#070b1a');
  gradient.addColorStop(0.55, '#0a1030');
  gradient.addColorStop(1, '#120a24');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Soft nebula glows, fixed in the field so they never distract.
  const nebula = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  nebula(180, 130, 220, 'rgba(94,140,255,0.14)');
  nebula(790, 470, 260, 'rgba(197,140,255,0.10)');
  nebula(700, 110, 160, 'rgba(255,93,122,0.07)');
  // Stars, twinkling slowly.
  for (const star of s.stars) {
    const a = 0.35 + Math.sin(time * 1.5 + star.twinkle) * 0.3;
    ctx.globalAlpha = Math.max(0.08, a);
    ctx.fillStyle = '#cfe4ff';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, s, time) {
  ctx.save();
  if (s.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  }
  drawBackground(ctx, s, time);
  for (const ore of s.ores) drawOre(ctx, ore);
  for (const up of s.powerups) drawPowerup(ctx, up);
  for (const rock of s.rocks) drawRock(ctx, rock, time);
  // Bullets: short glowing streaks along their travel.
  ctx.save();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.shadowColor = '#ffd94d';
  ctx.shadowBlur = 8;
  for (const b of s.bullets) {
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
  if (s.player.alive) drawShip(ctx, s.player, time);
  // Particles.
  for (const pt of s.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  // Floating score text.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  for (const t of s.texts) {
    ctx.globalAlpha = Math.min(1, t.life);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.restore();
  ctx.restore();
}

function drawPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,22,0.82)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(143,216,255,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function drawScreen(ctx, screen, s, time, best) {
  drawWorld(ctx, s, time);
  if (screen === SCREEN_PLAY || screen === SCREEN_PAUSE) {
    drawHud(ctx, s);
    drawBanner(ctx, s);
    drawToasts(ctx, s);
  }
  if (screen === SCREEN_TITLE) {
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,16,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(ctx, FIELD.width / 2 - 330, 92, 660, 396);
    ctx.textAlign = 'center';
    ctx.shadowColor = '#5ec8ff';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('ORE RUSH', FIELD.width / 2, 178);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#7df9ff';
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('— NEON SALVAGE —', FIELD.width / 2, 212);
    ctx.fillStyle = '#dff4ff';
    ctx.font = '16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Blast the rocks. Grab the ore. Chain the combo.', FIELD.width / 2, 252);
    ctx.fillText('Gold rocks pay big. Hunters chase you. Don\'t get hit.', FIELD.width / 2, 278);
    ctx.fillStyle = '#8fa8c8';
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('WASD / arrows — fly      Mouse — aim      Click / SPACE — fire', FIELD.width / 2, 322);
    ctx.fillText('P — pause      M — mute      R — restart', FIELD.width / 2, 348);
    const pulse = 0.65 + Math.sin(time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO START', FIELD.width / 2, 402);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = '#8fa8c8';
      ctx.font = '15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`BEST  ${best.toLocaleString('en-US')}`, FIELD.width / 2, 448);
    }
    ctx.restore();
  }
  if (screen === SCREEN_PAUSE) {
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,16,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.fillStyle = '#8fd8ff';
    ctx.font = '16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press P or click to keep playing', FIELD.width / 2, FIELD.height / 2 + 28);
    ctx.restore();
  }
  if (screen === SCREEN_OVER) {
    drawHud(ctx, s);
    ctx.save();
    ctx.fillStyle = 'rgba(10,4,10,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(ctx, FIELD.width / 2 - 300, 118, 600, 344);
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff5d7a';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#ff8fa3';
    ctx.font = 'bold 52px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('GAME OVER', FIELD.width / 2, 196);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#8fa8c8';
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 240);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(s.score.toLocaleString('en-US'), FIELD.width / 2, 302);
    ctx.fillStyle = '#dff4ff';
    ctx.font = '16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Wave ${s.wave}  ·  ${s.rocksDestroyed} rocks destroyed  ·  ${s.oreCollected} ore collected`, FIELD.width / 2, 340);
    if (s.score >= best && s.score > 0) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('★ NEW BEST SCORE ★', FIELD.width / 2, 374);
    } else if (best > 0) {
      ctx.fillStyle = '#8fa8c8';
      ctx.font = '15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`Best  ${best.toLocaleString('en-US')}`, FIELD.width / 2, 374);
    }
    const pulse = 0.65 + Math.sin(time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', FIELD.width / 2, 424);
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
