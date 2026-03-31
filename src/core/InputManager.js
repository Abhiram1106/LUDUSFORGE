export class InputManager {
  constructor(target = window) {
    this.target = target;
    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();

    this.onKeyDown = (event) => {
      const code = event.code;
      if (!this.keysDown.has(code)) {
        this.keysPressed.add(code);
      }
      this.keysDown.add(code);

      if (
        [
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "Space",
          "Tab",
          "KeyC",
          "Digit1",
          "Digit2",
          "Digit3",
          "Digit4",
          "F1",
          "F2",
          "F3",
          "F4",
          "F5"
        ].includes(code)
      ) {
        event.preventDefault();
      }
    };

    this.onKeyUp = (event) => {
      const code = event.code;
      this.keysDown.delete(code);
      this.keysReleased.add(code);
    };

    this.target.addEventListener("keydown", this.onKeyDown, { passive: false });
    this.target.addEventListener("keyup", this.onKeyUp);
  }

  isDown(code) {
    return this.keysDown.has(code);
  }

  isPressed(code) {
    return this.keysPressed.has(code);
  }

  isReleased(code) {
    return this.keysReleased.has(code);
  }

  getAxis(negativeCodes, positiveCodes) {
    let value = 0;
    for (const key of negativeCodes) {
      if (this.isDown(key)) {
        value -= 1;
      }
    }
    for (const key of positiveCodes) {
      if (this.isDown(key)) {
        value += 1;
      }
    }
    return Math.max(-1, Math.min(1, value));
  }

  endFrame() {
    this.keysPressed.clear();
    this.keysReleased.clear();
  }

  dispose() {
    this.target.removeEventListener("keydown", this.onKeyDown);
    this.target.removeEventListener("keyup", this.onKeyUp);
  }
}
