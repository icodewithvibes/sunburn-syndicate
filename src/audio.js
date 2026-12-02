// All sound is WebAudio-generated: engine, horn, crashes, sirens, and 5 procedural radio stations.
const STATIONS = [
  { name: 'Pastel Bass FM', bpm: 112, scale: [0, 3, 7, 10, 12, 15], root: 45, wave: 'sawtooth', drums: 'four' },
  { name: 'Gator Rock 97 WGTR', bpm: 132, scale: [0, 3, 5, 7, 10], root: 40, wave: 'square', drums: 'rock' },
  { name: 'Hurricane Hits 104', bpm: 120, scale: [0, 2, 4, 7, 9, 12], root: 48, wave: 'triangle', drums: 'four' },
  { name: 'Shuffleboard Soul 88', bpm: 92, scale: [0, 4, 7, 9, 11, 14], root: 43, wave: 'sine', drums: 'swing' },
  { name: 'WTRUTH Talk 1310', talk: 1 },
  { name: 'Radio Off' },
];
const TALK = ['You are listening to WTRUTH. Professor Skyward here. The pelicans are drones. Stay hydrated.', 'This hour of WTRUTH is brought to you by Quicksand Savings and Loan. Your money goes in. That is all we promise.', 'Caller says the lights over Lot Rent Mesa spelled out a phone number. We called it. It was a timeshare.', 'Thorne Condoway announced a new luxury tower on a sinkhole. Units start at four point nine million. The sinkhole is included.', 'Stop N Sweat. Our air conditioning is broken, but our jerky is cold.', 'Breaking: a man in Rustwater Port was arrested for riding a manatee. The manatee has hired a lawyer.'];
class Audio {
  constructor() { this.ctx = null; this.st = 0; this.vol = 0.5; }
  init() { if (this.ctx) return; try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } const c = this.ctx; this.master = c.createGain(); this.master.gain.value = this.vol; this.master.connect(c.destination); this.music = c.createGain(); this.music.gain.value = 0.25; this.music.connect(this.master); this.sfx = c.createGain(); this.sfx.connect(this.master); this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nextBeat = 0; this.beat = 0; setInterval(() => this.sched(), 50); }
  tone(f, t, dur, type = 'sine', g = 0.2, dest) { const c = this.ctx; if (!c) return; const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(a); a.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05); }
  noise(t, dur, g = 0.3, fq = 1000, dest, type = 'lowpass') { const c = this.ctx; if (!c) return; const s = c.createBufferSource(); s.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = fq; const a = c.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(a); a.connect(dest || this.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); }
  click() { if (!this.ctx) return; this.tone(880, this.ctx.currentTime, 0.06, 'triangle', 0.08); }
  ding() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(988, t, 0.15, 'sine', 0.15); this.tone(1319, t + 0.1, 0.3, 'sine', 0.15); }
  cash() { if (!this.ctx) return; const t = this.ctx.currentTime; [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, t + i * 0.06, 0.2, 'square', 0.05)); }
  horn() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(392, t, 0.35, 'square', 0.08); this.tone(494, t, 0.35, 'square', 0.06); }
  crash(imp) { if (!this.ctx) return; this.noise(this.ctx.currentTime, 0.3, Math.min(0.6, imp / 1200), 900); }
  boom() { if (!this.ctx) return; const t = this.ctx.currentTime; this.noise(t, 1.4, 0.9, 400); this.tone(60, t, 0.8, 'sine', 0.5); }
  thunder() { if (!this.ctx) return; this.noise(this.ctx.currentTime + 0.3, 2.5, 0.5, 200); }
  shot() { if (!this.ctx) return; this.noise(this.ctx.currentTime, 0.15, 0.5, 2500); }
  splash() { if (!this.ctx) return; this.noise(this.ctx.currentTime, 0.6, 0.25, 1400, null, 'bandpass'); }
  siren(on) { if (!this.ctx) return; const c = this.ctx; if (on && !this.sirenO) { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = 'square'; o.frequency.value = 700; l.frequency.value = 1.6; lg.gain.value = 180; l.connect(lg); lg.connect(o.frequency); g.gain.value = 0.025; o.connect(g); g.connect(this.sfx); o.start(); l.start(); this.sirenO = [o, l, g]; } else if (!on && this.sirenO) { this.sirenO.forEach(n => n.stop ? n.stop() : 0); this.sirenO = null; } }
  engine(v) { if (!this.ctx) return; const c = this.ctx; if (v && !this.eng) { const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0.0; o.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfx); o.start(); o2.start(); this.eng = { o, o2, f, g }; } if (!v && this.eng) { this.eng.g.gain.setTargetAtTime(0, c.currentTime, 0.1); const e = this.eng; setTimeout(() => { e.o.stop(); e.o2.stop(); }, 400); this.eng = null; } this.ev = v; if (v && this.st < 5) this.ui && this.ui.radioLabel(STATIONS[this.st].name); }
  updEngine(v) { if (!this.eng || !v) return; const c = this.ctx, air = v.P.air, base = air ? 70 : v.P.bike ? 60 : 38; const r = v.rpm || 0, gr = air ? r : (r * 4) % 1; const f = base + gr * (air ? 80 : 110) + r * 60; this.eng.o.frequency.setTargetAtTime(f, c.currentTime, 0.05); this.eng.o2.frequency.setTargetAtTime(f * 0.5, c.currentTime, 0.05); this.eng.g.gain.setTargetAtTime(0.05 + r * 0.05, c.currentTime, 0.1); this.eng.f.frequency.setTargetAtTime(400 + r * 1400, c.currentTime, 0.1); }
  nextStation(ui) { this.init(); this.st = (this.st + 1) % STATIONS.length; this.ui = ui; const s = STATIONS[this.st]; ui.radioLabel(s.name); ui.toast('📻 ' + s.name); speechSynthesis && speechSynthesis.cancel(); if (s.talk) this.talk(); }
  talk() { if (!window.speechSynthesis || !STATIONS[this.st].talk) return; const u = new SpeechSynthesisUtterance(TALK[(Math.random() * TALK.length) | 0]); u.rate = 1.05; u.pitch = 0.8; u.volume = this.vol; u.onend = () => setTimeout(() => this.talk(), 1500); speechSynthesis.speak(u); }
  sched() { const c = this.ctx, s = STATIONS[this.st]; if (!c || !s.bpm || !this.ev) { this.nextBeat = 0; return; } const spb = 60 / s.bpm / 2; if (this.nextBeat < c.currentTime) this.nextBeat = c.currentTime + 0.05;
    while (this.nextBeat < c.currentTime + 0.2) { const t = this.nextBeat, b = this.beat++ % 32, bar = Math.floor(this.beat / 32) % 4, M = this.music, prog = [0, 5, 3, 4][bar], mf = n => 440 * Math.pow(2, (n - 69) / 12);
      if (s.drums === 'four' && b % 4 === 0 || s.drums === 'rock' && (b % 8 === 0 || b % 8 === 5) || s.drums === 'swing' && b % 6 === 0) this.tone(120, t, 0.18, 'sine', 0.5, M);
      if ((s.drums === 'rock' || s.drums === 'four') && b % 8 === 4) this.noise(t, 0.12, 0.25, 3000, M, 'highpass'); if (b % 2 === 1) this.noise(t, 0.04, 0.08, 7000, M, 'highpass');
      if (b % 4 === 0) this.tone(mf(s.root + prog), t, spb * 3.5, s.wave === 'sine' ? 'triangle' : s.wave, 0.12, M);
      if (Math.random() < (s.drums === 'swing' ? 0.4 : 0.55)) { const n = s.root + 24 + prog + s.scale[(Math.random() * s.scale.length) | 0]; this.tone(mf(n), t, spb * 1.6, s.wave, 0.05, M); }
      this.nextBeat += spb; } }
}
export const audio = new Audio();
