// Every sound on the site is made here in code, there are no audio files.
// sfx('name', { at: seconds from now, p: strength or pitch step }) plays one sound; it does nothing while sound is off.
function makeSound(ac, dest) {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const master = ac.createGain(), squash = ac.createDynamicsCompressor();
  master.gain.value = .8; squash.threshold.value = -16; squash.ratio.value = 5; squash.release.value = .2;
  master.connect(squash).connect(dest);
  // three seconds of white noise, reused for water, wind, paper and stone
  const hiss = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), h = hiss.getChannelData(0);
  for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
  // a short echo, like a rocky bay
  const room = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 2, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
  room.buffer = ir; const back = ac.createGain(); back.gain.value = .22; room.connect(back).connect(master);
  // how loud each sound sits against the others
  const trim = { crash: 1.7, wash: 1.5, swell: 1.8, gust: 2.4, thunder: 2, drum: 2.5, gull: 2.6, birds: 2.8, block: 2, growl: 1.3, sing: 2.5, lamp: 3.4, bark: 1.7, dolphin: 2.8, creak: 8, slap: 2, kick: 1.7, unroll: 1.3, rollup: 1.3 };
  let boost = 1;
  const env = (t, dur, g, a, echo) => {
    g *= boost;
    const e = ac.createGain(); e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(Math.max(.0002, g), t + a); e.gain.exponentialRampToValueAtTime(.0001, t + dur);
    e.connect(master); if (echo) { const s = ac.createGain(); s.gain.value = echo; e.connect(s).connect(room); } return e;
  };
  const sweep = (p, t, dur, f) => { f = [].concat(f); p.setValueAtTime(f[0], t); f.slice(1).forEach((v, i) => p.exponentialRampToValueAtTime(v, t + dur * (i + 1) / (f.length - 1))); };
  const noise = (t, dur, o) => {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = hiss; s.loop = true;
    f.type = o.type || 'lowpass'; f.Q.value = o.q || .7; sweep(f.frequency, t, dur, o.f);
    s.connect(f).connect(env(t, dur, o.g, o.a || .005, o.echo)); s.start(t, Math.random() * 2); s.stop(t + dur + .05);
  };
  const tone = (t, dur, o) => {
    const s = ac.createOscillator(); s.type = o.wave || 'sine'; sweep(s.frequency, t, dur, o.f);
    const e = env(t, dur, o.g, o.a || .005, o.echo);
    if (o.wob) { const v = ac.createOscillator(), d = ac.createGain(); v.frequency.value = o.wob[0]; d.gain.value = o.wob[1]; v.connect(d).connect(s.frequency); v.start(t); v.stop(t + dur); }
    if (o.vowel) o.vowel.forEach(([hz, q, g]) => { const f = ac.createBiquadFilter(), k = ac.createGain(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q; k.gain.value = g; s.connect(f).connect(k).connect(e); });
    else s.connect(e);
    s.start(t); s.stop(t + dur + .05);
  };
  const creak = (t, dur, g, hz) => { for (let x = 0; x < dur;) { tone(t + x, .03, { wave: 'sawtooth', f: hz * rnd(.9, 1.15), g: g * rnd(.5, 1), vowel: [[hz * 4, 6, 1.4], [hz * 9, 8, .8]] }); x += rnd(.016, .034) * (1 + x / dur); } };
  const crackle = (t, dur, n, g, lo, hi) => { for (let i = 0; i < n; i++) noise(t + rnd(0, dur), rnd(.012, .05), { type: 'bandpass', f: rnd(lo, hi), q: 1.4, g: g * rnd(.3, 1) }); };
  const play = {
    // paper and panels
    unroll(t) { noise(t, .75, { type: 'bandpass', f: [900, 2600, 1700], q: .8, g: .16, a: .12 }); crackle(t, .7, 26, .2, 1500, 5200); tone(t + .7, .12, { f: [190, 90], g: .3 }); },
    rollup(t) { noise(t, .36, { type: 'bandpass', f: [2400, 900], q: .8, g: .15, a: .05 }); crackle(t, .3, 12, .16, 1500, 4600); tone(t + .33, .1, { f: [170, 90], g: .26 }); },
    slate(t) { noise(t, .4, { type: 'bandpass', f: [400, 1300], q: .8, g: .16, a: .28 }); tone(t + .38, .22, { f: [150, 62], g: .75 }); noise(t + .38, .1, { f: 1700, g: .4 }); creak(t + .46, .3, .1, 160);
      for (let i = 0; i < 9; i++) noise(t + .8 + i * .13 + rnd(0, .04), rnd(.05, .1), { type: 'bandpass', f: [rnd(2600, 3400), rnd(3600, 4600)], q: 3, g: .11, a: .012 }); },
    temple(t) { noise(t, 1.25, { f: [90, 240, 130], g: 1, a: .15, echo: .5 }); for (let i = 0; i < 8; i++) { tone(t + i * .13, .16, { f: [rnd(80, 110), 42], g: .4 }); noise(t + i * .13, .09, { type: 'bandpass', f: rnd(400, 900), q: 1, g: .25 }); } tone(t + 1.05, .7, { f: [92, 36], g: .9, echo: .8 }); crackle(t + 1.05, .6, 14, .14, 700, 2600); },
    sink(t) { noise(t, .5, { f: [220, 80], g: .7, a: .06 }); tone(t + .3, .3, { f: [70, 34], g: .5 }); },
    slam(t, p) { tone(t, .22, { f: [170 - p * 30, 50], g: .8 }); noise(t, .12, { f: 2400, g: .5 });
      if (p === 1) creak(t + .1, .45, .22, 110);
      if (p === 2) [2093, 3136, 4186].forEach((f, i) => tone(t + .08 + i * .03, .9, { f, g: .09, echo: .9 })); },
    // sea and sky
    crash(t, p) { const k = Math.min(1.4, p); tone(t, .5, { f: [85, 34], g: .75 * k }); noise(t, 1.5 + k * .5, { f: [3800, 700, 260], g: .75 * k, a: .02, echo: .3 }); noise(t + .1, 1.6, { type: 'highpass', f: [3000, 5200], g: .11 * k, a: .16 }); },
    wash(t) { noise(t, 1.35, { f: [300, 2600, 420], g: .62, a: .42 }); noise(t + .35, 1.1, { type: 'highpass', f: [2600, 5000], g: .09, a: .15 }); },
    swell(t) { noise(t, 2.8, { f: [180, 1100, 240], g: .5, a: 1.1 }); },
    gust(t, p) { noise(t, 3.2 * p, { type: 'bandpass', f: [320, 760, 380], q: 2.6, g: .42 * p, a: 1.1 * p }); noise(t + .2, 2.7 * p, { type: 'bandpass', f: [700, 1500, 620], q: 5, g: .16 * p, a: 1 }); },
    thunder(t, p) { noise(t, .16, { type: 'highpass', f: 1300, g: .6 * p }); crackle(t, .3, 16, .5 * p, 700, 3200); noise(t + .05, 2.7, { f: [420, 130, 60], g: 1.25 * p, a: .06, echo: .7 }); noise(t + .7, 1.7, { f: [200, 70], g: .8 * p, a: .3 }); },
    drum(t, p) { tone(t, .26, { f: [128, 50], g: .52 * p }); noise(t, .05, { f: 800, g: .2 * p }); noise(t + .16, .4, { type: 'bandpass', f: [600, 1300], q: .8, g: .1 * p, a: .1 }); if (Math.random() < .5) creak(t + .1, .22, .05, 95); },
    gull(t) { for (let i = 0, x = 0; i < 3; i++) { tone(t + x, .3, { wave: 'triangle', f: [920, 1560 - i * 90, 1020], g: .042, a: .04, wob: [24, 45], echo: .7 }); x += .34 + i * .05; } },
    birds(t) { for (let i = 0; i < 9; i++) tone(t + i * .16 + rnd(0, .08), .09, { f: [rnd(2400, 3000), rnd(3400, 4300)], g: .05, a: .01, echo: .5 }); },
    // islands
    block(t, p) { const f = 262 * Math.pow(2, [0, 2, 4, 7, 9][p % 5] / 12 + Math.floor(p / 5) % 3); tone(t, .16, { wave: 'triangle', f, g: .2 }); tone(t, .07, { f: [240, 110], g: .3 }); },
    tumble(t) { for (let i = 0; i < 12; i++) { const x = t + rnd(0, .75); tone(x, .1, { f: [rnd(260, 520), 120], g: .24 }); noise(x, .05, { type: 'bandpass', f: rnd(700, 1800), q: 1.5, g: .28 }); } },
    growl(t) { tone(t, .95, { wave: 'sawtooth', f: [74, 98, 58], g: .55, a: .1, wob: [23, 13], vowel: [[320, 3, 1.5], [720, 4, .9]], echo: .7 }); noise(t, .8, { f: [300, 140], g: .22, a: .1 }); },
    sing(t, p) { const root = [392, 523.25, 466.16][p % 3]; [1, 1.1892, 1.4983, 1.1892].forEach((k, i) => tone(t + i * .36, i === 3 ? 1.1 : .52, { wave: 'sawtooth', f: [root * k * .97, root * k, root * k], g: .17, a: .1, wob: [5.4, 6], vowel: [[820, 7, 1], [1180, 8, .7], [2850, 9, .28]], echo: 1 })); },
    clank(t) { [523, 811, 1240, 1973, 2710].forEach((f, i) => tone(t, .85 - i * .12, { f: f * rnd(.99, 1.01), g: .17 / (1 + i * .4), echo: .4 })); tone(t, .22, { f: [110, 46], g: .8 }); noise(t, .06, { f: 3200, g: .5 }); },
    kick(t, p) { tone(t, .13, { f: [210, 78], g: .6 * p }); noise(t, .035, { f: 2000, g: .4 * p }); },
    stones(t) { noise(t, 1.1, { f: [110, 260, 100], g: .75, a: .3, echo: .4 }); for (let i = 0; i < 5; i++) tone(t + .85 + i * .045, .2, { f: [105 - i * 6, 42], g: .42 }); play.bell(t + 1.05); },
    bell(t) { [146.8, 293.7, 352, 440, 587].forEach((f, i) => tone(t, 3.4 - i * .45, { f, g: .19 / (1 + i * .5), echo: 1 })); },
    lamp(t) { noise(t, .03, { type: 'bandpass', f: 3200, q: 2, g: .45 }); noise(t + .05, .4, { type: 'bandpass', f: [500, 1500, 700], q: 1, g: .16, a: .05 }); },
    bark(t) { [0, .27].forEach((x) => { tone(t + x, .16, { wave: 'sawtooth', f: [310, 480, 220], g: .55, a: .012, vowel: [[750, 3, 1.3], [1500, 4, .8]], echo: .3 }); noise(t + x, .1, { type: 'bandpass', f: 1200, q: 1.2, g: .16 }); }); },
    dolphin(t) { for (let i = 0; i < 4; i++) tone(t + i * .1, .1, { f: [2300 + i * 260, 4300 + i * 200, 2900], g: .055, a: .012, echo: .6 }); },
    creak(t) { creak(t, .24, .11, 210); },
    slap(t) { noise(t, .07, { f: 1500, g: .5 }); tone(t, .1, { f: [260, 110], g: .3 }); noise(t + .03, .12, { type: 'bandpass', f: [900, 400], q: 1, g: .16 }); },
  };
  for (const k in play) { const make = play[k]; play[k] = (t, p) => { const was = boost; boost = trim[k] || 1; make(t, p); boost = was; }; }
  // background layers that fade up and down with the scene
  const layers = {}, layer = (name, src, ...chain) => { const g = ac.createGain(); g.gain.value = 0; [src, ...chain, g].reduce((a, b) => a.connect(b)); g.connect(master); src.start(); layers[name] = g.gain; };
  const loop = () => { const s = ac.createBufferSource(); s.buffer = hiss; s.loop = true; s.loopStart = 0; return s; };
  const filt = (type, f, q = .7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const breathe = (hz, base, depth) => { const g = ac.createGain(), o = ac.createOscillator(), d = ac.createGain(); g.gain.value = base; o.frequency.value = hz; d.gain.value = depth; o.connect(d).connect(g.gain); o.start(); return g; };
  const osc = (type, f) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const lap = filt('lowpass', 520); layer('sea', loop(), lap, breathe(.13, .6, .4));
  layer('foam', loop(), filt('highpass', 2600), breathe(.13, .5, .5));
  const howl = filt('bandpass', 480, 3); layer('wind', loop(), howl, breathe(.21, .7, .3));
  layer('low', osc('sine', 55), breathe(.09, .7, .3)); layer('low2', osc('triangle', 82.4), filt('lowpass', 260), breathe(.07, .6, .4));
  layer('dream', osc('triangle', 293.7), filt('lowpass', 700), breathe(.17, .5, .5)); layer('dream2', osc('triangle', 440), filt('lowpass', 800), breathe(.12, .5, .5));
  layer('crickets', osc('sine', 4300), breathe(17, .5, .5), breathe(.8, .5, .5));
  const mix = (m) => { const t = ac.currentTime; for (const k in layers) layers[k].setTargetAtTime(m[k] || 0, t, .35); lap.frequency.setTargetAtTime(m.bright || 520, t, .25); howl.frequency.setTargetAtTime(m.howl || 480, t, .4); };
  return { play, mix, master };
}

// ---------- the switch and what the background is doing ----------
let soundOn = false, soundBox = null, soundScene = () => ({});
function sfx(name, o = {}) { if (soundOn && soundBox && soundBox.ac.state === 'running') soundBox.play[name](soundBox.ac.currentTime + .01 + (o.at || 0), o.p ?? 1); }
const wakeSound = () => {
  if (!soundOn) return;
  if (!soundBox) { const ac = new (window.AudioContext || window.webkitAudioContext)(); soundBox = { ac, ...makeSound(ac, ac.destination) }; setInterval(() => { if (soundOn) soundBox.mix(soundScene()); }, 110); }
  if (!document.hidden) soundBox.ac.resume();
};
function setSound(on) {
  soundOn = on;
  const b = document.querySelector('#sound'); b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? 'Sound on' : 'Sound off';
  try { localStorage.setItem('sound', on ? '1' : ''); } catch (e) { /* private window: just don't remember */ }
  if (on) wakeSound(); else if (soundBox) soundBox.ac.suspend();
}
document.querySelector('#sound').addEventListener('click', () => { setSound(!soundOn); if (soundOn) soundBox.ac.resume().then(() => sfx('swell')); });
document.addEventListener('visibilitychange', () => { if (soundBox) { if (document.hidden) soundBox.ac.suspend(); else wakeSound(); } });
// browsers only allow sound after a click, so a remembered "on" starts with the first one
try { if (localStorage.getItem('sound')) setSound(true); } catch (e) { /* fine */ }
['pointerdown', 'keydown'].forEach((k) => addEventListener(k, wakeSound));
