// Procedural Web Audio Engine — Train Rhythm, Ghostly Chimes & Tactile Tabletop SFX

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.inCombat = false;
    this.rhythmTimer = null;
    this.melodyTimer = null;
    this.stepIndex = 0;
    this.footstepFlip = false;
    this.trackNoiseBuffer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (!this.trackNoiseBuffer) {
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.045);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
      }
      this.trackNoiseBuffer = buffer;
    }
    if (!this.started) {
      this.started = true;
      this.startAmbience();
    }
  }

  toggleMute() {
    this.unlock();
    this.muted = !this.muted;
    return this.muted;
  }

  setCombatIntensity(active) {
    this.inCombat = active;
  }

  setTabSuspended(hidden) {
    if (!this.ctx) return;
    if (hidden) {
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (!this.muted && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  startAmbience() {
    // Subtle rhythmic train track clack: ta-tak ... ta-tak
    const tick = () => {
      if (this.ctx && !this.muted && this.ctx.state === 'running') {
        const pattern = [1.0, 0.72, 0, 0, 0.85, 0.62, 0, 0];
        const vel = pattern[this.stepIndex % pattern.length];
        if (vel > 0) {
          this.playTrackClack(vel * (this.inCombat ? 0.11 : 0.07));
        }
        this.stepIndex++;
      }
      const interval = this.inCombat ? 155 : 210;
      this.rhythmTimer = setTimeout(tick, interval);
    };
    tick();

    // Sparse haunting Art Deco music-box notes (D minor / harmonic minor)
    const scale = [293.66, 329.63, 349.23, 440.0, 466.16, 554.37, 587.33];
    const chimeLoop = () => {
      if (this.ctx && !this.muted && this.ctx.state === 'running') {
        const freq = scale[Math.floor(Math.random() * scale.length)];
        this.playGhostNote(freq, this.inCombat ? 0.032 : 0.045);
      }
      this.melodyTimer = setTimeout(chimeLoop, 2200 + Math.random() * 2600);
    };
    chimeLoop();
  }

  playTrackClack(volume = 0.08) {
    if (!this.trackNoiseBuffer) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.trackNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(140, t);
    filter.Q.setValueAtTime(2.4, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(t);
  }

  playGhostNote(freq, vol = 0.04) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0005, t + 2.1);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 2.2);
  }

  playPlace(size = 1) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const baseFreq = size === 3 ? 82 : size === 2 ? 112 : 148;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playSelect() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.05);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  playBell() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [1046.5, 1567.98, 2093.0].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14 / (idx + 1), t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 1.1 - idx * 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.15);
    });
  }

  playTicketPunch() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Crisp metallic click + crunch
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.09);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(900, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(t);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.08);
    og.gain.setValueAtTime(0.18, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(og);
    og.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playCoin() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [1318.5, 1975.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.055);
      gain.gain.setValueAtTime(0.11, t + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.3);
    });
  }

  playActivate(tag = 'Relíquia') {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const map = {
      Tempo: 660,
      Chama: 370,
      Miasma: 294,
      Armadura: 440,
      Oculto: 523,
      Relíquia: 587
    };
    const freq = map[tag] || 480;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = tag === 'Chama' ? 'sawtooth' : tag === 'Oculto' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t + 0.08);
    gain.gain.setValueAtTime(0.075, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playHit(heavy = false) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 115 : 165, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + (heavy ? 0.2 : 0.12));
    gain.gain.setValueAtTime(heavy ? 0.2 : 0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.22 : 0.13));
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playFreeze() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [1480, 1860].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.04);
      gain.gain.setValueAtTime(0.09, t + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + idx * 0.04);
      osc.stop(t + 0.3);
    });
  }

  playFanfare(win = true) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = win ? [440, 554.37, 659.25, 880] : [349.23, 329.63, 293.66, 220];
    notes.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.12);
      gain.gain.setValueAtTime(0.13, t + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.12 + 0.55);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + idx * 0.12);
      osc.stop(t + idx * 0.12 + 0.58);
    });
  }

  playFootstep(onCarpet = true) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.footstepFlip = !this.footstepFlip;
    const base = (onCarpet ? 78 : 112) * (this.footstepFlip ? 1.0 : 0.88);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.085);
    gain.gain.setValueAtTime(onCarpet ? 0.10 : 0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.10);
  }

  playDoorSlide(opening = true) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.36);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(opening ? 190 : 260, t);
    filter.frequency.linearRampToValueAtTime(opening ? 310 : 165, t + 0.34);
    filter.Q.setValueAtTime(3.2, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(t);

    // Subtle brass latch click at end of slide
    const click = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(opening ? 620 : 480, t + 0.28);
    cGain.gain.setValueAtTime(0.06, t + 0.28);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    click.connect(cGain);
    cGain.connect(this.ctx.destination);
    click.start(t + 0.28);
    click.stop(t + 0.35);
  }

  playKnock() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 0.14, 0.29].forEach((offset, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(155 - i * 10, t + offset);
      osc.frequency.exponentialRampToValueAtTime(58, t + offset + 0.07);
      gain.gain.setValueAtTime(0.16, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.09);
    });
  }

  playSafeDial() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.035);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  playSafeUnlock() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [180, 523.25, 659.25, 783.99].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.09);
      gain.gain.setValueAtTime(idx === 0 ? 0.15 : 0.11, t + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.09 + 0.42);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + idx * 0.09);
      osc.stop(t + idx * 0.09 + 0.45);
    });
  }

  playConductorSpeak() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;

    // Deep cosmic sub-harmonic resonance + eerie spectral harmonic minor shimmer
    const drone = this.ctx.createOscillator();
    const dFilter = this.ctx.createBiquadFilter();
    const dGain = this.ctx.createGain();
    drone.type = 'sawtooth';
    drone.frequency.setValueAtTime(73.42, t); // D2
    drone.frequency.exponentialRampToValueAtTime(55.0, t + 0.62); // A1
    dFilter.type = 'lowpass';
    dFilter.frequency.setValueAtTime(260, t);
    dFilter.frequency.exponentialRampToValueAtTime(110, t + 0.62);
    dGain.gain.setValueAtTime(0.0001, t);
    dGain.gain.linearRampToValueAtTime(0.14, t + 0.06);
    dGain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    drone.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(this.ctx.destination);
    drone.start(t);
    drone.stop(t + 0.68);

    [293.66, 349.23, 554.37].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const start = t + idx * 0.07;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.045 / (idx * 0.5 + 1), start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.72);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.75);
    });
  }
}

