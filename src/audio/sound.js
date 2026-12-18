class SoundManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, endFreq, duration, type = 'square', volume = 0.12) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playClick() {
    this._tone(520, 780, 0.06, 'triangle', 0.1);
  }

  playShoot(isSuper = false) {
    if (isSuper) {
      this._tone(420, 90, 0.28, 'sawtooth', 0.18);
      this._tone(840, 220, 0.22, 'square', 0.12);
    } else {
      this._tone(340, 120, 0.1, 'square', 0.09);
    }
  }

  playHit() {
    this._tone(200, 90, 0.07, 'triangle', 0.09);
  }

  playSuperReady() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    setTimeout(() => this._tone(523, 523, 0.09, 'triangle', 0.14), 0);
    setTimeout(() => this._tone(659, 659, 0.09, 'triangle', 0.14), 70);
    setTimeout(() => this._tone(1046, 1046, 0.2, 'triangle', 0.16), 140);
  }

  playGadget() {
    this._tone(580, 1120, 0.12, 'sine', 0.14);
  }

  playHypercharge() {
    this._tone(220, 880, 0.3, 'sawtooth', 0.18);
    setTimeout(() => this._tone(660, 1320, 0.26, 'triangle', 0.16), 120);
  }

  playPin() {
    this._tone(680, 960, 0.08, 'sine', 0.11);
  }

  playStarrTap(tierIndex = 0) {
    const base = 360 + tierIndex * 90;
    this._tone(base, base * 1.18, 0.1, 'triangle', 0.14);
  }

  playStarrUpgrade(tierIndex = 1) {
    const freqs = [440, 554, 659, 880, 1175];
    const f = freqs[Math.min(freqs.length - 1, tierIndex)];
    this._tone(f * 0.85, f, 0.14, 'triangle', 0.16);
    setTimeout(() => this._tone(f, f * 1.5, 0.22, 'sine', 0.16), 90);
  }

  playStarrOpen(tierIndex = 0) {
    const notes = tierIndex >= 3 ? [523, 659, 784, 1046, 1318] : [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      setTimeout(() => this._tone(n, n * 1.03, 0.2, 'triangle', 0.16), idx * 80);
    });
  }

  playGemPickup() {
    this._tone(660, 1180, 0.12, 'sine', 0.14);
  }

  playCubePickup() {
    this._tone(440, 880, 0.14, 'triangle', 0.14);
  }

  playKill() {
    this._tone(300, 70, 0.24, 'sawtooth', 0.16);
  }

  playGoal() {
    this._tone(392, 523, 0.16, 'sawtooth', 0.15);
    setTimeout(() => this._tone(523, 784, 0.28, 'sawtooth', 0.16), 150);
  }

  playVictory() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      setTimeout(() => this._tone(n, n * 1.02, 0.18, 'triangle', 0.15), idx * 110);
    });
  }

  playDefeat() {
    const notes = [392, 349, 311, 261];
    notes.forEach((n, idx) => {
      setTimeout(() => this._tone(n, n * 0.96, 0.22, 'sawtooth', 0.12), idx * 140);
    });
  }

  handleEngineEvents(events) {
    for (const ev of events) {
      if (ev.type === 'shoot' && ev.isPlayer) this.playShoot(ev.isSuper);
      else if (ev.type === 'super' && ev.isPlayer) this.playShoot(true);
      else if (ev.type === 'hit') this.playHit();
      else if (ev.type === 'super_ready') this.playSuperReady();
      else if (ev.type === 'hyper_ready') this.playHypercharge();
      else if (ev.type === 'hypercharge' && ev.isPlayer) this.playHypercharge();
      else if (ev.type === 'gadget' && ev.isPlayer) this.playGadget();
      else if (ev.type === 'pin') this.playPin();
      else if (ev.type === 'gem_pickup' && ev.isPlayer) this.playGemPickup();
      else if (ev.type === 'cube_pickup' && ev.isPlayer) this.playCubePickup();
      else if (ev.type === 'kill' && (ev.isPlayerKiller || ev.isPlayerVictim)) this.playKill();
      else if (ev.type === 'goal') this.playGoal();
      else if (ev.type === 'explosion' && ev.isPlayer) this.playKill();
    }
  }
}

export const sound = new SoundManager();
