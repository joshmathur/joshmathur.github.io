// The ride: a first-person trip over big inked waves.
// makeRide() draws the sea with WebGL and moves the ship over it. index.html decides when to start and stop.
function makeRide(root) {
  const $ = (q) => root.querySelector(q);
  const W = 2080, H = 1350, F = 900;          // size of the view in drawing units, and its focal length
  const HORIZON = 335 + 200;                  // where the calm horizon sits, from the top of the view
  const BASE = -Math.atan((H / 2 - HORIZON) / F);
  const sea = $('#sea'), fx = $('#fx'), g = fx.getContext('2d');
  const gl = sea.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });

  // ---------- one wave function, written twice: here for the ship, below for the drawing ----------
  const K = 0.101, SPEED = 0.95;
  const height = (x, z, t, A) => {
    const m = Math.pow(.5 + .5 * Math.sin(z * K + t * SPEED + .55 * Math.sin(x * .035 + t * .3)), 1.7) * 2 - 1;
    return A * m + (.12 * A + .12) * Math.sin(z * .21 - x * .16 + t * 1.9) + (.03 * A + .05) * Math.sin(x * .5 + t * 1.7) * Math.sin(z * .62 + t * 2.1);
  };
  const waves = `
    float wave(vec2 p){
      float m = pow(.5 + .5 * sin(p.y * ${K} + T * ${SPEED} + .55 * sin(p.x * .035 + T * .3)), 1.7) * 2. - 1.;
      return A * m + (.12 * A + .12) * sin(p.y * .21 - p.x * .16 + T * 1.9) + (.03 * A + .05) * sin(p.x * .5 + T * 1.7) * sin(p.y * .62 + T * 2.1);
    }`;
  const vert = `#version 300 es
    precision highp float;
    in vec2 a; uniform vec3 cam; uniform vec3 turn; uniform float T, A; out vec2 P; out vec3 V;
    ${waves}
    void main(){
      float z = .8 * pow(1100., a.y);
      float x = a.x * (z * 1.9 + 9.), cy = cos(turn.z), sy = sin(turn.z);
      P = cam.xz + vec2(x * cy + z * sy, z * cy - x * sy);
      V = vec3(x, wave(P) - cam.y, z);
      float c = cos(turn.x), s = sin(turn.x), cr = cos(turn.y), sr = sin(turn.y);
      vec3 q = vec3(V.x, V.y * c - V.z * s, V.y * s + V.z * c);
      q.xy = vec2(q.x * cr + q.y * sr, -q.x * sr + q.y * cr);
      gl_Position = vec4(q.x * ${(2 * F / W).toFixed(5)}, q.y * ${(2 * F / H).toFixed(5)}, q.z * 1.0004 - .6, q.z);
    }`;
  const frag = `#version 300 es
    precision highp float;
    in vec2 P; in vec3 V; uniform float T, A; uniform vec3 turn; uniform vec4 tint, fog; out vec4 o;
    ${waves}
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
    float edge(float v){ float w = fwidth(v) + 1e-5; return smoothstep(-w, w, v); }
    // brush strokes that follow the water: x is ink, y is a light band beside it
    vec2 strokes(vec2 p, float s){
      float q = p.y / s + 1.5 * noise(p * vec2(.16, .1) / s) + .35 * noise(p * vec2(.6, .3) / s);
      float id = floor(q), f = q - id - .5;
      float n = noise(vec2(p.x / s * .42 + id * 17.3, id * 3.1));
      float w = .13 * smoothstep(.42, .8, n), l = .16 * smoothstep(.35, .75, n);
      return vec2(edge(w - abs(f)) * step(.004, w), edge(l - abs(f - .22)) * step(.004, l));
    }
    void main(){
      float d = length(V), e = .2 + d * .004, h = wave(P);
      vec3 n = normalize(vec3(h - wave(P + vec2(e, 0)), e, h - wave(P + vec2(0, e))));
      n = vec3(n.x * cos(turn.z) - n.z * sin(turn.z), n.y, n.x * sin(turn.z) + n.z * cos(turn.z));
      float hn = h / (1.15 * A + .3), big = smoothstep(.8, 3., A);
      float tone = .5 + .24 * hn * (.4 + .6 * big) + .55 * (dot(n, normalize(vec3(.35, .55, .75))) - .55) + .1 * (noise(P * vec2(.12, .3)) - .5);
      vec3 c = vec3(.173, .345, .392);
      c = mix(c, vec3(.247, .455, .502), edge(tone - .24));
      c = mix(c, vec3(.341, .561, .588), edge(tone - .40));
      c = mix(c, vec3(.482, .686, .675), edge(tone - .56));
      c = mix(c, vec3(.663, .792, .753), edge(tone - .74));
      vec3 ink = vec3(.10, .19, .22), foam = vec3(.973, .949, .878);
      float lod = max(0., log2(d / 9.)), k = floor(lod), m = smoothstep(.25, .75, lod - k);
      vec2 st = mix(strokes(P, 1.7 * exp2(k)), strokes(P, 3.4 * exp2(k)), m) * (1. - smoothstep(120., 320., d));
      c = mix(c, mix(c, foam, .55), st.y);
      c = mix(c, ink, st.x * .85);
      // foam rides the crests and drips down the face
      float drip = noise(vec2(P.x * .55, P.y * .13 - T * .4)) * .6 + noise(vec2(P.x * 1.7, P.y * .35 - T * .8)) * .4;
      float f = (smoothstep(.1, 1., hn) + (drip - .5) * 1.5 - .78) * big - (1. - big);
      c = mix(c, ink, edge(f + .05 + d * .0006));
      c = mix(c, foam, edge(f));
      c = mix(c, vec3(.78, .87, .82), edge(f) * edge(.1 - f) * .8);
      // dark outline where a wave turns away from us
      float rim = dot(n, -V / d);
      c = mix(c, ink, (1. - smoothstep(.02, .055, rim)) * (1. - smoothstep(150., 400., d)) * big);
      c = mix(c, vec3(.247, .455, .502), smoothstep(90., 420., d));
      c = mix(c, tint.rgb * (.3 + 1.25 * dot(c, vec3(.3, .59, .11))), tint.a);
      c = mix(c, fog.rgb, 1. - exp(-d * fog.a));
      o = vec4(c, 1);
    }`;
  let U = null, count = 0;
  if (gl) {
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr); gl.useProgram(pr);
    const nx = 150, nz = 260, pts = [], ix = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) pts.push(i / nx * 2 - 1, j / nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i; ix.push(p, p + 1, p + nx + 1, p + 1, p + nx + 2, p + nx + 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.DEPTH_TEST); count = ix.length;
    U = Object.fromEntries(['cam', 'turn', 'T', 'A', 'tint', 'fog'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  }
  function size(scale) {
    const q = Math.min(innerWidth < 1000 && matchMedia('(pointer: coarse)').matches ? .8 : 1.25, Math.max(.5, scale * (window.devicePixelRatio || 1)));
    sea.width = W * q; sea.height = H * q; fx.width = W * .75; fx.height = H * .75;
  }

  // ---------- the look of each place: water tint, fog, sky ----------
  const MOODS = {
    day:    { tint: [1, 1, 1, 0], fog: [.8, .85, .8, 0], sky: [195, 211, 204, 0], glow: 0 },
    cave:   { tint: [.86, .92, .84, .4], fog: [.74, .77, .72, .011], sky: [186, 194, 182, .72], glow: 0 },
    storm:  { tint: [.62, .74, .86, .62], fog: [.27, .33, .39, .012], sky: [62, 76, 90, .9], glow: 0 },
    dream:  { tint: [1.06, .78, .84, .62], fog: [.96, .82, .80, .006], sky: [243, 196, 190, .6], glow: 0 },
    dark:   { tint: [.42, .42, .66, .86], fog: [.13, .13, .19, .02], sky: [34, 33, 48, .94], glow: 1 },
    sunset: { tint: [1.02, .72, .66, .34], fog: [.95, .68, .5, .003], sky: [240, 160, 96, .55], glow: 0 },
  };
  // ---------- one script per leg of the trip ----------
  const LEGS = {
    lotus: { mood: 'day', end: 6.6, A: (c) => (c < 1 ? 1 : c < 2.4 ? 3.4 : 5.6), v: (c) => (c < .8 ? 8 : 19) },
    // fog, and a giant throwing boulders at you
    cyclops: { mood: 'cave', end: 5.6, A: () => 1.9, v: () => 15, start() { add({ img: 'cyc', side: 8, y: 26, ahead: 330, size: 130, shade: true, stay: true }); },
      cues: [[.5, () => boulder(-13, 26)], [1.4, () => boulder(11, 20)], [2.3, () => boulder(-7, 12)], [3.1, () => boulder(8, 11)], [4.0, () => boulder(1, 7, 1.35)]] },
    // home is right there, then the bag opens
    winds: { mood: 'sunset', end: 5.8, A: (c) => (c < 1.5 ? .5 : 5), v: (c) => (c < 1.5 ? 9 : 11), start() { add({ img: 'home', side: 0, y: 17, ahead: 260, size: 90, stay: true }); },
      cues: [[1.5, () => { flash(.8); s.shake = 1.5; s.mood = 'storm'; s.gale = 1; }], [2.7, () => flash(.55)], [4.2, () => flash(.55)]],
      each(c) { s.spin = c > 1.5 && c < 5.2 ? 3.3 : 0; } },
    // flat, dreamy water, and then the rocks
    sirens: { mood: 'dream', end: 5.6, A: () => .4, v: (c) => (c < 3.1 ? 7 : 24),
      cues: [[3.1, () => { s.shake = 1; [[-6, 38], [7, 58], [-7.5, 78], [6, 96]].forEach(([side, ahead]) => add({ img: 'spire', side, y: 5.5, ahead, size: 9, stay: true, rock: true })); }]],
      each(c) { s.spin = c < 3.1 ? .34 * Math.cos(c * 2.1) : .5 * Math.sin((c - 3.1) * 5.2); if (c < 3.2 && Math.random() < .16) add({ img: 'note', side: Math.random() * 26 - 13, y: 2 + Math.random() * 6, ahead: 34, size: 1.5, vy: .7, life: 4, sway: Math.random() * 6 }); } },
    // black water, pale shapes, and the edge of the world
    under: { mood: 'dark', end: 5.4, A: () => .7, v: (c) => (c < 3.6 ? 11 : 20),
      cues: [[.5, () => ghost(-7, 34)], [1.1, () => ghost(8, 36)], [1.8, () => ghost(-5, 34)], [2.4, () => ghost(6, 32)], [2.9, () => ghost(-9, 34)], [3.7, () => { s.fall = .001; s.shake = 1; }]] },
    // surf one long golden wave home
    home: { mood: 'sunset', end: 5.6, A: (c) => (c < .8 ? 1.2 : 2.6), v: (c) => (c < .8 ? 10 : 27),
      cues: [[.9, () => dolphin(-9)], [1.7, () => dolphin(8)], [2.5, () => dolphin(-7)], [2.8, () => dolphin(-11)], [3.6, () => dolphin(9)]],
      each(c) { s.surf = c > .8 && c < 5 ? 1 : 0; } },
  };

  // ---------- things in the world: rocks, ghosts, dolphins ----------
  const cast = $('#cast'), actors = [];
  function add(o) {
    const c = Math.cos(s.yaw), n = Math.sin(s.yaw), el = new Image();
    el.src = `art/${o.img}.webp`; el.alt = ''; el.style.visibility = 'hidden'; if (o.shade) el.className = 'shade';
    cast.append(el);
    const a = { vx: 0, vy: 0, vz: 0, g: 0, life: 99, turn: 0, twist: 0, age: 0, ...o, el, x: s.x + o.side * c + o.ahead * n, z: s.z + o.ahead * c - o.side * n };
    actors.push(a); return a;
  }
  function clear() { actors.splice(0).forEach((a) => a.el.remove()); }
  function boulder(side, ahead, size = 1) {
    const T = 1.35, land = s.v * T + ahead, from = 250;
    add({ img: 'boulder', side: 8, y: 48, ahead: from, size: 5.5 * size, vx: (side - 8) / T, vz: (land - from) / T, vy: (-48 + 20 * T * T) / T, g: 40, twist: 300, drop: true });
  }
  function ghost(side, ahead) { add({ img: 'ghost', side, y: -3, ahead, size: 4.2, vy: 4.2, g: 1.7, life: 3.2, sway: side, faint: true }); }
  function dolphin(side) { sfx('dolphin'); add({ img: 'dolphin', side, y: -1.5, ahead: 17, size: 5.6, vy: 14, g: 19, vz: s.v + 1.5, dive: true, life: 1.9, flip: side > 0 }); }
  function flash(o) { sfx('thunder', { p: o }); $('#flash2').animate([{ opacity: o }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }); }
  function play(dt) {
    for (const a of actors) {
      a.age += dt; a.vy -= a.g * dt; a.x += a.vx * dt + (a.sway !== undefined ? Math.sin(a.age * 2 + a.sway) * dt * .8 : 0); a.y += a.vy * dt; a.z += a.vz * dt; a.turn += a.twist * dt;
      if (a.drop && a.y < height(a.x, a.z, s.t, s.A)) {
        const near = Math.hypot(a.x - s.x, a.z - s.z); a.gone = true;
        s.shake = Math.max(s.shake, Math.min(1.4, 16 / Math.max(8, near))); s.vy += 5;
        sfx('crash', { p: .55 }); const b = add({ img: 'burst', side: 0, y: 0, ahead: 0, size: 13, life: .75, column: true }); b.x = a.x; b.z = a.z; b.y = height(a.x, a.z, s.t, s.A);
      }
      if (a.rock && !a.passed && a.z - s.z < 4) { a.passed = true; s.shake = Math.max(s.shake, .9); }
    }
    for (let i = actors.length - 1; i >= 0; i--) if (actors[i].gone || actors[i].age > actors[i].life) { actors[i].el.remove(); actors.splice(i, 1); }
  }

  // ---------- the ship ----------
  const s = {};
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  function reset(calm, place = 'lotus', mood) {
    clear();
    const leg = LEGS[place];
    Object.assign(s, { leg, t: calm ? 40 : 3.4, clock: 0, x: 0, z: 0, y: 0, vy: 0, v: calm ? .6 : 3, A: calm ? .32 : .7, pitch: 0, roll: 0, yaw: 0, spin: 0, turnRate: 0, shake: 0, air: false, airTime: 0, rush: 0, slow: 1, calm, over: false, drops: [], hits: 0, gale: 0, fall: 0, surf: 0, lean: 0, cue: 0, mood: mood || leg.mood });
    const m = MOODS[s.mood]; s.look = { tint: [...m.tint], fog: [...m.fog], sky: [...m.sky], glow: m.glow };
    s.y = s.water = height(0, 0, s.t, s.A);
    if (!calm && leg.start) leg.start();
  }
  const to = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
  function splash(power) {
    s.hits++; s.shake = Math.min(1.5, power);
    root.dispatchEvent(new CustomEvent('hit', { detail: power }));
    const n = Math.round(22 + 26 * power);
    for (let i = 0; i < n; i++) {
      const side = Math.random() < .5 ? -1 : 1, a = (.15 + Math.random() * .75) * Math.PI / 2;
      s.drops.push({ x: 1040 + side * (90 + Math.random() * 420), y: 930 + Math.random() * 140, vx: side * Math.cos(a) * (300 + Math.random() * 900), vy: -Math.sin(a) * (700 + Math.random() * 900), r: 4 + Math.random() * 10, grow: .5 + Math.random() * .9, life: 1.1 });
    }
  }
  function step(real) {
    s.clock += real;
    const c = s.clock, leg = s.leg, first = leg === LEGS.lotus;
    if (!s.calm) {
      s.A = to(s.A, leg.A(c), first ? 1.1 : 1.8, real); s.v = to(s.v, leg.v(c), first ? 1.2 : 2.2, real);
      while (leg.cues && leg.cues[s.cue] && c >= leg.cues[s.cue][0]) leg.cues[s.cue++][1]();
      if (leg.each) leg.each(c);
      if (!first && c >= leg.end && !s.over) { s.over = true; splash(1.5); }
    } else { s.A = to(s.A, .32, 2.6, real); s.v = to(s.v, .6, 2.2, real); s.spin = 0; s.gale = to(s.gale, 0, 2, real); }
    const m = MOODS[s.mood], k = 1 - Math.exp(-real * 3.5);
    s.look = { tint: mix(s.look.tint, m.tint, k), fog: mix(s.look.fog, m.fog, k), sky: mix(s.look.sky, m.sky, k), glow: s.look.glow + (m.glow - s.look.glow) * k };
    // time stretches while the ship hangs in the air
    s.slow = to(s.slow, s.air && s.airTime > .12 && s.airTime < .42 && s.A > 3 && first ? .3 : 1, 11, real);
    const dt = real * s.slow;
    s.turnRate = to(s.turnRate, s.spin, 3, dt); s.yaw += s.turnRate * dt;
    const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
    s.t += dt; s.x += s.v * sy * dt; s.z += s.v * cy * dt;
    const at = (side, ahead) => height(s.x + side * cy + ahead * sy, s.z + ahead * cy - side * sy, s.t, s.A);
    const water = (at(0, -3) + at(0, 0) + at(0, 4)) / 3, rise = (water - s.water) / Math.max(dt, .001);
    s.water = water; s.vy -= 27 * dt; s.y += s.vy * dt;
    if (s.y <= water) {
      if (s.air && s.airTime > .2 && s.vy - rise < -4 && !s.over) splash(Math.min(first ? 1.5 : 1, (rise - s.vy) / 13));
      s.y = water; s.vy = Math.max(-14, Math.min(11.5, rise)); s.air = false; s.airTime = 0;
    } else if (s.y - water > .35) { s.air = true; s.airTime += dt; }
    const slope = s.air ? Math.atan2(s.vy, s.v + 6) * .55 : Math.atan((at(0, 6) - at(0, -4)) / 10) * .72;
    if (s.fall) s.fall = Math.min(1.4, s.fall + real);
    s.lean = to(s.lean, s.surf, 1.6, real);
    s.pitch = to(s.pitch, slope - .2 * s.lean - (s.fall ? .5 : 0), s.air ? 3.2 : 6.5, dt);
    s.roll = to(s.roll, Math.atan((at(4, 1) - at(-4, 1)) / 8) * .8 + Math.sin(s.t * .9) * .035 * Math.min(1, s.A / 3) - s.turnRate * .055, 4, dt);
    s.rush = to(s.rush, s.calm ? (s.puff || 0) : s.fall ? 1 : Math.min(1, Math.max(0, (s.v - 9) / 24 + Math.max(0, -s.vy - 1) / 11 + (s.air ? .3 : 0) + s.gale * .5)), 7, real);
    s.shake = to(s.shake, 0, 5.5, real);
    for (const p of s.drops) { p.vy += 1900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r *= 1 + p.grow * dt; p.life -= dt; }
    s.drops = s.drops.filter((p) => p.life > 0 && p.y < H + 100);
    play(dt);
  }

  // ---------- putting it on screen ----------
  function lines(vx, vy) {
    if (s.rush < .12) return;
    const n = Math.round(130 * s.rush);
    // in the gale the lines blow sideways instead of rushing at you
    if (s.gale > .3) for (let i = 0; i < 60 * s.gale; i++) {
      const y = Math.random() * H * .8, x = Math.random() * W * 1.2 - 200, l = 260 + Math.random() * 700, w = 1.5 + Math.random() * 4;
      g.fillStyle = i % 3 ? 'rgba(236,240,236,.75)' : 'rgba(20,28,36,.6)'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - w - 14, x + l, y - 6); g.quadraticCurveTo(x + l / 2, y + w - 14, x, y); g.fill();
    }
    if (s.gale > .3) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r0 = (470 + Math.random() * 430) * (1.4 - .55 * s.rush), r1 = 1700, w = (.003 + Math.random() * .010) * (.45 + s.rush);
      const px = (r, b) => [vx + r * Math.cos(a + b) * 1.25, vy + r * Math.sin(a + b)];
      if (Math.sin(a) > .35 && Math.random() < .75) continue;
      g.fillStyle = i % 3 ? 'rgba(251,246,230,.9)' : 'rgba(29,45,52,.75)';
      g.beginPath(); g.moveTo(...px(r0, 0)); g.lineTo(...px(r1, -w)); g.lineTo(...px(r1, w)); g.fill();
    }
  }
  // ---------- the crew: hands stay on the oars, arms follow the hands ----------
  let beat = 0;
  const mates = [...root.querySelectorAll('.mate')].map((el, i) => ({ el, i, k: +el.dataset.k, x: +el.dataset.x, y: +el.dataset.y, lx: +el.dataset.lx, ly: +el.dataset.ly, d: +el.dataset.d, body: el.querySelector('.body'), oar: el.querySelector('.oarfp'), faces: el.querySelectorAll('.body img'), arms: el.querySelectorAll('path'), fists: el.querySelectorAll('circle') }));
  function crew(real) {
    const work = Math.min(1, .3 + s.v / 20), scared = !s.calm && (s.air || s.shake > .45 || s.fall > 0 || s.gale > .5 && s.clock < 5.2);
    beat += real * (1.3 + 4.6 * work); s.beat = beat;
    for (const m of mates) {
      const p = beat - (m.i % 3) * .22, pull = Math.sin(p) * work, lift = Math.cos(p) * work, { k, d } = m;
      // the oar swings on the rail, and its handle is where the hands are
      const angle = -17 + 9 * lift, a = angle * Math.PI / 180, reach = 118 * k * (1 - .13 * pull);
      m.oar.style.transform = `translate(${m.lx}px, ${m.ly}px) scale(${d * k * .72}, ${k * .72}) rotate(${-angle}deg) scaleX(${(1 - .13 * pull).toFixed(3)})`;
      const hx = m.lx + d * Math.cos(a) * reach, hy = m.ly - Math.sin(a) * reach;
      const sway = 5 * k * pull, bob = (scared ? -5 : 0) * k - 3 * k * Math.abs(pull);
      m.body.style.transform = `translate(${m.x}px, ${m.y}px) scale(${k}) translateY(${(bob / k).toFixed(2)}px) rotate(${(d * -5 * pull).toFixed(2)}deg)`;
      m.faces[0].style.opacity = scared ? 0 : 1; m.faces[1].style.opacity = scared ? 1 : 0;
      [-1, 1].forEach((side, j) => {
        const sx = m.x + side * 30 * k + d * sway * .4, sy = m.y - 50 * k + bob, gx = hx + side * 13 * k, gy = hy + side * d * -3 * k, ex = (sx + gx) / 2 + side * 17 * k, ey = (sy + gy) / 2 + 17 * k;
        const path = `M${sx.toFixed(1)} ${sy.toFixed(1)}Q${ex.toFixed(1)} ${ey.toFixed(1)} ${gx.toFixed(1)} ${gy.toFixed(1)}`;
        m.arms[j * 2].setAttribute('d', path); m.arms[j * 2 + 1].setAttribute('d', path);
        m.fists[j].setAttribute('cx', gx); m.fists[j].setAttribute('cy', gy);
      });
    }
  }
  function draw(real) {
    const jx = s.shake * (Math.random() - .5) * 46, jy = s.shake * (Math.random() - .5) * 60;
    const pitch = BASE + s.pitch, eye = [s.x, s.y + 3.3 + 2.4 * s.lean, s.z], L = s.look, sink0 = s.fall ? s.fall * s.fall * 1500 : 0;
    if (gl) {
      gl.viewport(0, 0, sea.width, sea.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(U.cam, ...eye); gl.uniform3f(U.turn, pitch, s.roll, s.yaw); gl.uniform4f(U.tint, ...L.tint); gl.uniform4f(U.fog, ...L.fog); gl.uniform1f(U.T, s.t); gl.uniform1f(U.A, s.A);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    }
    const drop = F * Math.tan(pitch) + H / 2 - HORIZON, deg = -s.roll * 180 / Math.PI;
    $('#heaven').style.transform = `translate(${jx}px, ${jy}px) rotate(${deg.toFixed(2)}deg) translate(${(Math.sin(s.yaw) * -700).toFixed(1)}px, ${(drop - sink0).toFixed(1)}px)`;
    $('#dusk').style.background = `rgba(${L.sky.slice(0, 3).map(Math.round)}, ${L.sky[3].toFixed(3)})`;
    // whatever is above the painted sky matches it
    root.style.background = s.fall ? '#17161f' : `rgb(${mix([195, 211, 204], L.sky.slice(0, 3), L.sky[3]).map(Math.round)})`;
    $('#glow').style.opacity = L.glow.toFixed(3);
    sea.style.transform = `translate(${jx}px, ${jy - sink0}px)`;
    // place the rocks, ghosts and dolphins where they stand in the waves
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(s.roll), sr = Math.sin(s.roll), cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
    for (const a of actors) {
      const dx = a.x - eye[0], dz = a.z - eye[2], dy = a.y - eye[1], lx = dx * cy - dz * sy, lz = dx * sy + dz * cy;
      const y1 = dy * cp - lz * sp, z1 = dy * sp + lz * cp, x2 = lx * cr + y1 * sr, y2 = -lx * sr + y1 * cr;
      if (z1 < 1.6 || !a.el.naturalWidth) { a.el.style.visibility = 'hidden'; continue; }
      const k = a.size * F / z1 / a.el.naturalWidth, grow = a.column ? Math.sin(Math.min(1, a.age / a.life) * Math.PI) : 1;
      const turn = a.dive ? -Math.atan2(a.vy, 12) * 57 * (a.flip ? -1 : 1) : a.turn;
      a.el.style.visibility = 'visible'; a.el.style.zIndex = Math.max(1, Math.round(1500 - z1));
      a.el.style.opacity = a.faint ? Math.min(.85, a.age * 2, (a.life - a.age) * 2).toFixed(2) : a.shade ? .5 : a.sway !== undefined ? Math.min(1, a.age * 3).toFixed(2) : 1;
      a.el.style.transform = `translate(${(W / 2 + x2 * F / z1 + jx).toFixed(1)}px, ${(H / 2 - y2 * F / z1 + jy - sink0).toFixed(1)}px) translate(-50%, ${a.column ? -100 : -50}%) rotate(${turn.toFixed(1)}deg) scale(${(k * (a.flip ? -1 : 1)).toFixed(4)}, ${(k * grow).toFixed(4)})`;
      a.el.style.transformOrigin = a.column ? '50% 100%' : '50% 50%';
    }
    // the deck is what you stand on, so it barely moves: it only lags a little behind the ship
    const sink = s.calm ? 34 : 4;
    s.sink = s.sink === undefined ? sink : to(s.sink, sink, 1.6, real);
    $('#deck').style.transform = `translate(${jx * .5}px, ${(s.sink - s.pitch * 95 + jy * .8 + (s.air ? -14 : 0)).toFixed(1)}px) rotate(${(s.roll * 16).toFixed(2)}deg)`;
    crew(real);
    // your own arm: always straight ahead, at the prow
    s.jolt = to(s.jolt || 0, s.air ? -22 : 0, 7, real);
    $('#point').style.transform = `translate(${(s.roll * 40).toFixed(1)}px, ${(s.jolt - s.pitch * 45 + 4 * Math.sin(beat * .45)).toFixed(1)}px) rotate(${(-102 + s.roll * 8).toFixed(2)}deg) scale(.92)`;
    g.setTransform(.75, 0, 0, .75, 0, 0); g.clearRect(0, 0, W, H);
    lines(1040, HORIZON + drop * .6);
    g.lineWidth = 3.4; g.strokeStyle = '#2a1d17';
    for (const p of s.drops) {
      const a = Math.atan2(p.vy, p.vx), l = 1 + Math.min(1.6, Math.hypot(p.vx, p.vy) / 900);
      g.save(); g.translate(p.x, p.y); g.rotate(a); g.scale(l, 1); g.beginPath(); g.moveTo(-p.r * 1.5, 0); g.quadraticCurveTo(-p.r * .2, -p.r, p.r * .5, -p.r * .8); g.arc(p.r * .3, 0, p.r * .82, -1.3, 1.3); g.quadraticCurveTo(-p.r * .2, p.r, -p.r * 1.5, 0); g.closePath();
      g.fillStyle = '#fbf6e6'; g.fill(); g.stroke(); g.restore();
    }
  }
  reset(true);
  return { s, size, reset, step, draw };
}
