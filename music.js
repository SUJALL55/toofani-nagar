// Toofan Nagar: music for driving. Dard FM plays six slow, sad pieces written for this game: each is composed here, note by note,
// from its own key, chords and seed, so it is the same song every time and nobody else's. My songs plays files the player adds.
const Sad = {
  songs: [ // root note, beats a minute, eighths in a bar, chords for verse and chorus (steps of the minor scale), lead for each, seed
    { name: 'Khaali Sadak', root: 57, bpm: 66, n: 8, v: [0, 5, 3, 4], c: [5, 6, 0, 0], lead: ['voice', 'voice'], seed: 1187 },
    { name: 'Bheegi Khidki', root: 52, bpm: 60, n: 6, v: [0, 3, 5, 4], c: [3, 6, 2, 4], lead: ['flute', 'voice'], seed: 4021 },
    { name: 'Aakhri Chitthi', root: 59, bpm: 72, n: 8, v: [0, 2, 6, 3], c: [5, 3, 0, 4], lead: ['sarangi', 'voice'], seed: 733 },
    { name: 'Adhoori Shaam', root: 55, bpm: 63, n: 6, v: [0, 6, 5, 4], c: [2, 6, 3, 4], lead: ['voice', 'sarangi'], seed: 9054 },
    { name: 'Door Ka Ghar', root: 50, bpm: 69, n: 8, v: [0, 3, 0, 4], c: [5, 2, 6, 4], lead: ['flute', 'sarangi'], seed: 2618 },
    { name: 'Raat Ki Rail', root: 54, bpm: 76, n: 8, v: [0, 5, 2, 6], c: [3, 5, 0, 4], lead: ['voice', 'flute'], seed: 5570 }
  ],
  plan: ['i', 'i', 'v', 'v', 'b', 'c', 'c', 'v', 'b', 'c', 'c', 'o'], // each letter is four bars: intro, verse, bridge, chorus, outro
  k: 0, bar: 0, next: 0, bus: null,
  compose(s) {
    if (s.tune) return s; let r = s.seed; const rn = () => (r = r * 16807 % 2147483647) / 2147483647, SC = [0, 2, 3, 5, 7, 8, 10]; s.pitch = d => s.root + SC[(d % 7 + 7) % 7] + 12 * Math.floor(d / 7);
    const part = (ch, lift) => { // sixteen beats of tune in the shape A, A again with a new ending, B, then home
      const bar = (c, end, busy) => { const o = []; let q = 0; while (q < s.n) { const left = s.n - q, l = end && q >= s.n / 2 - 1 ? left : Math.min(left, q % 2 ? 1 : rn() < busy ? pickw([1, 2, 2]) : pickw([2, 3, 4])); o.push([q, l]); q += l; } return o; }, pickw = a => a[rn() * a.length | 0], near = (d, c) => { let b = d, m = 99; for (let q = d - 3; q <= d + 3; q++) if ([0, 2, 4].includes(((q - c) % 7 + 7) % 7) && Math.abs(q - d) < m) { m = Math.abs(q - d); b = q; } return b; };
      let d = lift + (rn() * 3 | 0); const mk = c => (rh => rh.map(([q, l]) => { d += [-2, -1, -1, 0, 1, 1, 2, 3][rn() * 8 | 0]; d = Math.max(lift - 3, Math.min(lift + 6, d)); if (q % 4 === 0 || l > 2) d = near(d, c); return [q, l, d]; })), A = [mk(ch[0])(bar(0, 0, .55)), mk(ch[1])(bar(0, 1, .4))], B = [mk(ch[2])(bar(0, 0, .65)), mk(ch[3])(bar(0, 1, .4))]; return [A[0], A[1], B[0], B[1]];
    };
    s.tune = { v: [part(s.v, 7), part(s.v, 8)], c: [part(s.c, 10), part(s.c, 9)] }; s.tune.c[1][3] = s.tune.c[1][3].map(([q, l], i, a) => [q, l, i === a.length - 1 ? 7 : s.tune.c[1][3][i][2]]); return s;
  },
  start(ac, out) { if (this.bus) { const b = this.bus; b.gain.setTargetAtTime(0, ac.currentTime, .15); setTimeout(() => b.disconnect(), 1500); } const g = this.bus = ac.createGain(), rv = ac.createConvolver(), wet = ac.createGain(); if (!this.ir || this.irc !== ac) { const n = ac.sampleRate * 2.6 | 0, b = this.ir = ac.createBuffer(2, n, ac.sampleRate); this.irc = ac; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * (.55 - .4 * i / n); d[i] = l * Math.pow(1 - i / n, 2.8); } } } rv.buffer = this.ir; wet.gain.value = .55; this.send = ac.createGain(); this.send.connect(rv); rv.connect(wet); wet.connect(g); this.send.connect(g); this.dry = g; g.gain.value = 2.6; g.connect(out); this.bar = 0; this.next = ac.currentTime + .15; },
  hz: n => 440 * 2 ** ((n - 69) / 12),
  env(ac, t, a, peak, dur, rel) { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, Math.max(t + a, t + dur - rel * .3)); g.gain.exponentialRampToValueAtTime(.0008, t + dur + rel); return g; },
  osc(ac, type, f, t, end, to) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(end); return o; },
  piano(ac, n, t, v, dur = 2.4) { const f = this.hz(n), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900 + f * 3.2, t); lp.frequency.exponentialRampToValueAtTime(420 + f, t + dur * .7); lp.connect(this.send); for (const [m, a, l] of [[1, 1, 1], [2.003, .42, .62], [3.01, .17, .4], [4.03, .08, .25]]) { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * a, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + dur * l); g.connect(lp); this.osc(ac, m === 1 ? 'triangle' : 'sine', f * m, t, t + dur * l + .02, g); } },
  strings(ac, ns, t, dur, v) { const lp = ac.createBiquadFilter(), g = this.env(ac, t, dur * .32, v, dur, 1.1); lp.type = 'lowpass'; lp.frequency.value = 1050; lp.Q.value = .3; lp.connect(g); g.connect(this.send); for (const n of ns) for (const c of [-7, 6]) { const o = this.osc(ac, 'sawtooth', this.hz(n), t, t + dur + 1.2, lp); o.detune.value = c; } },
  // singing leads: they slide between notes, and lean into a slow vibrato on the long ones
  lead(ac, kind, n, from, t, dur, v) {
    const f = this.hz(n), end = t + dur + .35, g = this.env(ac, t, kind === 'flute' ? .07 : .09, v, dur, .3), pre = ac.createGain(), o = this.osc(ac, kind === 'flute' ? 'triangle' : 'sawtooth', from ? this.hz(from) : f * .97, t, end, pre); o.frequency.exponentialRampToValueAtTime(f, t + Math.min(.16, dur * .4)); const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = 5.1; a.gain.setValueAtTime(0, t); a.gain.setValueAtTime(0, t + Math.min(.28, dur * .5)); a.gain.linearRampToValueAtTime(f * (kind === 'flute' ? .008 : .013), t + Math.max(.45, dur * .8)); l.connect(a); a.connect(o.frequency); l.start(t); l.stop(end);
    if (kind === 'flute') { const h = this.osc(ac, 'sine', f, t, end, pre); a.connect(h.frequency); const s = ac.createBufferSource(), b = ac.createBiquadFilter(), q = ac.createGain(); s.buffer = Snd.noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f * 2; b.Q.value = 2; q.gain.value = .10; s.connect(b); b.connect(q); q.connect(g); s.start(t); s.stop(end); pre.gain.value = .75; pre.connect(g); }
    else for (const [fr, q, w] of kind === 'voice' ? [[680, 5, 1.5], [1120, 7, .85], [2650, 9, .28], [3400, 9, .12]] : [[420, 2, .7], [950, 3, .85], [1900, 3, .45], [3100, 4, .22]]) { const b = ac.createBiquadFilter(), w2 = ac.createGain(); b.type = 'bandpass'; b.frequency.value = fr * (kind === 'voice' && dur > 1 ? .94 : 1); b.Q.value = q; w2.gain.value = w; pre.connect(b); b.connect(w2); w2.connect(g); }
    g.connect(this.send);
  },
  drum(ac, k, t, v) { if (k === 'D' || k === 'd') { const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .42); g.connect(this.send); const o = this.osc(ac, 'sine', 118, t, t + .45, g); o.frequency.exponentialRampToValueAtTime(74, t + .09); o.frequency.linearRampToValueAtTime(88, t + .32); } if (k !== 'd') { const g = ac.createGain(); g.gain.setValueAtTime(v * .32, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); g.connect(this.send); this.osc(ac, 'sine', 372, t, t + .18, g); const h = ac.createGain(); h.gain.setValueAtTime(v * .16, t); h.gain.exponentialRampToValueAtTime(.001, t + .09); h.connect(this.send); this.osc(ac, 'triangle', 561, t, t + .1, h); } },
  playBar(ac, s, b, t) {
    this.compose(s); const P = this.plan[b >> 2], q = b % 4, e = 30 / s.bpm * (s.n === 6 ? .8 : 1), T = s.n * e, hot = P === 'c', ch = (hot ? s.c : s.v)[q], tri = [0, 2, 4].map(x => s.pitch(ch + x)); if (ch === 4) tri[1]++; // the raised seventh pulls back home
    const low = tri[0] - 12 > s.root - 8 ? tri[0] - 12 : tri[0], arp = s.n === 6 ? [0, 4, 7, 9, 7, 4] : [0, 4, 7, 4, 9, 7, 4, 7], up = x => { const i = { 0: 0, 4: 1, 7: 2, 9: 0 }[x]; return tri[i] + (x === 9 ? 12 : 0); };
    if (P === 'o' && q === 3) { [0, 1, 2].forEach(i => this.piano(ac, tri[i] * 0 + s.pitch([0, 2, 4][i]), t + i * .09, .16, 4.5)); this.piano(ac, s.root - 12, t, .2, 5); this.strings(ac, [0, 2, 4].map(x => s.pitch(x)), t, T, .028); return T; }
    arp.forEach((x, i) => { if (P === 'i' && q === 0 && b === 0 && i > 0 && i % 2) return; this.piano(ac, up(x), t + i * e + Math.sin(b * 7 + i * 3) * .008, (i ? .085 : .13) * (hot ? 1.1 : 1)); }); this.piano(ac, low - (low > 50 ? 12 : 0), t, .17, 3.2);
    if (P !== 'i' || b > 3) this.strings(ac, tri, t, T, hot ? .036 : P === 'b' ? .032 : .02); if (hot) this.strings(ac, [tri[2] + 12], t, T, .014);
    if (hot || (P === 'v' && b > 11) || P === 'b') (s.n === 6 ? hot ? 'D.nd.n' : 'd..n..' : hot ? 'D.nnd.n.' : 'd..n.d..').split('').forEach((k, i) => { if (k !== '.') this.drum(ac, k, t + i * e, (hot ? .30 : .2) * (i ? .8 : 1)); });
    const part = P === 'v' || hot ? s.tune[hot ? 'c' : 'v'][hot ? this.plan[(b >> 2) - 1] === 'c' ? 1 : 0 : b > 11 ? 1 : 0][q] : P === 'b' ? s.tune.c[0][q].filter((x, i) => !(i % 2)) : null, kind = P === 'b' ? 'flute' : s.lead[hot ? 1 : 0];
    if (part) for (const [x, l, d] of part) { let n = s.pitch(d) + (kind === 'flute' ? 12 : 0); if (ch === 4 && ((d - 6) % 7 + 7) % 7 === 0) n++; while (n > (kind === 'flute' ? 86 : 79)) n -= 12; this.lead(ac, kind, n, l < 3 ? this.last : 0, t + x * e, l * e * .96, (kind === 'voice' ? .115 : kind === 'flute' ? .07 : .085) * (hot ? 1.12 : 1)); this.last = n; } else this.last = 0;
    return T;
  },
  run(ac, out) { if (!this.bus || this.now !== this.k) { this.start(ac, out); this.now = this.k; } if (this.next < ac.currentTime) this.next = ac.currentTime + .1; while (this.next < ac.currentTime + .8) { if (this.bar >= this.plan.length * 4) { this.k = (this.k + 1) % this.songs.length; this.bar = 0; this.now = this.k; this.next += 2.2; Radio.say(); } this.next += this.playBar(ac, this.songs[this.k], this.bar++, this.next); } }
};

// the player's own files, kept in this browser only
const Mine = {
  list: [], k: 0, el: null, db: null,
  open() { return this.db || (this.db = new Promise((ok, no) => { const q = indexedDB.open('toofan-songs', 1); q.onupgradeneeded = () => q.result.createObjectStore('songs', { autoIncrement: true }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); })); },
  async load() { try { const db = await this.open(); this.list = await new Promise((ok, no) => { const q = db.transaction('songs').objectStore('songs').getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } catch (e) { } this.changed && this.changed(); },
  async add(files) { const L = [...files].filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(f.name)).map(f => ({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 60), blob: f })); this.list.push(...L); let kept = true; try { const db = await this.open(); await new Promise((ok, no) => { const t = db.transaction('songs', 'readwrite'); for (const s of L) t.objectStore('songs').add(s); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); } catch (e) { kept = false; } this.changed && this.changed(); return [L.length, kept]; },
  async clear() { this.list = []; this.k = 0; if (this.el) { this.el.pause(); this.el.removeAttribute('src'); this.cur = null; } try { (await this.open()).transaction('songs', 'readwrite').objectStore('songs').clear(); } catch (e) { } this.changed && this.changed(); },
  run(go) { if (!this.el) { this.el = new Audio(); this.el.volume = this.vol || .55; this.el.onended = () => { this.k = (this.k + 1) % this.list.length; Radio.say(); }; this.el.onerror = () => { if (this.cur && !this.cur.bad) { this.cur.bad = true; Radio.told && Radio.told('"' + this.cur.name + '" would not play. Skipping it.'); this.k = (this.k + 1) % this.list.length; } }; } const s = this.list[this.k]; if (!go || !s || s.bad) { if (!this.el.paused) this.el.pause(); return; } if (this.cur !== s || this.el.ended) { if (this.url) URL.revokeObjectURL(this.url); this.cur = s; this.el.src = this.url = URL.createObjectURL(s.blob); } if (this.el.paused && !this.wait) { this.wait = true; this.el.play().catch(() => { }).then(() => setTimeout(() => this.wait = false, 400)); } }
};
// recordings the player keeps in the my-audio folder on their own computer: throw.mp3 for the chappal, drive.mp3 for the road.
// The folder is left out of git and of the online copy, so anywhere else the game falls back to its own sounds.
const Drive = { ...Mine, list: [], el: null, vol: .4 };
const Clip = {
  buf: null, src: null, raw: null,
  play() { const a = Snd.ac; if (!a || !Snd.on || !this.buf) return false; this.stop(); const s = this.src = a.createBufferSource(), g = this.g = a.createGain(); s.buffer = this.buf; g.gain.value = 1.7; s.connect(g); g.connect(Snd.out); s.onended = () => { if (this.src === s) this.src = null; }; s.start(0, .12); this.n = (this.n || 0) + 1; return true; },
  stop() { if (!this.src) return; const s = this.src, t = Snd.ac.currentTime; this.src = null; this.g.gain.setTargetAtTime(0, t, .012); s.stop(t + .07); },
  ready() { if (this.raw && Snd.ac) { const r = this.raw; this.raw = null; Snd.ac.decodeAudioData(r, b => this.buf = b, () => { }); } }
};
const Own = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? Promise.all([
  fetch('my-audio/throw.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => { Clip.raw = b; Clip.got = !!b; Clip.ready(); }).catch(() => { }),
  fetch('my-audio/drive.mp3').then(r => r.ok ? r.blob() : null).then(b => { if (b) Drive.list.push({ name: 'Saajna', blob: b }); }).catch(() => { })
]) : Promise.resolve();
const Radio = {
  empty: s => s.mine ? !Mine.list.length : s.drive ? !Drive.list.length : false,
  get st() { return Snd.stations[Snd.station]; }, told: null,
  title() { const s = this.st; return s.sad ? s.name + ': ' + Sad.songs[Sad.k].name : s.drive ? s.name + ': Saajna' : s.mine ? 'My songs: ' + (Mine.list.length ? Mine.list[Mine.k].name : 'none added yet') : s.name; },
  say() { if (this.told && this.live) this.told('♪ ' + this.title()); },
  turn() { do Snd.station = (Snd.station + 1) % Snd.stations.length; while (this.empty(this.st)); this.keep(); this.say(); },
  skip() { if (this.st.sad) Sad.k = (Sad.k + 1) % Sad.songs.length; else if (this.st.mine && Mine.list.length) { Mine.k = (Mine.k + 1) % Mine.list.length; if (Mine.list.length === 1 && Mine.el) Mine.el.currentTime = 0; } else if (this.st.drive && Drive.el) Drive.el.currentTime = 0; else return; this.say(); },
  keep() { try { localStorage.setItem(Drive.list.length ? 'toofan-radio-own' : 'toofan-radio', this.st.name); } catch (e) { } },
  recall() { let n = null; try { n = localStorage.getItem(Drive.list.length ? 'toofan-radio-own' : 'toofan-radio'); } catch (e) { } const i = Snd.stations.findIndex(s => s.name === n && !this.empty(s)); Snd.station = i >= 0 ? i : Snd.stations.findIndex(s => Drive.list.length ? s.drive : Mine.list.length ? s.mine : s.sad); }
};
Snd.stations.unshift({ name: 'My songs', mine: true }, { name: 'Dard FM', sad: true }); Snd.stations.push({ name: 'I Me Aur Main', drive: true });
