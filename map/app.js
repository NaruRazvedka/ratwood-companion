/* SPDX-License-Identifier: AGPL-3.0-or-later */
// The Ratwood map: draws the game's maps from map/data with WebGL2. Each level is a grid of tile stacks
// (built by tools/map/build-map.py); lighting follows the game's own formula and is baked into a small
// texture per level and light mode.
(async function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const TILE = 32;
  const SUN = { day: [0.867, 0.843, 0.741], night: [0.15, 0.17, 0.27] }; // daytime "#ddd7bd"; night adds faint moonlight so outdoors is not pitch black
  const status = text => { $('status').textContent = text; };
  // broad zones that cover most of a map: named only when zone colours are on
  const GENERIC = /^(indoors|roofs?|caves?|mountains?|keep unbuildable)$/i;
  const plain = name => !state.show.zones && GENERIC.test(name.trim());
  const view = $('view'), canvas = $('canvas');
  const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true });
  if (!gl) { status('This map needs WebGL 2, which this browser does not offer.'); return; }

  let index;
  try { index = await (await fetch('data/index.json')).json(); }
  catch { status('The map data could not be loaded.'); return; }

  const state = { map: Object.keys(index.maps)[0], z: 0, light: 'day', show: { objects: true, creatures: false, below: true, zones: false, names: true, links: true, motion: true }, cx: 0, cy: 0, zoom: 1 };
  readHash();

  // ---------- GL ----------
  function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; }
  function program(vs, fs) { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; }
  const common = `uniform vec2 uCenter; uniform float uZoom; uniform vec2 uViewport;
    vec4 place(vec2 world){ vec2 s = floor((world - uCenter) * uZoom + 0.5 * uViewport + 0.5) - 0.5 * uViewport; return vec4(s.x * 2.0 / uViewport.x, -s.y * 2.0 / uViewport.y, 0.0, 1.0); }`;
  const spriteProgram = program(`#version 300 es
    layout(location=0) in vec2 corner; layout(location=1) in vec4 rect; layout(location=2) in vec4 uvr; layout(location=3) in vec2 extra; layout(location=4) in vec4 color; layout(location=5) in vec2 anim;
    uniform vec2 uAtlas; uniform highp sampler2D uAnim; uniform float uTime; ${common}
    out vec3 vUV; out vec4 vColor; out vec2 vWorld; out float vShade;
    vec4 frameAt(int i){ return texelFetch(uAnim, ivec2(i % 1024, i / 1024), 0); }
    void main(){ vec2 world = rect.xy + corner * rect.zw; gl_Position = place(world);
      vec2 at = uvr.xy; float page = extra.x;
      // animated sprites: pick the frame from one shared clock, so anything scrolled into view is already in step
      if (anim.y > 0.0) { int s = int(anim.x), n = int(anim.y); float t = mod(uTime, frameAt(s + n - 1).w);
        for (int i = 0; i < 64; i++) { if (i >= n) break; vec4 f = frameAt(s + i); if (t < f.w || i == n - 1) { at = f.xy; page = f.z; break; } } }
      vUV = vec3((at + corner * uvr.zw) / uAtlas, page); vColor = color; vWorld = world; vShade = extra.y; }`,
  `#version 300 es
    precision highp float; precision highp sampler2DArray;
    uniform sampler2DArray uTex; uniform sampler2D uLight; uniform int uLit; uniform vec2 uLightSize; uniform float uLift;
    in vec3 vUV; in vec4 vColor; in vec2 vWorld; in float vShade; out vec4 o;
    void main(){ vec4 t = texture(uTex, vUV) * vColor; if (t.a < 0.004) discard; vec3 c = t.rgb * vShade;
      if (uLit == 1) c *= texture(uLight, (vWorld / ${TILE}.0 + 0.5) / uLightSize).rgb;
      // the game's sprites are very dark; this curve lifts shadows and leaves bright colours alone
      if (uLift > 0.0) c = (1.0 - exp(-uLift * c)) / (1.0 - exp(-uLift));
      o = vec4(c * t.a, t.a); }`);
  const zoneProgram = program(`#version 300 es
    layout(location=0) in vec2 corner; uniform vec2 uSize; ${common} out vec2 vWorld;
    void main(){ vWorld = corner * uSize * ${TILE}.0; gl_Position = place(vWorld); }`,
  `#version 300 es
    precision highp float; precision highp usampler2D;
    uniform usampler2D uArea; uniform sampler2D uPalette; uniform vec2 uSize; uniform float uLine;
    in vec2 vWorld; out vec4 o;
    uint at(vec2 w){ ivec2 t = ivec2(floor(w / ${TILE}.0)); if (t.x < 0 || t.y < 0 || t.x >= int(uSize.x) || t.y >= int(uSize.y)) return 0u; return texelFetch(uArea, t, 0).r; }
    void main(){ uint id = at(vWorld); if (id == 0u) discard;
      vec4 c = texelFetch(uPalette, ivec2(int(id), 0), 0); if (c.a == 0.0) discard;
      bool edge = at(vWorld + vec2(uLine, 0.0)) != id || at(vWorld - vec2(uLine, 0.0)) != id || at(vWorld + vec2(0.0, uLine)) != id || at(vWorld - vec2(0.0, uLine)) != id;
      float a = edge ? 0.85 : 0.26; o = vec4(c.rgb * a, a); }`);

  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const spriteVAO = gl.createVertexArray(), zoneVAO = gl.createVertexArray(), instanceBuffer = gl.createBuffer();
  const STRIDE = 52; // rect 4f, uv 4f, page+shade 2f, colour 4 bytes, animation start+count 2f
  gl.bindVertexArray(spriteVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
  [[1, 4, 0], [2, 4, 16], [3, 2, 32]].forEach(([loc, n, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE, off); gl.vertexAttribDivisor(loc, 1); });
  gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, STRIDE, 40); gl.vertexAttribDivisor(4, 1);
  gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, STRIDE, 44); gl.vertexAttribDivisor(5, 1);
  gl.bindVertexArray(zoneVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  // atlas pages as one texture array
  const atlasW = Math.max(...index.atlas.map(p => p.width)), atlasH = Math.max(...index.atlas.map(p => p.height));
  const atlas = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas);
  // mipmaps keep the zoomed-out map from sparkling; close up it stays pixel-sharp
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 6, gl.RGBA8, atlasW, atlasH, index.atlas.length);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  await Promise.all(index.atlas.map((page, n) => new Promise((resolve, reject) => {
    const img = new Image(); img.onload = () => { gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, n, img.width, img.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, img); resolve(); };
    img.onerror = reject; img.src = 'data/' + page.file + '?v=' + index.revision.slice(0, 12);
  }))).catch(() => status('The map sprites could not be loaded.'));
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  const sprites = index.sprites;
  // animation frames: one texel per frame (atlas x, y, page, time it ends in tenths of a second)
  const animOf = new Map(), frames = [];
  sprites.forEach((sp, i) => {
    if (!sp.frames) return;
    let t = 0; const start = frames.length / 4;
    sp.frames.forEach((f, k) => { t += sp.delays[k] || 1; frames.push(sprites[f].x, sprites[f].y, sprites[f].page, t); });
    animOf.set(i, [start, sp.frames.length]);
  });
  const animRows = Math.max(1, Math.ceil(frames.length / 4 / 1024)), animData = new Float32Array(1024 * animRows * 4); animData.set(frames);
  const animTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, animTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1024, animRows, 0, gl.RGBA, gl.FLOAT, animData);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  // ---------- data ----------
  const levels = new Map();
  async function level(map, z) {
    const key = map + z;
    if (!levels.has(key)) levels.set(key, (async () => {
      const meta = index.maps[map].levels[z];
      let buf = await (await fetch('data/' + meta.file + '?v=' + index.revision.slice(0, 12))).arrayBuffer();
      const head = new Uint8Array(buf, 0, 2);
      if (head[0] === 0x1f && head[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const types = { cells: Uint32Array, areas: Uint16Array, flags: Uint8Array, stackStart: Uint32Array, sprite: Uint32Array, dx: Int16Array, dy: Int16Array, color: Uint32Array, order: Float32Array, kind: Uint8Array, lightXY: Uint16Array, lightRange: Float32Array, lightColor: Uint32Array };
      const lv = { lights: {} };
      for (const [name, [offset, length]] of Object.entries(meta.sections)) lv[name] = new types[name](buf, offset, length);
      return lv;
    })());
    return levels.get(key);
  }

  // ---------- drawing state ----------
  let drawCount = 0, lightTex = null, areaTex = null, paletteTex = null, current = null, labels = [];
  const lightCache = new Map();
  // the place a guide link opened: only its own areas get a colour, so the zone layer outlines just that place
  let placePal = null, placeKey = '';
  function placePalette() {
    const m = index.maps[state.map], key = state.map + '|' + place.name;
    if (key !== placeKey) {
      const pal = new Uint8Array((m.areas.length + 1) * 4);
      m.areas.forEach((a, n) => { if (a.name.toLowerCase() === place.name.toLowerCase()) pal.set([226, 177, 124, 255], (n + 1) * 4); });
      if (placePal) gl.deleteTexture(placePal);
      placePal = texture(m.areas.length + 1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pal, gl.NEAREST); placeKey = key;
    }
    return placePal;
  }

  async function rebuild() {
    const m = index.maps[state.map], W = m.width, H = m.height;
    status('Loading the map…');
    const all = await Promise.all(m.levels.map((_, z) => level(state.map, z)));
    const lv = all[state.z];
    const areaAt = (z, x, y) => { const id = all[z - 1].areas[(y - 1) * W + x - 1]; return id ? m.areas[id - 1].name : ''; };
    const links = (m.links || []).filter(l => l.z === state.z + 1).map(l => {
      if (!l.to) return { ...l, text: (l.name ? l.name + ' · ' : '') + 'leads off this map' };
      const [tx, ty, tz] = l.to, where = areaAt(tz, tx, ty);
      return { ...l, text: (where || l.name || 'passage') + (tz !== state.z + 1 ? ` (layer ${tz})` : ''), arrow: tz > state.z + 1 ? '↑' : tz < state.z + 1 ? '↓' : '→' };
    });
    const doors = new Map((m.doors || []).filter(d => d[2] === state.z + 1).map(([x, y, , name]) => [x + ',' + y, name]));
    current = { m, lv, W, H, links, doors };
    // every visible sprite of this level, plus what shows through open space from the levels below
    const list = [];
    const push = (L, i, depth) => {
      const s = L.cells[i];
      for (let k = L.stackStart[s]; k < L.stackStart[s + 1]; k++) {
        const kind = L.kind[k];
        if ((kind === 1 && !state.show.objects) || (kind === 2 && !state.show.creatures)) continue;
        list.push(L, k, i, depth);
      }
    };
    for (let i = 0; i < W * H; i++) {
      if (lv.flags[i] & 8) continue;
      if (state.show.below && lv.flags[i] & 4) for (let d = 1, below = state.z - 1; below >= 0; d++, below--) {
        const B = all[below]; if (B.flags[i] & 8) break;
        push(B, i, d); if (!(B.flags[i] & 4)) break;
      }
      push(lv, i, 0);
    }
    const n = list.length / 4, keys = new Float64Array(n), idx = new Uint32Array(n);
    for (let j = 0; j < n; j++) {
      const L = list[j * 4], k = list[j * 4 + 1], i = list[j * 4 + 2], depth = list[j * 4 + 3];
      const row = H - 1 - Math.floor(i / W), col = i % W;
      // lower levels first; then the game's plane and layer; then north before south, west before east
      keys[j] = ((10 - depth) * 1e8 + Math.round((L.order[k] + 2000) * 1e3)) * 1e6 + row * 1e3 + col + (k - L.stackStart[L.cells[i]]) / 100;
      idx[j] = j;
    }
    idx.sort((a, b) => keys[a] - keys[b]);
    const data = new ArrayBuffer(n * STRIDE), f = new Float32Array(data), u = new Uint32Array(data), moving = [];
    for (let o = 0; o < n; o++) {
      const j = idx[o], L = list[j * 4], k = list[j * 4 + 1], i = list[j * 4 + 2], depth = list[j * 4 + 3];
      const sp = sprites[L.sprite[k]], x = i % W + 1, y = Math.floor(i / W) + 1, b = o * 13, a = animOf.get(L.sprite[k]);
      f[b] = (x - 1) * TILE + L.dx[k]; f[b + 1] = (H - y + 1) * TILE - sp.h - L.dy[k]; f[b + 2] = sp.w; f[b + 3] = sp.h;
      f[b + 4] = sp.x; f[b + 5] = sp.y; f[b + 6] = sp.w; f[b + 7] = sp.h; f[b + 8] = sp.page; f[b + 9] = Math.pow(0.62, depth);
      const c = L.color[k]; u[b + 10] = ((c >>> 24) | ((c >>> 16 & 255) << 8) | ((c >>> 8 & 255) << 16) | ((c & 255) << 24)) >>> 0;
      if (a) { f[b + 11] = a[0]; f[b + 12] = a[1]; moving.push(f[b], f[b + 1]); }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    drawCount = n; current.moving = moving;
    buildZones(); updateLight(); renderControls();
    status('');
    draw();
  }

  function texture(w, h, internal, format, type, pixels, filter) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, pixels);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, filter));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
    return t;
  }

  // ---------- zones ----------
  function hue(n) { const h = (n * 137.508) % 360, s = 0.55, l = 0.55, a = s * Math.min(l, 1 - l), f = k => { const q = (k + h / 30) % 12; return l - a * Math.max(-1, Math.min(q - 3, 9 - q, 1)); }; return [f(0), f(8), f(4)]; }
  function buildZones() {
    const { m, lv, W, H } = current, ids = new Uint16Array(W * H);
    const stats = new Map();
    for (let i = 0; i < W * H; i++) {
      if (lv.flags[i] & 8) continue;
      const id = lv.areas[i], x = i % W, y = Math.floor(i / W), row = H - 1 - y;
      ids[row * W + x] = id;
      if (!id) continue;
      let s = stats.get(id); if (!s) stats.set(id, s = { id, n: 0, sx: 0, sy: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1 });
      s.n++; s.sx += x; s.sy += row; s.x0 = Math.min(s.x0, x); s.x1 = Math.max(s.x1, x); s.y0 = Math.min(s.y0, row); s.y1 = Math.max(s.y1, row);
    }
    // a label sits on the zone's own tile nearest its middle
    for (const s of stats.values()) { s.cx = s.sx / s.n; s.cy = s.sy / s.n; s.best = 1e18; }
    for (let row = 0; row < H; row++) for (let x = 0; x < W; x++) { const s = stats.get(ids[row * W + x]); if (!s) continue; const d = (x - s.cx) ** 2 + (row - s.cy) ** 2; if (d < s.best) { s.best = d; s.lx = x; s.ly = row; } }
    labels = [...stats.values()].map(s => ({ ...s, name: m.areas[s.id - 1].name }));
    if (areaTex) gl.deleteTexture(areaTex);
    areaTex = texture(W, H, gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, ids, gl.NEAREST);
    const pal = new Uint8Array((m.areas.length + 1) * 4);
    m.areas.forEach((_, n) => { const c = hue(n + 1); pal.set([c[0] * 255, c[1] * 255, c[2] * 255, 255], (n + 1) * 4); });
    if (paletteTex) gl.deleteTexture(paletteTex);
    paletteTex = texture(m.areas.length + 1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pal, gl.NEAREST);
    renderLabels();
  }

  // ---------- lighting (the game's falloff, line of sight and sunlight spread) ----------
  function computeLight(lv, W, H, mode) {
    const CW = W + 1, CH = H + 1, R = new Float32Array(CW * CH), G = new Float32Array(CW * CH), B = new Float32Array(CW * CH), sunF = new Float32Array(CW * CH);
    const opaque = (x, y) => x < 1 || y < 1 || x > W || y > H || (lv.flags[(y - 1) * W + x - 1] & 1);
    const sky = (x, y) => x >= 1 && y >= 1 && x <= W && y <= H && (lv.flags[(y - 1) * W + x - 1] & 2);
    const corners = (x, y) => { const i0 = x - 1, j0 = H - y; return [j0 * CW + i0, j0 * CW + i0 + 1, (j0 + 1) * CW + i0, (j0 + 1) * CW + i0 + 1]; };
    const cornerXY = c => [c % CW + 0.5, H - Math.floor(c / CW) + 0.5];
    const los = (x0, y0, x1, y1) => { let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy, x = x0, y = y0;
      while (true) { if (x === x1 && y === y1) return true; if ((x !== x0 || y !== y0) && opaque(x, y)) return false; const e2 = 2 * err; if (e2 >= dy) { err += dy; x += sx; } if (e2 <= dx) { err += dx; y += sy; } } };
    const stamp = new Int32Array(CW * CH).fill(-1);
    // sunlight: sky tiles are fully lit; it spreads 3 tiles indoors from sky tiles on the border
    for (let y = 1; y <= H; y++) for (let x = 1; x <= W; x++) {
      if (!sky(x, y)) continue;
      for (const c of corners(x, y)) sunF[c] = 1;
      if (sky(x + 1, y) && sky(x - 1, y) && sky(x, y + 1) && sky(x, y - 1)) continue;
      const id = y * CW + x + 1e7;
      for (let ty = y - 3; ty <= y + 3; ty++) for (let tx = x - 3; tx <= x + 3; tx++) {
        if (opaque(tx, ty) || !los(x, y, tx, ty)) continue;
        for (const c of corners(tx, ty)) { if (stamp[c] === id) continue; stamp[c] = id; const [cx, cy] = cornerXY(c); const f = 1 - Math.min(1, Math.max(0, Math.sqrt(Math.max(0, (cx - x) ** 2 + (cy - y) ** 2 - 0.5)) / 3)); if (f > sunF[c]) sunF[c] = f; }
      }
    }
    const L = lv.lightXY.length / 2;
    for (let n = 0; n < L; n++) {
      const x = lv.lightXY[n * 2], y = lv.lightXY[n * 2 + 1], outer = lv.lightRange[n * 4], inner = lv.lightRange[n * 4 + 1], power = lv.lightRange[n * 4 + 2], curve = lv.lightRange[n * 4 + 3];
      const c32 = lv.lightColor[n], cr = (c32 >>> 24) / 255, cg = (c32 >>> 16 & 255) / 255, cb = (c32 >>> 8 & 255) / 255;
      const div = Math.max(outer - inner, 1), r = Math.ceil(outer);
      for (let ty = y - r; ty <= y + r; ty++) for (let tx = x - r; tx <= x + r; tx++) {
        if (opaque(tx, ty) || !los(x, y, tx, ty)) continue;
        for (const c of corners(tx, ty)) {
          if (stamp[c] === n) continue; stamp[c] = n;
          const [cx, cy] = cornerXY(c), v = Math.pow(Math.min(1, Math.max(0, (outer - Math.sqrt((cx - x) ** 2 + (cy - y) ** 2 + 1)) / div)), curve) * power;
          if (v > 0) { R[c] += v * cr; G[c] += v * cg; B[c] += v * cb; }
        }
      }
    }
    // shortcut: unlit places are pitch black in the game; a faint floor keeps their layout readable here
    const sun = SUN[mode], amb = 0.15, out = new Uint8Array(CW * CH * 4);
    for (let c = 0; c < CW * CH; c++) {
      out[c * 4] = Math.min(1, amb + sunF[c] * sun[0] + R[c]) * 255; out[c * 4 + 1] = Math.min(1, amb + sunF[c] * sun[1] + G[c]) * 255;
      out[c * 4 + 2] = Math.min(1, amb * 1.3 + sunF[c] * sun[2] + B[c]) * 255; out[c * 4 + 3] = 255;
    }
    return out;
  }
  function updateLight() {
    if (state.light === 'bright') return;
    const key = state.map + state.z + state.light;
    if (!lightCache.has(key)) lightCache.set(key, computeLight(current.lv, current.W, current.H, state.light));
    if (lightTex) gl.deleteTexture(lightTex);
    lightTex = texture(current.W + 1, current.H + 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, lightCache.get(key), gl.LINEAR);
  }

  // ---------- render ----------
  let frame = 0;
  // draw() asks for a full redraw (labels, marks, address); animation ticks only repaint the map
  let full = false;
  function draw() { full = true; if (!frame) frame = requestAnimationFrame(render); }
  // animation: redraw ten times a second, only while the tab is shown and something animated is on or near the screen
  let ticker = 0;
  function animating() {
    if (!state.show.motion || document.hidden || !current || !current.moving) return false;
    const hw = view.clientWidth / state.zoom, hh = view.clientHeight / state.zoom, m = current.moving; // half a screen of grace on every side
    for (let i = 0; i < m.length; i += 2) if (Math.abs(m[i] - state.cx) < hw + 8 * TILE && Math.abs(m[i + 1] - state.cy) < hh + 8 * TILE) return true;
    return false;
  }
  document.addEventListener('visibilitychange', draw);
  function render() {
    frame = 0; const whole = full; full = false;
    const dpr = window.devicePixelRatio || 1, w = Math.round(view.clientWidth * dpr), h = Math.round(view.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0.051, 0.039, 0.047, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!current) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const set = p => { gl.useProgram(p); gl.uniform2f(gl.getUniformLocation(p, 'uCenter'), state.cx, state.cy); gl.uniform1f(gl.getUniformLocation(p, 'uZoom'), state.zoom * dpr); gl.uniform2f(gl.getUniformLocation(p, 'uViewport'), w, h); };
    set(spriteProgram);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas); gl.uniform1i(gl.getUniformLocation(spriteProgram, 'uTex'), 0);
    gl.uniform2f(gl.getUniformLocation(spriteProgram, 'uAtlas'), atlasW, atlasH);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, animTex); gl.uniform1i(gl.getUniformLocation(spriteProgram, 'uAnim'), 2);
    gl.uniform1f(gl.getUniformLocation(spriteProgram, 'uTime'), state.show.motion ? performance.now() / 100 % 1e5 : 0);
    const lit = state.light !== 'bright' && lightTex;
    gl.uniform1i(gl.getUniformLocation(spriteProgram, 'uLit'), lit ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(spriteProgram, 'uLift'), +$('brightness').value);
    if (lit) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lightTex); gl.uniform1i(gl.getUniformLocation(spriteProgram, 'uLight'), 1); gl.uniform2f(gl.getUniformLocation(spriteProgram, 'uLightSize'), current.W + 1, current.H + 1); }
    gl.bindVertexArray(spriteVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, drawCount);
    const onlyPlace = place && !state.show.zones;
    if (state.show.zones || onlyPlace) {
      set(zoneProgram);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, areaTex); gl.uniform1i(gl.getUniformLocation(zoneProgram, 'uArea'), 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, onlyPlace ? placePalette() : paletteTex); gl.uniform1i(gl.getUniformLocation(zoneProgram, 'uPalette'), 1);
      gl.uniform2f(gl.getUniformLocation(zoneProgram, 'uSize'), current.W, current.H);
      gl.uniform1f(gl.getUniformLocation(zoneProgram, 'uLine'), Math.max(1, 2 / (state.zoom * dpr)));
      gl.bindVertexArray(zoneVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindVertexArray(null);
    clearTimeout(ticker);
    if (animating()) ticker = setTimeout(() => { if (!frame) frame = requestAnimationFrame(render); }, 100);
    if (whole) { renderLabels(); renderMarks(); writeHash(); }
  }

  function renderLabels() {
    const box = $('labels');
    if (!state.show.names || !current) { box.replaceChildren(); renderLinks(); return; }
    const w = view.clientWidth, h = view.clientHeight, cell = TILE * state.zoom, shown = [];
    const spans = [];
    for (const s of labels.sort((a, b) => b.n - a.n)) {
      if (s.n * cell * cell < 1800 || plain(s.name)) continue; // too small to name at this zoom, or too broad
      const sx = ((s.lx + 0.5) * TILE - state.cx) * state.zoom + w / 2, sy = ((s.ly + 0.5) * TILE - state.cy) * state.zoom + h / 2;
      if (sx < -100 || sy < -20 || sx > w + 100 || sy > h + 20) continue;
      const half = s.name.length * 4 + 8;
      if (shown.some(o => Math.abs(o[0] - sx) < half + o[2] && Math.abs(o[1] - sy) < 18)) continue; // keep labels from overlapping
      shown.push([sx, sy, half]);
      const span = document.createElement('span'); span.textContent = s.name; span.style.left = sx + 'px'; span.style.top = sy + 'px'; spans.push(span);
    }
    box.replaceChildren(...spans);
    renderLinks();
  }

  // passages (travel tiles): a chip at each that jumps to where it leads
  let arrival = null;
  function renderLinks() {
    const box = $('links'), w = view.clientWidth, h = view.clientHeight, out = [], placed = [];
    const at = (x, y) => [((x - 0.5) * TILE - state.cx) * state.zoom + w / 2, ((current.H - y + 0.5) * TILE - state.cy) * state.zoom + h / 2];
    if (current && state.show.links && state.zoom >= 0.35) for (const l of current.links) {
      const [sx, sy] = at(l.x, l.y);
      if (sx < -150 || sy < -10 || sx > w + 150 || sy > h + 40) continue;
      if (placed.some(([px, py]) => Math.abs(px - sx) < 22 && Math.abs(py - sy) < 22)) continue;
      placed.push([sx, sy]);
      const el = document.createElement(l.to ? 'button' : 'span');
      // a quiet arrow on the tile; the destination shows on hover or focus
      el.textContent = l.to ? l.arrow : '×'; el.dataset.label = l.to ? 'To ' + l.text : l.text; el.setAttribute('aria-label', el.dataset.label);
      el.style.left = sx + 'px'; el.style.top = sy + 'px';
      if (l.to) el.onclick = () => goToTile(...l.to); else el.className = 'off-map';
      out.push(el);
    }
    if (current && arrival && arrival.z === state.z + 1) {
      const ring = document.createElement('span'), [sx, sy] = at(arrival.x, arrival.y);
      ring.className = 'arrival'; ring.style.left = sx + 'px'; ring.style.top = sy + 'px'; out.push(ring);
    }
    box.replaceChildren(...out);
  }
  function goToTile(x, y, z) {
    state.cx = (x - 0.5) * TILE; state.cy = (current.H - y + 0.5) * TILE; state.zoom = Math.max(state.zoom, 1);
    arrival = { x, y, z }; setTimeout(() => { arrival = null; draw(); }, 1700);
    if (z - 1 !== state.z) { state.z = z - 1; rebuild(); } else draw();
  }

  // ---------- controls ----------
  function renderControls() {
    renderFind();
    $('map-switch').replaceChildren(...Object.entries(index.maps).map(([key, m]) => {
      const b = document.createElement('button'); b.textContent = m.title; b.setAttribute('aria-pressed', String(key === state.map));
      b.onclick = () => { if (key === state.map) return; find = null; place = null; renderFind(); state.map = key; state.z = index.maps[key].ground - 1; fit(); rebuild().then(indexZones); };
      return b;
    }));
    const m = index.maps[state.map];
    $('levels').replaceChildren(...m.levels.map((_, z) => z).reverse().map(z => {
      const b = document.createElement('button'), where = z + 1 === m.ground ? 'ground' : z + 1 < m.ground ? 'below ground' : 'upper floor';
      b.textContent = z + 1; b.title = `Layer ${z + 1} · ${where}`; b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', String(z === state.z)); if (z + 1 === m.ground) b.className = 'ground';
      b.onclick = () => setLevel(z);
      return b;
    }));
    $('level-up').disabled = state.z >= m.levels.length - 1; $('level-down').disabled = state.z <= 0;
    for (const b of document.querySelectorAll('[data-light]')) b.setAttribute('aria-pressed', String(b.dataset.light === state.light));
    for (const c of document.querySelectorAll('[data-show]')) c.checked = state.show[c.dataset.show];
    $('map-source').innerHTML = `Map from Ratwood <a href="https://github.com/Rotwood-Vale/Ratwood-2.0/tree/${index.revision}">${index.revision.slice(0, 7)}</a>`;
    zoneList();
  }
  function setLevel(z) { const n = index.maps[state.map].levels.length; z = Math.max(0, Math.min(n - 1, z)); if (z !== state.z) { state.z = z; rebuild(); } }
  // one entry per zone name; a zone spread over several levels opens on the current one if it is there, else where it is largest
  const levelsText = zs => zs.length === 1 ? `Layer ${zs[0]}` : zs.length === 2 ? `Layers ${zs[0]} & ${zs[1]}` : `Layers ${zs[0]}–${zs[zs.length - 1]}`;
  function zoneList() {
    const list = $('zone-list'), q = $('zone-search').value.trim().toLowerCase(), m = index.maps[state.map];
    const items = (m.zones || []).filter(g => (!q || g.name.toLowerCase().includes(q)) && !plain(g.name)).slice(0, 200);
    list.replaceChildren(...items.map(g => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.innerHTML = '<span></span><small></small>'; b.firstChild.textContent = g.name; b.lastChild.textContent = levelsText(g.parts.map(p => p.z + 1).sort((a, b) => a - b));
      b.onclick = () => { place = null; goTo(g.parts.find(p => p.z === state.z) || g.parts[0]); list.hidden = true; };
      li.append(b); return li;
    }));
    const squash = t => t.toLowerCase().replace(/[\s'-]+/g, ''), sq = squash(q); // "long sword" finds "longsword"
    const finds = q.length > 1 ? itemGroups().filter(g => squash(g.name).includes(sq)).slice(0, 40) : [];
    if (finds.length && !links) loadLinks().then(zoneList); // icons arrive with the guide's links, fetched on the first search
    if (finds.length && items.length) { const places = document.createElement('li'); places.className = 'group'; places.textContent = 'Places'; list.prepend(places); }
    for (const [label, mob] of [['Items', false], ['Creatures', true]]) {
      const some = finds.filter(g => g.mob === mob); if (!some.length) continue;
      const head = document.createElement('li'); head.className = 'group'; head.textContent = label;
      list.append(head, ...some.map(g => {
        const li = document.createElement('li'), b = document.createElement('button');
        b.innerHTML = '<span></span><small></small>'; b.firstChild.textContent = g.name; b.lastChild.textContent = g.spots.length + (g.spots.length === 1 ? ' spot' : ' spots');
        b.onclick = () => { showFind(g); list.hidden = true; search.blur(); };
        const e = linkFor(g.path); if (e && e[1]) { const img = document.createElement('img'); img.src = '../guide/assets/sprites/current/' + e[1]; img.alt = ''; img.className = 'find-icon'; b.prepend(img); }
        li.append(b); return li;
      }));
    }
    if (!items.length && !finds.length) {
      const li = document.createElement('li'); li.className = 'empty';
      li.textContent = !m.zones ? 'Loading zones…' : q.length > 1 && !itemData ? 'Loading items…' : 'Nothing by that name.';
      list.append(li);
    }
  }

  // ---------- item search: where an item can turn up, shown as marks until closed ----------
  let itemData = null, itemLoad = null, find = null, popSpot = null, links = null, place = null;
  // the guide's entry and sprite for each game type; a creature variant ("angry" mire crawler) uses its parent's
  const loadLinks = () => links ? Promise.resolve(links) : fetch('../guide/map-links.json?v=' + index.revision.slice(0, 12)).then(r => r.json()).catch(() => ({})).then(l => (links = l));
  const linkFor = p => { if (!links || !p) return null; while (!links[p] && p.startsWith('/mob/living/') && p.split('/').length > 4) p = p.slice(0, p.lastIndexOf('/')); return links[p] || null; };
  const icons = new Map();
  const iconFor = p => {
    const e = linkFor(p); if (!e || !e[1]) return null;
    let img = icons.get(e[1]); if (!img) { img = new Image(); img.onload = () => renderMarks(); img.src = '../guide/assets/sprites/current/' + e[1]; icons.set(e[1], img); }
    return img.complete && img.naturalWidth ? img : null;
  };
  const KIND = ['always here', 'may appear', 'in a container'];
  // the guide's adult toggle (same site, same storage) decides whether restricted items are searchable at all
  const adultOn = () => { try { return localStorage.getItem('ratwood-guide-adult') === 'on'; } catch { return false; } };
  function loadItems() {
    itemLoad = itemLoad || fetch('data/items.json?v=' + index.revision.slice(0, 12)).then(r => r.json()).then(d => { itemData = d; if (!$('zone-list').hidden) zoneList(); }).catch(() => {});
    return itemLoad;
  }
  function itemGroups() {
    if (!itemData) { loadItems(); return []; }
    const m = index.maps[state.map];
    if (!m.finds) {
      const by = new Map(), flat = itemData.maps[state.map] || [];
      for (let i = 0; i < flat.length; i += 6) {
        const [name, path, adult] = itemData.items[flat[i]];
        if (adult && !adultOn()) continue;
        let g = by.get(name); if (!g) by.set(name, g = { name, path, mob: path.startsWith('/mob'), spots: [] });
        g.spots.push({ x: flat[i + 1], y: flat[i + 2], z: flat[i + 3], kind: flat[i + 4], pct: flat[i + 5], from: itemData.sources?.[itemData.from?.[state.map]?.[i / 6]] || '' });
      }
      m.finds = [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
    }
    return m.finds;
  }
  function showFind(g) {
    find = g; place = null;
    if (!links) loadLinks().then(renderMarks);
    const onLayer = z => g.spots.filter(s => s.z === z).length;
    const z = onLayer(state.z + 1) ? state.z + 1 : [...new Set(g.spots.map(s => s.z))].sort((a, b) => onLayer(b) - onLayer(a))[0];
    // a specific item (a handful of fixed spots) is worth framing; a loot pool is only revealed where you are looking
    if (g.spots.length <= 12 && g.spots.every(s => s.kind !== 1)) {
      const here = g.spots.filter(s => s.z === z), H = index.maps[state.map].height;
      goTo({ z: z - 1, x0: Math.min(...here.map(s => s.x)) - 3, x1: Math.max(...here.map(s => s.x)) + 1, y0: Math.min(...here.map(s => H - s.y)) - 3, y1: Math.max(...here.map(s => H - s.y)) + 1 });
    } else if (z !== state.z + 1) setLevel(z - 1);
    renderFind(); draw();
  }
  function renderFind() {
    const bar = $('find-bar');
    if (popSpot && (!find || !find.spots.includes(popSpot))) { popSpot = null; $('mark-pop').hidden = true; }
    if (!find) { bar.hidden = true; return; }
    const counts = [0, 0, 0]; for (const s of find.spots) counts[s.kind]++;
    const layers = [...new Set(find.spots.map(s => s.z))].sort((a, b) => b - a);
    bar.replaceChildren();
    const title = document.createElement('strong'); title.textContent = find.name;
    const what = document.createElement('span'); what.className = 'find-kinds';
    what.innerHTML = counts.map((n, k) => n ? `<span class="k${k}"><i></i>${n} ${KIND[k]}</span>` : '').join('');
    const nav = document.createElement('span'); nav.className = 'find-layers';
    nav.append(...layers.map(z => {
      const b = document.createElement('button'), n = find.spots.filter(s => s.z === z).length;
      b.textContent = `Layer ${z} · ${n}`; b.setAttribute('aria-pressed', String(z === state.z + 1)); b.onclick = () => setLevel(z - 1);
      return b;
    }));
    const close = document.createElement('button'); close.className = 'find-close'; close.textContent = '×'; close.setAttribute('aria-label', 'Stop showing this item');
    close.onclick = () => { find = null; renderFind(); draw(); };
    bar.append(title, what, nav, close); bar.hidden = false;
  }
  function renderMarks() {
    const c = $('marks'), dpr = window.devicePixelRatio || 1, w = view.clientWidth, h = view.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const pop = $('mark-pop');
    if (popSpot) {
      const [px, py] = toScreen(popSpot);
      pop.hidden = popSpot.z !== state.z + 1 || px < 0 || py < 0 || px > w || py > h;
      pop.style.left = Math.min(px + 12, w - pop.offsetWidth - 8) + 'px'; pop.style.top = Math.min(py + 12, h - pop.offsetHeight - 8) + 'px';
    }
    if (!find || !current) return;
    const r = Math.max(5, Math.min(10, TILE * state.zoom * 0.28));
    for (const s of find.spots) {
      if (s.z !== state.z + 1) continue;
      const [sx, sy] = toScreen(s);
      if (sx < -r || sy < -r || sx > w + r || sy > h + r) continue;
      g.fillStyle = '#e2b17c33'; g.beginPath(); g.arc(sx, sy, r + 5, 0, Math.PI * 2); g.fill(); // soft halo so marks read at any zoom
      const icon = find.mob && iconFor(find.path); // a creature shows as itself, so a volf and a saiga are told apart at a glance
      if (icon) { const size = Math.max(24, Math.min(48, TILE * state.zoom)); g.imageSmoothingEnabled = false; g.drawImage(icon, sx - size / 2, sy - size / 2, size, size); continue; }
      g.lineWidth = 2; g.strokeStyle = '#1a0f14'; g.fillStyle = '#e2b17c';
      g.beginPath();
      if (s.kind === 2) g.rect(sx - r * 0.8, sy - r * 0.8, r * 1.6, r * 1.6); else g.arc(sx, sy, r, 0, Math.PI * 2);
      if (s.kind === 1) { g.globalAlpha = 0.45 + 0.55 * s.pct / 100; g.stroke(); g.strokeStyle = '#ffd9a8'; g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, r - 1, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
      else { g.fill(); g.stroke(); }
    }
  }
  const toScreen = s => [((s.x - 0.5) * TILE - state.cx) * state.zoom + view.clientWidth / 2, ((current.H - s.y + 0.5) * TILE - state.cy) * state.zoom + view.clientHeight / 2];
  // a click on a mark opens a small card: icon, odds and a way to the guide entry; the map stays put
  async function openMark(cx, cy) {
    if (!find || !current) return false;
    const r = Math.max(5, Math.min(10, TILE * state.zoom * 0.28)) + 4;
    let best = null, bd = r * r;
    for (const s of find.spots) {
      if (s.z !== state.z + 1) continue;
      const [sx, sy] = toScreen(s), d = (sx - cx) ** 2 + (sy - cy) ** 2;
      if (d <= bd) { best = s; bd = d; }
    }
    if (!best) return false;
    await loadLinks();
    const entry = linkFor(find.path), pop = $('mark-pop');
    // where it comes from, in plain words: "mid tier general loot spawnerx3" reads "mid tier loot"
    const label = /horny|lewd/i.test(best.from) && !adultOn() ? '' : best.from.replace(/\s*(spawner|loot drop)(x\d+)?$/i, '').replace(/\bgeneral /i, '');
    const from = /^object$/i.test(label) ? '' : label; // "object spawner" says nothing
    const oneIn = best.pct >= 100 ? '' : `1 in ${Math.round(100 / best.pct)}`;
    const odds = best.kind === 2 ? [from ? 'In a ' + from : 'In a container', oneIn].filter(Boolean).join(' · ') : [oneIn || 'Always', from && 'from ' + from].filter(Boolean).join(' · ');
    pop.replaceChildren();
    if (entry && entry[1]) { const img = document.createElement('img'); img.src = '../guide/assets/sprites/current/' + entry[1]; img.alt = ''; pop.append(img); }
    const text = document.createElement('div'), name = document.createElement('strong'), chance = document.createElement('span');
    name.textContent = find.name; chance.textContent = odds; text.append(name, chance);
    if (entry) { const a = document.createElement('a'); a.href = '../guide/#topic=' + encodeURIComponent(entry[0]); a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Guide entry →'; text.append(a); }
    pop.append(text); popSpot = best; renderMarks();
    return true;
  }
  async function indexZones() {
    const m = index.maps[state.map];
    if (m.zones) return;
    const all = await Promise.all(m.levels.map((_, z) => level(state.map, z)));
    const groups = new Map();
    all.forEach((lv, z) => {
      const W = m.width, H = m.height, stats = new Map();
      for (let i = 0; i < W * H; i++) {
        if (lv.flags[i] & 8 || !lv.areas[i]) continue;
        const id = lv.areas[i], x = i % W, row = H - 1 - Math.floor(i / W);
        let s = stats.get(id); if (!s) stats.set(id, s = { z, n: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1 });
        s.n++; s.x0 = Math.min(s.x0, x); s.x1 = Math.max(s.x1, x); s.y0 = Math.min(s.y0, row); s.y1 = Math.max(s.y1, row);
      }
      for (const [id, s] of stats) {
        if (s.n < 4) continue;
        const name = m.areas[id - 1].name, g = groups.get(name) || { name, parts: [] }, same = g.parts.find(p => p.z === z);
        if (!same) g.parts.push(s); else if (same.n < s.n) g.parts[g.parts.indexOf(same)] = s;
        groups.set(name, g);
      }
    });
    for (const g of groups.values()) g.parts.sort((a, b) => b.n - a.n);
    m.zones = [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
    zoneList();
  }
  function goTo(s) {
    const w = view.clientWidth, h = view.clientHeight;
    state.cx = (s.x0 + s.x1 + 1) / 2 * TILE; state.cy = (s.y0 + s.y1 + 1) / 2 * TILE;
    state.zoom = Math.max(0.25, Math.min(3, Math.min(w / ((s.x1 - s.x0 + 5) * TILE), h / ((s.y1 - s.y0 + 5) * TILE))));
    if (s.z !== state.z) { state.z = s.z; rebuild(); } else draw();
  }
  function fit() {
    const m = index.maps[state.map], w = view.clientWidth, h = view.clientHeight;
    state.cx = m.width * TILE / 2; state.cy = m.height * TILE / 2;
    state.zoom = Math.max(0.02, Math.min(w / (m.width * TILE), h / (m.height * TILE)));
  }
  const minZoom = () => { const m = index.maps[state.map]; return Math.min(0.5, Math.min(view.clientWidth / (m.width * TILE), view.clientHeight / (m.height * TILE)) * 0.8); };
  function zoomAt(factor, sx, sy) {
    const w = view.clientWidth, h = view.clientHeight, wx = state.cx + (sx - w / 2) / state.zoom, wy = state.cy + (sy - h / 2) / state.zoom;
    state.zoom = Math.max(minZoom(), Math.min(8, state.zoom * factor));
    state.cx = wx - (sx - w / 2) / state.zoom; state.cy = wy - (sy - h / 2) / state.zoom; draw();
  }

  $('brightness').oninput = draw;
  for (const b of document.querySelectorAll('[data-light]')) b.onclick = () => { state.light = b.dataset.light; updateLight(); renderControls(); draw(); };
  for (const c of document.querySelectorAll('[data-show]')) c.onchange = () => {
    state.show[c.dataset.show] = c.checked;
    if (['objects', 'creatures', 'below'].includes(c.dataset.show)) rebuild(); else { if (c.dataset.show === 'zones') zoneList(); draw(); }
  };
  const search = $('zone-search'), results = $('zone-list');
  search.oninput = () => { zoneList(); results.hidden = false; };
  search.onfocus = () => { loadItems(); zoneList(); results.hidden = false; };
  search.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); if (results.hidden && find) { find = null; renderFind(); draw(); } results.hidden = true; search.blur(); }
    else if (e.key === 'Enter') results.querySelector('button')?.click();
    else if (e.key === 'ArrowDown') { e.preventDefault(); results.hidden = false; results.querySelector('button')?.focus(); }
  };
  results.onkeydown = e => {
    const items = [...results.querySelectorAll('button')], i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); (items[i + (e.key === 'ArrowDown' ? 1 : -1)] || search).focus(); }
    else if (e.key === 'Escape') { results.hidden = true; search.focus(); }
  };
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.zone-finder')) results.hidden = true; if (!e.target.closest('.layers')) setLayers(false); }, true);
  const setLayers = open => { $('layers-panel').hidden = !open; $('layers-toggle').setAttribute('aria-expanded', String(open)); };
  $('layers-toggle').onclick = () => setLayers($('layers-panel').hidden);
  $('level-up').onclick = () => setLevel(state.z + 1);
  $('level-down').onclick = () => setLevel(state.z - 1);
  for (const el of document.querySelectorAll('.float')) for (const t of ['pointerdown', 'wheel', 'keydown']) el.addEventListener(t, e => e.stopPropagation(), t === 'wheel' ? { passive: true } : false);
  $('links').addEventListener('pointerdown', e => e.stopPropagation());
  $('zoom-in').onclick = () => zoomAt(1.5, view.clientWidth / 2, view.clientHeight / 2);
  $('zoom-out').onclick = () => zoomAt(1 / 1.5, view.clientWidth / 2, view.clientHeight / 2);
  view.addEventListener('wheel', e => { e.preventDefault(); const r = view.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  const pointers = new Map(); let pinch = 0;
  let press = null;
  view.addEventListener('pointerdown', e => { press = pointers.size ? null : [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); view.classList.add('dragging'); if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  view.addEventListener('pointermove', e => {
    const r = view.getBoundingClientRect();
    if (!pointers.has(e.pointerId)) { hover(e.clientX - r.left, e.clientY - r.top); return; }
    const [px, py] = pointers.get(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; return; }
    state.cx -= (e.clientX - px) / state.zoom; state.cy -= (e.clientY - py) / state.zoom; draw();
  });
  const up = e => {
    pointers.delete(e.pointerId); pinch = 0; if (!pointers.size) view.classList.remove('dragging');
    if (e.type === 'pointerup' && press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 5) {
      const r = view.getBoundingClientRect();
      openMark(e.clientX - r.left, e.clientY - r.top).then(hit => { if (!hit && popSpot) { popSpot = null; $('mark-pop').hidden = true; } });
    }
    press = null;
  };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('pointerleave', () => { $('hover-zone').hidden = true; });
  view.addEventListener('keydown', e => {
    const step = 120 / state.zoom, keys = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (keys[e.key]) { e.preventDefault(); state.cx += keys[e.key][0]; state.cy += keys[e.key][1]; draw(); }
    else if (e.key === '+' || e.key === '=') zoomAt(1.25, view.clientWidth / 2, view.clientHeight / 2);
    else if (e.key === '-') zoomAt(0.8, view.clientWidth / 2, view.clientHeight / 2);
    else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); setLevel(state.z + (e.key === 'PageUp' ? 1 : -1)); }
  });
  function hover(sx, sy) {
    if (!current) return;
    const x = Math.floor((state.cx + (sx - view.clientWidth / 2) / state.zoom) / TILE), row = Math.floor((state.cy + (sy - view.clientHeight / 2) / state.zoom) / TILE);
    const { W, H, lv, m } = current, y = H - 1 - row, i = y * W + x, el = $('hover-zone');
    if (x < 0 || row < 0 || x >= W || row >= H || lv.flags[i] & 8 || !lv.areas[i]) { el.hidden = true; return; }
    const door = current.doors.get((x + 1) + ',' + (y + 1)); // named doors (Guest Room, Smith...) say what the room is for
    el.textContent = (door ? door + ' · ' : '') + m.areas[lv.areas[i] - 1].name; el.hidden = false;
  }
  window.addEventListener('resize', draw);

  // ---------- address ----------
  function readHash() {
    const [map, z, x, y, zoom, item] = location.hash.slice(1).split('/');
    state.findName = item ? decodeURIComponent(item) : '';
    if (map === 'find' && z) { state.findName = decodeURIComponent(z); state.findAny = true; state.findPrefer = index.maps[x] ? x : ''; } // from the guide: an item or place on whichever map has it, or on the map it names
    if (index.maps[map]) { state.map = map; state.z = Math.max(0, Math.min(index.maps[map].levels.length - 1, (+z || index.maps[map].ground) - 1)); }
    else state.z = index.maps[state.map].ground - 1;
    if (isFinite(+x) && isFinite(+y) && +zoom > 0) { state.cx = +x * TILE; state.cy = +y * TILE; state.zoom = +zoom; state.fromHash = true; }
  }
  let hashTimer = 0;
  function writeHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => history.replaceState(null, '', `#${state.map}/${state.z + 1}/${(state.cx / TILE).toFixed(1)}/${(state.cy / TILE).toFixed(1)}/${state.zoom.toFixed(2)}${find ? '/' + encodeURIComponent(find.name) : ''}`), 250);
  }

  const wanted = state.findName.toLowerCase();
  if (state.findAny) {
    await loadItems();
    const count = k => (itemData?.maps[k] || []).filter((v, i) => i % 6 === 0 && itemData.items[v][0].toLowerCase() === wanted).length;
    const keys = Object.keys(index.maps), most = [...keys].sort((a, b) => count(b) - count(a))[0];
    let key = count(most) ? most : keys.find(k => index.maps[k].areas.some(a => a.name.toLowerCase() === wanted));
    if (state.findPrefer) key = state.findPrefer;
    if (key) { state.map = key; state.z = index.maps[key].ground - 1; }
  }
  if (!state.fromHash) fit();
  await rebuild();
  const zonesReady = indexZones();
  // a link names an item or place: show it, framing it only when the link carries no view of its own
  if (wanted) loadItems().then(async () => {
    const g = itemGroups().find(g => g.name.toLowerCase() === wanted);
    if (g) { if (state.fromHash) { find = g; renderFind(); draw(); } else showFind(g); return; }
    await zonesReady;
    const zone = index.maps[state.map].zones?.find(z => z.name.toLowerCase() === wanted);
    if (zone && !state.fromHash) { place = { name: zone.name }; goTo(zone.parts[0]); }
  });
})();
