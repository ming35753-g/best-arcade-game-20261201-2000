// Keyboard, mouse and touch input, reduced to one control object per frame:
//   { moveX, moveY, aimX, aimY, firing }
// move is a -1..1 thrust direction, aim is a point in field coordinates the
// ship shoots toward, firing is whether the trigger is held down. The world
// never touches the DOM, so the autopilot behind ?shot= can drive the same
// control shape without a keyboard.
import { FIELD } from './config.js';

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = FIELD.width / 2;
    this.mouseY = FIELD.height / 2 - 120;
    this.mouseDown = false;
    // One-shot actions, consumed by the main loop: pressed since last frame.
    this.pressed = new Set();
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    window.addEventListener('keydown', (event) => {
      if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });
    canvas.addEventListener('mousemove', (event) => this.trackMouse(event));
    canvas.addEventListener('mousedown', (event) => {
      this.trackMouse(event);
      this.mouseDown = true;
      if (!event.repeat) this.pressed.add('MouseClick');
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    // Touch: drag to fly; the ship fires at what it faces while touching.
    canvas.addEventListener('touchstart', (event) => {
      event.preventDefault();
      this.trackTouch(event);
      this.mouseDown = true;
      this.pressed.add('MouseClick');
    }, { passive: false });
    canvas.addEventListener('touchmove', (event) => {
      event.preventDefault();
      this.trackTouch(event);
    }, { passive: false });
    canvas.addEventListener('touchend', () => {
      this.mouseDown = false;
    });
  }

  /** Tell input how the canvas maps to the logical field (set on resize). */
  setTransform(scale, offsetX, offsetY) {
    this.scale = scale;
    this.offsetX = offsetX;
    this.offsetY = offsetY;
  }

  trackMouse(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = (event.clientX - rect.left - this.offsetX) / this.scale;
    this.mouseY = (event.clientY - rect.top - this.offsetY) / this.scale;
  }

  trackTouch(event) {
    const touch = event.touches[0];
    if (!touch) return;
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = (touch.clientX - rect.left - this.offsetX) / this.scale;
    this.mouseY = (touch.clientY - rect.top - this.offsetY) / this.scale;
  }

  /** True once, for the frame right after the key or click went down. */
  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** The control object for this frame. */
  control() {
    let moveX = 0;
    let moveY = 0;
    for (const code of this.keys) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        moveX += dir[0];
        moveY += dir[1];
      }
    }
    const length = Math.hypot(moveX, moveY);
    if (length > 1) {
      moveX /= length;
      moveY /= length;
    }
    return {
      moveX,
      moveY,
      aimX: this.mouseX,
      aimY: this.mouseY,
      firing: this.mouseDown || this.keys.has('Space'),
    };
  }

  /** Clear the one-shot presses at the end of each frame. */
  endFrame() {
    this.pressed.clear();
  }
}
