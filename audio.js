// All sound is synthesised. The radio improvises its own tunes from a scale and a beat, so nothing is a recording.
const Snd = {
  on: true, station: 0,
  stations: [{ name: 'Dhol FM 98.3', bpm: 104, sc: [0, 2, 4, 7, 9], root: 57, lead: 'square', beat: 'D.nnD.n.DDn.D.nn', drone: 0 }, { name: 'Radio Sitara', bpm: 76, sc: [0, 1, 4, 5, 7, 8, 11], root: 50, lead: 'pluck', beat: 'D...n.n.D.D.n...', drone: 1 }, { name: 'Disco Dilruba', bpm: 118, sc: [0, 2, 3, 5, 7, 8, 10], root: 52, lead: 'sawtooth', beat: 'D.n.D.n.D.n.D.nn', drone: 0 }, { name: 'Radio off' }],
  init() {
    if (this.ac) { this.ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const ac = this.ac = new A(); this.out = ac.createGain(); this.out.gain.value = .5; this.out.connect(ac.destination);
    const len = ac.sampleRate; this.noise = ac.createBuffer(1, len, len); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.mus = ac.createGain(); this.mus.gain.value = .3; this.mus.connect(this.out);
    this.eng = ac.createOscillator(); this.eng.type = 'sawtooth'; this.ef = ac.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.frequency.value = 300; this.eg = ac.createGain(); this.eg.gain.value = 0; this.eng.connect(this.ef); this.ef.connect(this.eg); this.eg.connect(this.out); this.eng.start();
    this.sir = ac.createOscillator(); this.sir.type = 'triangle'; this.sg = ac.createGain(); this.sg.gain.value = 0; this.sir.connect(this.sg); this.sg.connect(this.out); this.sir.start();
    this.rain = ac.createBufferSource(); this.rain.buffer = this.noise; this.rain.loop = true; const rf = ac.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 1500; this.rg = ac.createGain(); this.rg.gain.value = 0; this.rain.connect(rf); rf.connect(this.rg); this.rg.connect(this.out); this.rain.start();
    this.next = ac.currentTime + .1; this.step = 0;
  },
  tone(f, t, dur, type = 'sine', vol = .3, to, dest) { const a = this.ac; if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(dest || this.out); o.start(t); o.stop(t + dur + .02); },
  hiss(t, dur, freq, vol, dest) { const a = this.ac; if (!a) return; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(dest || this.out); s.start(t, Math.random() * .5); s.stop(t + dur); },
  fx(n, v = 1) {
    if (!this.ac || !this.on) return; const t = this.ac.currentTime;
    if (n === 'punch') { this.tone(160, t, .12, 'sine', .5, 50); this.hiss(t, .08, 900, .5); } if (n === 'train') { for (const [f, d] of [[311, 0], [370, 0], [466, 0], [311, .75], [370, .75], [466, .75]]) this.tone(f, t + d, d ? 1.3 : .5, 'sawtooth', .07); for (let i = 0; i < 12; i++) this.hiss(t + .5 + i * .19 - (i % 2) * .08, .07, 420, .3); } if (n === 'thud') { this.tone(95, t, .2, 'sine', .65 * v, 34); this.hiss(t, .14, 320, .6 * v); } if (n === 'throw') this.hiss(t, .18, 1800, .3); if (n === 'crash') { this.hiss(t, .35, 500, Math.min(1, v)); this.tone(90, t, .3, 'square', .25 * Math.min(1, v), 30); }
    if (n === 'boom') { this.hiss(t, 1.2, 200, 1.4); this.tone(80, t, 1, 'sine', .9, 20); } if (n === 'cash') { this.tone(880, t, .1, 'square', .1); this.tone(1320, t + .08, .2, 'square', .1); }
    if (n === 'win') [0, 4, 7, 12, 16].forEach((k, i) => this.tone(440 * 2 ** (k / 12), t + i * .11, .35, 'triangle', .25)); if (n === 'fail') [7, 3, 0].forEach((k, i) => this.tone(220 * 2 ** (k / 12), t + i * .2, .4, 'sawtooth', .14));
    if (n === 'splash') { this.hiss(t, .5, 900, .7); this.hiss(t + .05, .8, 380, .5); this.tone(130, t, .16, 'sine', .3, 50); }
    if (n === 'moo') { this.tone(150, t, .9, 'sawtooth', .12, 105); } if (n === 'flock') for (let i = 0; i < 14; i++) this.hiss(t + i * .055 + Math.random() * .03, .05, 700 + Math.random() * 900, .32 * v * (1 - i / 16)); if (n === 'door') this.hiss(t, .1, 300, .5); if (n === 'blip') this.tone(660, t, .08, 'triangle', .15);
    if (n === 'horn') { const h = { scooter: [620, 780], auto: [480, 610], truck: [233, 294], bus: [208, 262] }[v] || [392, 494]; for (const f of h) this.tone(f, t, .28, 'square', .07); if (v === 'truck') [294, 349, 392, 349].forEach((f, i) => this.tone(f, t + .25 + i * .13, .14, 'square', .08)); }
  },
  update(car, speed, siren, playing, wet) {
    const a = this.ac; if (!a) return; const t = a.currentTime, S = (p, v) => p.setTargetAtTime(v, t, .06), on = this.on;
    S(this.eg.gain, on && car ? (.07 + Math.min(.06, speed * .003)) * (playing && !this.stations[this.station].name.endsWith('off') ? .45 : 1) : 0); const g = speed % 11 / 11; S(this.eng.frequency, (car === 'auto' || car === 'scooter' ? 70 : car === 'truck' || car === 'bus' ? 32 : 48) + speed * 1.7 + g * 34); S(this.ef.frequency, 260 + speed * 28);
    S(this.sg.gain, on ? siren * .07 : 0); this.sir.frequency.setValueAtTime(620 + Math.sin(t * 5) * 210, t); S(this.rg.gain, on ? wet * .12 : 0); S(this.mus.gain, on && playing ? .3 : 0); this.play(playing && on);
  },
  play(go) {
    const a = this.ac, s = this.stations[this.station]; Mine.run(!!s.mine && go); Drive.run(!!s.drive && go); Clip.ready(); if (Sad.bus) Sad.bus.gain.setTargetAtTime(s.sad && go ? 2.6 : 0, a.currentTime, .12); if (s.sad) { if (go) Sad.run(a, this.mus); return; } if (!s.bpm || !go) { this.next = Math.max(this.next, a.currentTime + .05); return; }
    if (this.next < a.currentTime) this.next = a.currentTime + .05;
    const d = 60 / s.bpm / 4, hz = n => 440 * 2 ** ((n - 69) / 12), note = k => s.root + 12 + s.sc[((k % s.sc.length) + s.sc.length) % s.sc.length] + 12 * Math.floor(k / s.sc.length);
    while (this.next < a.currentTime + .15) {
      const i = this.step % 16, bar = this.step / 16 | 0, t = this.next; if (this.step % 128 === 0 || this.for !== s) { this.for = s; const mk = () => { let k = 2 + Math.random() * 4 | 0; return Array.from({ length: 16 }, (_, q) => { if (Math.random() < (q % 4 ? .5 : .15)) return null; k = clamp(k + (Math.random() * 5 | 0) - 2, -2, 9); return k; }); }; this.ph = [mk(), mk()]; }
      const k = this.ph[[0, 0, 1, 0][bar % 4]][i], b = s.beat[i]; if (b === 'D') { this.tone(130, t, .28, 'sine', .9, 48, this.mus); this.hiss(t, .04, 700, .4, this.mus); } if (b === 'n') { this.tone(420, t, .09, 'triangle', .35, 300, this.mus); this.hiss(t, .05, 3200, .3, this.mus); }
      if (k != null) { const f = hz(note(k)); if (s.lead === 'pluck') { this.tone(f, t, .9, 'sawtooth', .16, 0, this.mus); this.tone(f * 2.005, t, .6, 'triangle', .16, 0, this.mus); this.tone(f * 1.06, t, .07, 'triangle', .14, f, this.mus); } else this.tone(f, t, .24, s.lead, .11, 0, this.mus); }
      if (i % 4 === 0) this.tone(hz(s.root - 12 + (bar % 4 === 2 ? 5 : 0)), t, .3, 'triangle', .45, 0, this.mus); if (s.drone && i % 8 === 0) for (const q of [0, 7]) this.tone(hz(s.root + q), t, 1.8, 'sawtooth', .05, 0, this.mus);
      this.next += d * (i % 2 ? .92 : 1.08); this.step++;
    }
  }
};
