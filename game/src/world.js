// ORE RUSH world: the whole simulation, no DOM and no rendering. One step
// advances the ship, bullets, rocks, ore, power-ups, particles and waves by
// `dt` seconds from a control object { moveX, moveY, aimX, aimY, firing },
// and returns the events that frame produced (the main loop turns them
// into sounds and toasts). Every random choice comes from the world's own
// seeded generator, so the same seed with the same controls always plays
// the same game.
import {
  FIELD, PLAYER, ROCK, GOLD, HUNTER, ORE, POWERUP, WAVE, SCORE, JUICE,
} from './config.js';
import { makeRandom, range, pick, angle } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_WAVE_CLEAR = 2;

const ROCK_SIZES = ['large', 'medium', 'small'];
const POWERUP_KINDS = ['spread', 'shield', 'magnet'];

function rockSpeed(random, kind, wave) {
  const base = kind === 'gold' ? GOLD.speed : kind === 'hunter' ? HUNTER.speed : ROCK[kind].speed;
  return base + WAVE.speedBonusPerWave * (wave - 1) + range(random, -10, 10);
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.random = makeRandom(this.seed);
    const cx = FIELD.width / 2;
    const cy = FIELD.height / 2;
    this.state = {
      score: 0,
      best: 0,
      lives: PLAYER.startLives,
      wave: 1,
      combo: 0,
      comboTimer: 0,
      oreCollected: 0,
      rocksDestroyed: 0,
      nextExtraLife: SCORE.extraLifeAt,
      waveState: 'banner', // 'banner' | 'fighting' | 'clear'
      waveTimer: WAVE.bannerSeconds,
      time: 0,
      shake: 0,
      over: false,
      player: {
        x: cx, y: cy, vx: 0, vy: 0, aim: -Math.PI / 2,
        radius: PLAYER.radius,
        cooldown: 0, invulnerable: 0, shield: 0, spread: 0, magnet: 0,
        alive: true,
      },
      bullets: [],
      rocks: [],
      ores: [],
      powerups: [],
      particles: [],
      texts: [],
      toasts: [],
      stars: [],
    };
    for (let i = 0; i < 90; i += 1) {
      this.state.stars.push({
        x: this.random() * FIELD.width,
        y: this.random() * FIELD.height,
        size: range(this.random, 0.6, 2.2),
        twinkle: range(this.random, 0, Math.PI * 2),
      });
    }
    this.spawnWaveRocks();
    this.pushToast('WASD / arrows to fly — mouse to aim, click or SPACE to fire');
    this.pushToast('Blast rocks, grab the ore, build a combo');
  }

  pushToast(text) {
    this.state.toasts.push({ text, life: 4.5 });
  }

  addText(x, y, text, color) {
    this.state.texts.push({ x, y, text, color, life: 1.1 });
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = angle(this.random);
      const v = range(this.random, speed * 0.3, speed);
      this.state.particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: range(this.random, 0.35, 0.8), maxLife: 0.8,
        size: range(this.random, 1.5, 3.5), color,
      });
    }
  }

  spawnRock(kind, x, y, vx, vy) {
    const spec = kind === 'gold' ? GOLD : kind === 'hunter' ? HUNTER : ROCK[kind];
    const points = [];
    const count = 9 + Math.floor(this.random() * 3);
    for (let i = 0; i < count; i += 1) points.push(range(this.random, 0.72, 1.15));
    this.state.rocks.push({
      kind, x, y, vx, vy,
      radius: spec.radius, hp: spec.hp, ore: spec.ore, score: spec.score,
      rotation: angle(this.random),
      spin: range(this.random, -1.2, 1.2),
      points,
      flash: 0,
    });
  }

  /** Open a wave: rocks drift in from the edges, away from the ship. */
  spawnWaveRocks() {
    const wave = this.state.wave;
    const total = WAVE.baseRocks + WAVE.rocksPerWave * (wave - 1);
    const player = this.state.player;
    for (let i = 0; i < total; i += 1) {
      let x;
      let y;
      let tries = 0;
      do {
        const edge = Math.floor(this.random() * 4);
        if (edge === 0) { x = -40; y = this.random() * FIELD.height; }
        else if (edge === 1) { x = FIELD.width + 40; y = this.random() * FIELD.height; }
        else if (edge === 2) { x = this.random() * FIELD.width; y = -40; }
        else { x = this.random() * FIELD.width; y = FIELD.height + 40; }
        tries += 1;
      } while (tries < 8 && Math.hypot(x - player.x, y - player.y) < 220);
      const kind = this.random() < GOLD.chance && wave >= 2 ? 'gold' : 'large';
      const toward = Math.atan2(player.y - y, player.x - x) + range(this.random, -0.5, 0.5);
      const speed = rockSpeed(this.random, kind, wave);
      this.spawnRock(kind, x, y, Math.cos(toward) * speed, Math.sin(toward) * speed);
    }
    const hunters = wave >= WAVE.huntersFromWave ? Math.min(3, wave - 2) : 0;
    for (let i = 0; i < hunters; i += 1) {
      const a = angle(this.random);
      this.spawnRock('hunter', FIELD.width / 2 + Math.cos(a) * 420, FIELD.height / 2 + Math.sin(a) * 280, 0, 0);
    }
  }

  dropOre(x, y, count, gold) {
    for (let i = 0; i < count; i += 1) {
      const a = angle(this.random);
      const v = range(this.random, 30, 90);
      this.state.ores.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        radius: ORE.radius, life: ORE.lifeSeconds, gold,
        spin: range(this.random, -3, 3), rotation: angle(this.random),
      });
    }
  }

  maybeDropPowerup(x, y) {
    if (this.random() >= POWERUP.dropChance) return;
    this.state.powerups.push({
      kind: pick(this.random, POWERUP_KINDS),
      x, y, vx: range(this.random, -20, 20), vy: range(this.random, -20, 20),
      radius: 13, life: POWERUP.lifeSeconds, pulse: 0,
    });
  }

  breakRock(rock, index, events) {
    const s = this.state;
    s.rocks.splice(index, 1);
    s.rocksDestroyed += 1;
    s.score += rock.score;
    s.shake = Math.max(s.shake, JUICE.shakeOnBreak);
    const color = rock.kind === 'gold' ? '#ffd94d' : rock.kind === 'hunter' ? '#ff5d7a' : '#8fd8ff';
    this.burst(rock.x, rock.y, color, JUICE.particlesOnBreak, 170);
    this.addText(rock.x, rock.y - rock.radius - 6, `+${rock.score}`, '#eaf6ff');
    this.dropOre(rock.x, rock.y, rock.ore, rock.kind === 'gold');
    this.maybeDropPowerup(rock.x, rock.y);
    events.push({ type: 'break', size: rock.kind });
    if (rock.kind === 'large') {
      for (let i = 0; i < 2; i += 1) {
        const a = angle(this.random);
        const speed = rockSpeed(this.random, 'medium', s.wave);
        this.spawnRock('medium', rock.x, rock.y, Math.cos(a) * speed, Math.sin(a) * speed);
      }
    } else if (rock.kind === 'medium') {
      for (let i = 0; i < 2; i += 1) {
        const a = angle(this.random);
        const speed = rockSpeed(this.random, 'small', s.wave);
        this.spawnRock('small', rock.x, rock.y, Math.cos(a) * speed, Math.sin(a) * speed);
      }
    }
  }

  damagePlayer(events) {
    const s = this.state;
    const p = s.player;
    if (p.invulnerable > 0 || !p.alive) return;
    if (p.shield > 0) {
      p.shield = 0;
      p.invulnerable = 1.2;
      s.shake = Math.max(s.shake, JUICE.shakeOnHit);
      this.burst(p.x, p.y, '#7df9ff', 18, 220);
      this.addText(p.x, p.y - 30, 'SHIELD SAVED YOU', '#7df9ff');
      events.push({ type: 'shield' });
      return;
    }
    s.lives -= 1;
    s.combo = 0;
    s.comboTimer = 0;
    s.shake = Math.max(s.shake, JUICE.shakeOnHit);
    this.burst(p.x, p.y, '#ff6b81', JUICE.particlesOnHit, 260);
    events.push({ type: 'hit' });
    if (s.lives <= 0) {
      p.alive = false;
      s.over = true;
      s.best = Math.max(s.best, s.score);
      events.push({ type: 'over' });
    } else {
      p.invulnerable = PLAYER.invulnerableSeconds;
    }
  }

  step(dt, control) {
    const s = this.state;
    const events = [];
    s.time += dt;
    s.shake = Math.max(0, s.shake - JUICE.shakeDecay * dt);
    const p = s.player;

    // The wave banner counts down, then the fight is on.
    if (s.waveState === 'banner') {
      s.waveTimer -= dt;
      if (s.waveTimer <= 0) s.waveState = 'fighting';
    }

    // Combo clock: let it lapse and the multiplier falls back to x1.
    if (s.comboTimer > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) s.combo = 0;
    }

    if (p.alive && !s.over) {
      // Thrust with drag: the ship glides, it never stops dead.
      p.vx += control.moveX * PLAYER.accel * dt;
      p.vy += control.moveY * PLAYER.accel * dt;
      const drag = Math.max(0, 1 - PLAYER.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > PLAYER.maxSpeed) {
        p.vx = (p.vx / speed) * PLAYER.maxSpeed;
        p.vy = (p.vy / speed) * PLAYER.maxSpeed;
      }
      p.x = Math.min(FIELD.width - p.radius, Math.max(p.radius, p.x + p.vx * dt));
      p.y = Math.min(FIELD.height - p.radius, Math.max(p.radius, p.y + p.vy * dt));
      p.aim = Math.atan2(control.aimY - p.y, control.aimX - p.x);
      p.cooldown -= dt;
      p.invulnerable = Math.max(0, p.invulnerable - dt);
      p.shield = Math.max(0, p.shield - dt);
      p.spread = Math.max(0, p.spread - dt);
      p.magnet = Math.max(0, p.magnet - dt);
      if (speed > 60 && this.random() < 0.6) {
        s.particles.push({
          x: p.x - Math.cos(p.aim) * 14, y: p.y - Math.sin(p.aim) * 14,
          vx: -p.vx * 0.2 + range(this.random, -20, 20),
          vy: -p.vy * 0.2 + range(this.random, -20, 20),
          life: 0.3, maxLife: 0.3, size: 2.5,
          color: p.spread > 0 ? '#ffb347' : '#5ec8ff',
        });
      }
      if (control.firing && p.cooldown <= 0) {
        p.cooldown = PLAYER.fireCooldown;
        const angles = p.spread > 0 ? [-0.22, 0, 0.22] : [0];
        for (const offset of angles) {
          const a = p.aim + offset;
          s.bullets.push({
            x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
            vx: Math.cos(a) * PLAYER.bulletSpeed + p.vx * 0.4,
            vy: Math.sin(a) * PLAYER.bulletSpeed + p.vy * 0.4,
            life: 0.9, radius: 4,
          });
        }
        events.push({ type: 'shoot' });
      }
    }

    // Bullets fly straight and die off-field.
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        s.bullets.splice(i, 1);
      }
    }

    // Rocks drift, spin and wrap around the field edges; hunters steer
    // toward the ship.
    for (const rock of s.rocks) {
      if (rock.kind === 'hunter' && p.alive) {
        const a = Math.atan2(p.y - rock.y, p.x - rock.x);
        rock.vx += Math.cos(a) * HUNTER.steer * dt;
        rock.vy += Math.sin(a) * HUNTER.steer * dt;
        const sp = Math.hypot(rock.vx, rock.vy);
        const cap = HUNTER.speed + WAVE.speedBonusPerWave * (s.wave - 1) + 30;
        if (sp > cap) {
          rock.vx = (rock.vx / sp) * cap;
          rock.vy = (rock.vy / sp) * cap;
        }
      }
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rotation += rock.spin * dt;
      rock.flash = Math.max(0, rock.flash - dt * 6);
      const m = rock.radius + 10;
      if (rock.x < -m) rock.x = FIELD.width + m;
      else if (rock.x > FIELD.width + m) rock.x = -m;
      if (rock.y < -m) rock.y = FIELD.height + m;
      else if (rock.y > FIELD.height + m) rock.y = -m;
    }

    // Bullets vs rocks: a hit chips hp, flashes the rock, breaks it at 0.
    for (let bi = s.bullets.length - 1; bi >= 0; bi -= 1) {
      const b = s.bullets[bi];
      let spent = false;
      for (let ri = s.rocks.length - 1; ri >= 0; ri -= 1) {
        const rock = s.rocks[ri];
        const dx = b.x - rock.x;
        const dy = b.y - rock.y;
        const r = rock.radius + b.radius;
        if (dx * dx + dy * dy < r * r) {
          spent = true;
          rock.hp -= 1;
          rock.flash = 1;
          this.burst(b.x, b.y, '#cfe9ff', 3, 90);
          if (rock.hp <= 0) this.breakRock(rock, ri, events);
          break;
        }
      }
      if (spent) s.bullets.splice(bi, 1);
    }

    // Rocks vs the ship.
    if (p.alive && !s.over) {
      for (let ri = s.rocks.length - 1; ri >= 0; ri -= 1) {
        const rock = s.rocks[ri];
        const dx = p.x - rock.x;
        const dy = p.y - rock.y;
        const r = rock.radius + p.radius - 3;
        if (dx * dx + dy * dy < r * r) {
          // The rock shatters too: a crash costs a life but clears the threat.
          this.breakRock(rock, ri, events);
          this.damagePlayer(events);
          if (!p.alive) break;
        }
      }
    }

    // Ore drifts, fades, and flies to the ship when close (or with a magnet).
    for (let i = s.ores.length - 1; i >= 0; i -= 1) {
      const ore = s.ores[i];
      ore.life -= dt;
      ore.rotation += ore.spin * dt;
      const dx = p.x - ore.x;
      const dy = p.y - ore.y;
      const dist = Math.hypot(dx, dy) || 1;
      const attract = p.magnet > 0 ? 520 : (dist < ORE.magnetRadius ? 340 : 0);
      if (attract > 0 && p.alive) {
        ore.vx += (dx / dist) * attract * dt * 3;
        ore.vy += (dy / dist) * attract * dt * 3;
      }
      ore.vx *= Math.max(0, 1 - 1.6 * dt);
      ore.vy *= Math.max(0, 1 - 1.6 * dt);
      ore.x += ore.vx * dt;
      ore.y += ore.vy * dt;
      if (ore.life <= 0) {
        s.ores.splice(i, 1);
        continue;
      }
      if (p.alive && dist < p.radius + ore.radius + 4) {
        s.ores.splice(i, 1);
        s.combo = Math.min(ORE.maxCombo, s.combo + 1);
        s.comboTimer = ORE.comboWindow;
        const value = ORE.value * (ore.gold ? 4 : 1) * s.combo;
        s.score += value;
        s.oreCollected += 1;
        this.addText(ore.x, ore.y - 10, `+${value}`, ore.gold ? '#ffd94d' : '#7df9ff');
        this.burst(ore.x, ore.y, ore.gold ? '#ffd94d' : '#7df9ff', 5, 110);
        events.push({ type: 'pickup', combo: s.combo });
        if (s.score >= s.nextExtraLife) {
          s.nextExtraLife += SCORE.extraLifeAt;
          if (s.lives < SCORE.maxLives) {
            s.lives += 1;
            this.addText(p.x, p.y - 34, 'EXTRA LIFE!', '#8dff9e');
            events.push({ type: 'extraLife' });
          }
        }
      }
    }

    // Power-ups drift and are collected on touch.
    for (let i = s.powerups.length - 1; i >= 0; i -= 1) {
      const up = s.powerups[i];
      up.life -= dt;
      up.pulse += dt;
      up.x += up.vx * dt;
      up.y += up.vy * dt;
      if (up.x < 14 || up.x > FIELD.width - 14) up.vx *= -1;
      if (up.y < 14 || up.y > FIELD.height - 14) up.vy *= -1;
      if (up.life <= 0) {
        s.powerups.splice(i, 1);
        continue;
      }
      if (p.alive && Math.hypot(p.x - up.x, p.y - up.y) < p.radius + up.radius + 4) {
        s.powerups.splice(i, 1);
        if (up.kind === 'spread') {
          p.spread = POWERUP.spreadSeconds;
          this.addText(p.x, p.y - 30, 'SPREAD SHOT!', '#ffb347');
        } else if (up.kind === 'shield') {
          p.shield = POWERUP.shieldSeconds;
          this.addText(p.x, p.y - 30, 'SHIELD UP!', '#7df9ff');
        } else {
          p.magnet = POWERUP.magnetSeconds;
          this.addText(p.x, p.y - 30, 'ORE MAGNET!', '#c58cff');
        }
        events.push({ type: 'powerup' });
      }
    }

    // Particles and floating texts age out.
    for (let i = s.particles.length - 1; i >= 0; i -= 1) {
      const pt = s.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.max(0, 1 - 2 * dt);
      pt.vy *= Math.max(0, 1 - 2 * dt);
      if (pt.life <= 0) s.particles.splice(i, 1);
    }
    for (let i = s.texts.length - 1; i >= 0; i -= 1) {
      const t = s.texts[i];
      t.life -= dt;
      t.y -= 26 * dt;
      if (t.life <= 0) s.texts.splice(i, 1);
    }
    for (let i = s.toasts.length - 1; i >= 0; i -= 1) {
      s.toasts[i].life -= dt;
      if (s.toasts[i].life <= 0) s.toasts.splice(i, 1);
    }

    // Clearing the last rock ends the wave: bonus, banner, next wave.
    if (s.waveState === 'fighting' && s.rocks.length === 0 && !s.over) {
      const bonus = WAVE.clearBonusPerWave * s.wave;
      s.score += bonus;
      s.wave += 1;
      s.waveState = 'banner';
      s.waveTimer = WAVE.bannerSeconds;
      this.addText(FIELD.width / 2, FIELD.height / 2 - 40, `WAVE BONUS +${bonus}`, '#8dff9e');
      events.push({ type: 'waveClear', wave: s.wave });
      this.spawnWaveRocks();
    }
    if (s.waveState === 'banner' && s.rocks.length === 0 && !s.over) {
      // A banner with no rocks still needs rocks: they were spawned in
      // reset, but this guards a wave cleared during the banner itself.
      this.spawnWaveRocks();
    }

    let flags = 0;
    if (s.over) flags |= EVENT_OVER;
    if (events.some((e) => e.type === 'waveClear')) flags |= EVENT_WAVE_CLEAR;
    return { flags, events };
  }
}
