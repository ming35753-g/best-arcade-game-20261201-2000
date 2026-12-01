// Keyboard + mouse + touch input for ORE RUSH.
// The game loop asks this class for one control frame per step:
//   { thrustX, thrustY, aimX, aimY, firing }
// plus edge-triggered actions (start / pause / restart / mute) that the
// main loop consumes once. All coordinates are in logical game pixels
// (1280x800); the canvas transform from screen pixels is handled here.

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: canvas.width / 2, y: canvas.height / 2 - 120, down: false };
    // Touch: one finger steers (drag relative to the ship), a second
    // finger — or a tap on the right side — fires.
    this.touch = { active: false, id: -1, x: 0, y: 0, fireId: -1 };
    this.pressedQueue = [];
    this._bind();
  }

  _bind() {
    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys.add(e.code);
        if (["Enter", "KeyP", "KeyR", "KeyM", "Space"].includes(e.code)) {
          this.pressedQueue.push(e.code);
        }
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.mouse.down = false;
    });

    this.canvas.addEventListener("mousemove", (e) => {
      const p = this._toGame(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    this.canvas.addEventListener("mousedown", (e) => {
      const p = this._toGame(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      this.pressedQueue.push("MouseClick");
    });
    window.addEventListener("mouseup", () => {
      this.mouse.down = false;
    });
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    // Touch controls: drag anywhere to thrust toward the finger, tap with
    // a second finger (or hold a second touch) to fire at that point.
    this.canvas.addEventListener(
      "touchstart",
      (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          const p = this._toGame(t.clientX, t.clientY);
          if (this.touch.id === -1) {
            this.touch.id = t.identifier;
            this.touch.active = true;
            this.touch.x = p.x;
            this.touch.y = p.y;
          } else if (this.touch.fireId === -1) {
            this.touch.fireId = t.identifier;
            this.mouse.x = p.x;
            this.mouse.y = p.y;
            this.mouse.down = true;
          }
        }
        this.pressedQueue.push("TouchTap");
      },
      { passive: false },
    );
    this.canvas.addEventListener(
      "touchmove",
      (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          const p = this._toGame(t.clientX, t.clientY);
          if (t.identifier === this.touch.id) {
            this.touch.x = p.x;
            this.touch.y = p.y;
          } else if (t.identifier === this.touch.fireId) {
            this.mouse.x = p.x;
            this.mouse.y = p.y;
          }
        }
      },
      { passive: false },
    );
    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.id) {
          this.touch.id = -1;
          this.touch.active = false;
        }
        if (t.identifier === this.touch.fireId) {
          this.touch.fireId = -1;
          this.mouse.down = false;
        }
      }
    };
    this.canvas.addEventListener("touchend", endTouch);
    this.canvas.addEventListener("touchcancel", endTouch);
  }

  // Convert a client (screen) point into logical game coordinates.
  _toGame(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  // Was this action key pressed since the last consume? (edge trigger)
  consume(action) {
    const i = this.pressedQueue.indexOf(action);
    if (i === -1) return false;
    this.pressedQueue.splice(i, 1);
    return true;
  }

  // Drain all queued actions (used when changing screens).
  clearQueue() {
    this.pressedQueue.length = 0;
  }

  // One control frame for the simulation. `ship` is the player state, used
  // only to turn a touch drag into a thrust direction.
  read(ship) {
    let tx = 0;
    let ty = 0;
    for (const code of this.keys) {
      const d = MOVE_KEYS[code];
      if (d) {
        tx += d[0];
        ty += d[1];
      }
    }
    if (this.touch.active && ship) {
      const dx = this.touch.x - ship.x;
      const dy = this.touch.y - ship.y;
      const len = Math.hypot(dx, dy);
      if (len > 24) {
        tx += dx / len;
        ty += dy / len;
      }
    }
    const mag = Math.hypot(tx, ty);
    if (mag > 1) {
      tx /= mag;
      ty /= mag;
    }
    return {
      thrustX: tx,
      thrustY: ty,
      aimX: this.mouse.x,
      aimY: this.mouse.y,
      firing: this.mouse.down || this.keys.has("Space"),
    };
  }
}
