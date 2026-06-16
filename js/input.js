export class Input {
  constructor() {
    this._keys = {};
    this._justPressed = {};

    window.addEventListener('keydown', (e) => {
      const key = e.key;
      if (!this._keys[key]) {
        this._justPressed[key] = true;
      }
      this._keys[key] = true;

      const gameKeys = ['a', 'd', 'w', 's', 'j', 'k', 'l', 'A', 'D', 'W', 'S', 'J', 'K', 'L',
        '4', '6', '8', '5', '1', '2', '3', 'Enter', 'Escape'];
      if (gameKeys.includes(key)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      const key = e.key;
      this._keys[key] = false;

      const gameKeys = ['a', 'd', 'w', 's', 'j', 'k', 'l', 'A', 'D', 'W', 'S', 'J', 'K', 'L',
        '4', '6', '8', '5', '1', '2', '3', 'Enter', 'Escape'];
      if (gameKeys.includes(key)) {
        e.preventDefault();
      }
    });
  }

  endFrame() {
    this._justPressed = {};
  }

  isDown(key) {
    return !!this._keys[key];
  }

  justPressed(key) {
    return !!this._justPressed[key];
  }

  get p1() {
    return {
      left: this.isDown('a') || this.isDown('A'),
      right: this.isDown('d') || this.isDown('D'),
      jump: this.justPressed('w') || this.justPressed('W'),
      block: this.isDown('s') || this.isDown('S'),
      attack: this.justPressed('j') || this.justPressed('J'),
      special: this.justPressed('k') || this.justPressed('K'),
      super: this.justPressed('l') || this.justPressed('L'),
      confirm: this.justPressed('j') || this.justPressed('J'),
    };
  }

  get p2() {
    return {
      left: this.isDown('4'),
      right: this.isDown('6'),
      jump: this.justPressed('8'),
      block: this.isDown('5'),
      attack: this.justPressed('1'),
      special: this.justPressed('2'),
      super: this.justPressed('3'),
      confirm: this.justPressed('1'),
    };
  }

  get menuConfirm() {
    return this.justPressed('Enter');
  }

  get menuBack() {
    return this.justPressed('Escape');
  }
}
