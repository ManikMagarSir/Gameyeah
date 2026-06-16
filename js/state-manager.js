export class StateManager {
  constructor() {
    this.states = {};
    this.currentState = null;
    this.currentStateName = null;
  }

  add(name, stateObj) {
    this.states[name] = stateObj;
  }

  start(name) {
    if (this.currentState) {
      this.currentState.exit();
    }
    this.currentStateName = name;
    this.currentState = this.states[name];
    this.currentState.enter();
  }

  transition(name) {
    if (this.currentState) {
      this.currentState.exit();
    }
    this.currentStateName = name;
    this.currentState = this.states[name];
    this.currentState.enter();
  }

  update(dt) {
    if (this.currentState) {
      this.currentState.update(dt);
    }
  }

  render(ctx) {
    if (this.currentState) {
      this.currentState.render(ctx);
    }
  }
}
