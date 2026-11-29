// TOPPLE TOWN — all sound is synthesized with WebAudio: no audio files, no
// network, nothing to load. A thud is filtered noise, a pop is a quick pitch
// drop, a win is a little arpeggio.
export function createAudio() {
  const audio = {
    ctx: null, muted: false, master: null,
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    },
    setMuted(muted) {
      this.muted = muted;
      if (this.master) this.master.gain.value = muted ? 0 : 0.5;
    },
    /** A low thud, louder for harder hits. */
    thud(strength) {
      if (this.muted || !this.ensure()) return;
      const t = this.ctx.currentTime;
      const dur = 0.09 + Math.min(0.08, strength / 4000);
      const buffer = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240 + Math.min(400, strength / 4);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(Math.min(0.6, 0.08 + strength / 2500), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter); filter.connect(gain); gain.connect(this.master);
      src.start(t);
    },
    /** A short UI click. */
    click() {
      if (this.muted || !this.ensure()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.exponentialRampToValueAtTime(660, t + 0.05);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(gain); gain.connect(this.master);
      osc.start(t); osc.stop(t + 0.07);
    },
    /** The bomb: a deep boom. */
    boom() {
      if (this.muted || !this.ensure()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(40, t + 0.4);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.7, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain); gain.connect(this.master);
      osc.start(t); osc.stop(t + 0.5);
      this.thud(3000);
    },
    /** A splash when something drops in the river. */
    splash() {
      if (this.muted || !this.ensure()) return;
      const t = this.ctx.currentTime;
      const buffer = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.25), this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) * 0.5;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      src.connect(filter); filter.connect(gain); gain.connect(this.master);
      src.start(t);
    },
    /** A win arpeggio: C, E, G, C up the octave. */
    win() {
      if (this.muted || !this.ensure()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const t = this.ctx.currentTime + i * 0.11;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain); gain.connect(this.master);
        osc.start(t); osc.stop(t + 0.4);
      });
    },
  };
  return audio;
}
