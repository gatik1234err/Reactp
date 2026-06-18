class CoordinateTracker {
  constructor(onChange) {
    this.onChange = onChange;
    this.rafId = null;
    this.lastState = null;
    this.running = false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this._tick();
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _tick() {
    if (!this.running) return;
    const state = {
      screenX: window.screenX,
      screenY: window.screenY,
      outerWidth: window.outerWidth,
      outerHeight: window.outerHeight,
    };

    if (
      !this.lastState ||
      state.screenX !== this.lastState.screenX ||
      state.screenY !== this.lastState.screenY ||
      state.outerWidth !== this.lastState.outerWidth ||
      state.outerHeight !== this.lastState.outerHeight
    ) {
      this.lastState = state;
      this.onChange(state);
    }

    this.rafId = requestAnimationFrame(() => this._tick());
  }
}

export default CoordinateTracker;
