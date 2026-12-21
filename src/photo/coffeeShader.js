// The moving parts of the cappuccino, drawn over the cup photo: coffee surface, espresso and milk streams, steam.
// All positions are pixels of the original 1264 px cup photo, y down. No React here.
export const AREA = { x: 200, y: -520, w: 860, h: 1060 } // the part of the photo (and the air above it) the canvas covers
export const MOUTH = { x: 628, y: 404.9, a: 316.5, b: 119.1 } // the full cup's surface, measured from the photo

const VERT = 'attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'
const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D tex;      // three surfaces stacked: espresso, milk coffee, latte art
uniform float time, level;  // level: 0 empty, 1 espresso, 2 full
uniform float crema, milk, art, swirl, ripple, steam;
uniform vec2 espresso;      // y of the streams' tail and head
uniform vec4 pour;          // spout x, spout y, tail y, head y
uniform float thick;        // milk stream thickness

const vec4 M = vec4(${MOUTH.x}.0, ${MOUTH.y}, ${MOUTH.a}, ${MOUTH.b});

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s; }
vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// colour of one surface at disc position d (unit circle)
vec3 surf(float k, vec2 d, float limit) {
  float r = length(d); if (r > limit) d *= limit / r;
  vec2 q = (vec2(M.x + d.x * M.z, M.y + d.y * M.w) - vec2(296.0, 274.0)) / vec2(664.0, 262.0);
  q.y = clamp(q.y, 0.004, 0.996);
  return texture2D(tex, vec2(q.x, (q.y + k) / 3.0)).rgb;
}

void over(inout vec4 c, vec3 col, float a) { c = vec4(col * a, a) + c * (1.0 - a); }

// a falling thread of liquid: x offset over half width in, shading out
vec3 thread(float n, vec3 dark, vec3 light) {
  float z = sqrt(max(0.0, 1.0 - n * n));
  return mix(dark, light, 0.25 + 0.75 * z * (0.75 - 0.3 * n)) + vec3(1.0, 0.95, 0.88) * pow(max(0.0, 1.0 - abs(n + 0.38) * 3.2), 2.0) * 0.45;
}

void main() {
  vec2 P = vec2(${AREA.x}.0, ${AREA.y}.0) + v * vec2(${AREA.w}.0, ${AREA.h}.0);
  vec4 c = vec4(0.0);

  // the liquid's ellipse at this level; the cup's mouth hides whatever is below its front lip
  float lo = min(level, 1.0), hi = clamp(level - 1.0, 0.0, 1.0);
  vec4 S = mix(mix(vec4(624.0, 606.0, 165.0, 64.0), vec4(624.0, 524.0, 258.0, 102.0), vec4(lo, lo, sqrt(lo), sqrt(lo))), M, vec4(hi, hi, sqrt(hi), sqrt(hi)));
  float mouth = length((P - M.xy) / M.zw);
  float inMouth = 1.0 - smoothstep(0.994, 1.003, mouth);
  float hit = S.y - S.w * mix(0.5, 0.08, hi);
  float pourX = pour.x - 16.0 * (1.0 - exp(-max(0.0, hit - pour.y) / 110.0));

  if (inMouth > 0.0 && level > 0.001) {
    vec2 d = (P - S.xy) / S.zw;
    float r = length(d);
    // warm light the coffee throws on the wall just above it
    float up = max(0.0, r - 1.0) * S.w;
    over(c, vec3(0.42, 0.19, 0.06), 0.4 * exp(-up / 13.0) * (1.0 - hi) * inMouth * step(P.y, S.y));

    // ripples spread from where the liquid lands
    vec2 h0 = vec2((mix(M.x, pourX, step(1.001, level)) - S.x) / S.z, (hit - S.y) / S.w);
    vec2 away = d - h0; float far = length(away) + 0.001;
    float wob = fbm(d * 3.0 + time * 0.7) - 0.5;
    float ph = far * 26.0 - time * 15.0 + wob * 5.0;
    float amp = ripple * exp(-far * 3.4) * smoothstep(0.0, 0.08, far);
    vec2 e = d + away / far * sin(ph) * amp * 0.03;
    float glint = cos(ph) * amp * (0.35 + 0.65 * max(0.0, -away.y / far));

    // the surface turns slowly, faster near the middle, and drags its pattern along
    float flow = 1.0 - smoothstep(0.0, 1.0, art);
    vec2 w = turn(e, swirl * exp(-r * 1.3)) + flow * ripple * 0.05 * vec2(noise(e * 4.0 + time) - 0.5, noise(e * 4.0 - time + 9.0) - 0.5);
    vec3 esp = surf(0.0, w, 0.97);
    float grown = smoothstep(-0.12, 0.12, crema * 1.3 - fbm(w * 3.4 + 3.0) - 0.15 * (1.0 - r));
    vec3 col = mix(vec3(0.115, 0.045, 0.018) + esp * 0.12, esp, grown);

    // milk opens up from the pour in marbled clouds
    if (milk > 0.0) {
      vec2 k = w * 2.6; vec2 q = vec2(fbm(k + time * 0.25), fbm(k + 5.2 - time * 0.2));
      float cloud = fbm(k + q * 2.4);
      float m = smoothstep(0.0, 0.45, milk * 2.6 - length(e - h0) * 0.95 - cloud * 1.1);
      vec3 mk = surf(1.0, e, 0.985);
      float vein = smoothstep(0.1, 0.0, abs(cloud - 0.5)) * (1.0 - smoothstep(0.55, 1.0, milk));
      col = mix(col, mix(mk, vec3(0.97, 0.86, 0.7), vein * 0.55), m);
      col = mix(col, vec3(0.98, 0.93, 0.85), ripple * 0.85 * smoothstep(0.17, 0.02, far + wob * 0.12) * flow);
    }

    // latte art: the finished pattern pushed outwards from the pour, soft white first, then sharp
    if (art > 0.0) {
      float g = 1.0 - pow(1.0 - art, 2.2), s = mix(0.2, 1.0, g), open = 1.0 - g;
      vec2 o = vec2(0.02, 0.1);
      vec2 q = (e - o) / s + o; q.x += open * 0.24 * sin(q.y * 5.0 + time * 7.0) * ripple;
      float R = length(q);
      vec3 a = surf(2.0, q, 1.0);
      float blob = noise(q * 3.0 + time * 0.6) * 0.35;
      a = mix(a, vec3(0.975, 0.94, 0.875), smoothstep(0.35, 0.95, open) * smoothstep(0.85, 0.5, R + blob * open));
      float in_ = 1.0 - smoothstep(0.78, 1.0, R + (noise(e * 7.0) - 0.5) * 0.18 * open);
      col = mix(col, a, max(in_, smoothstep(0.86, 1.0, art)) * smoothstep(0.0, 0.06, art));
    }

    col += glint * vec3(1.0, 0.9, 0.74) * 0.3;
    // deep in the cup it is darker, most of all against the wall; at the top the photo's own light takes over
    float deep = 1.0 - hi;
    col *= 1.0 - deep * (0.16 + 0.34 * smoothstep(0.72, 1.0, r) + 0.2 * (1.0 - lo));
    col += deep * vec3(1.0, 0.86, 0.68) * 0.4 * smoothstep(0.022, 0.0, abs(r - 0.978)) * smoothstep(0.1, 0.9, 0.5 - d.x * 0.5) * lo;
    over(c, col, (1.0 - smoothstep(1.0 - 1.6 / S.w, 1.0 + 0.4 / S.w, r)) * inMouth);
  }

  // where the front lip hides a stream that falls behind it
  float mx = (P.x - M.x) / M.z;
  float lip = P.y < M.y + M.w * sqrt(max(0.0, 1.0 - mx * mx)) - 1.0 ? 1.0 : 0.0;

  // espresso: two thin, slightly restless threads
  if (espresso.y > espresso.x) {
    for (int i = 0; i < 2; i++) {
      float sd = float(i), y = P.y;
      float x = M.x + (sd * 2.0 - 1.0) * mix(24.0, 13.0, smoothstep(-200.0, 480.0, y)) + sin(y * 0.009 - time * 5.0 + sd * 2.0) * 1.4 + (noise(vec2(y * 0.012 - time * 5.0, sd * 9.0)) - 0.5) * 2.2;
      float hw = mix(5.8, 4.2, smoothstep(-200.0, 450.0, y)) * (0.86 + 0.28 * noise(vec2(y * 0.02 - time * 11.0, sd * 5.0 + 2.0)));
      float end = min(espresso.y, hit + sd * 3.0);
      hw *= smoothstep(espresso.x, espresso.x + 60.0, y) * (1.0 + 0.5 * smoothstep(end - 16.0, end, y));
      float n = (P.x - x) / max(hw, 0.01);
      float streak = noise(vec2(n * 1.6 + sd * 4.0, y * 0.013 - time * 8.0));
      vec3 col = thread(n, vec3(0.055, 0.02, 0.008), mix(vec3(0.17, 0.065, 0.02), vec3(0.6, 0.31, 0.1), streak * streak));
      float a = (1.0 - smoothstep(0.72, 1.0, abs(n))) * smoothstep(end + 2.0, end - 2.0, y) * smoothstep(${AREA.y}.0 + 150.0, ${AREA.y}.0 + 520.0, y);
      over(c, col, a * lip * smoothstep(0.3, 1.2, hw));
    }
  }

  // milk: one smooth ribbon that thins as it speeds up
  if (pour.w > pour.z && thick > 0.0) {
    float y = P.y, fall = max(0.0, y - pour.y), end = min(pour.w, hit);
    float x = pour.x - 16.0 * (1.0 - exp(-fall / 110.0)) + sin(y * 0.016 - time * 7.0) * 1.5 * smoothstep(20.0, 160.0, fall);
    float hw = thick * mix(15.0, 9.0, smoothstep(0.0, 200.0, fall)) * (0.94 + 0.12 * noise(vec2(y * 0.03 - time * 10.0, 1.0)));
    hw *= smoothstep(pour.z, pour.z + 50.0, y + 50.0 * step(pour.z, pour.y)) * (1.0 + 0.55 * smoothstep(end - 20.0, end, y));
    float n = (P.x - x) / max(hw, 0.01);
    vec3 col = thread(n, vec3(0.63, 0.55, 0.47), vec3(0.985, 0.95, 0.89));
    float a = (1.0 - smoothstep(0.82, 1.0, abs(n))) * smoothstep(pour.y - 3.0, pour.y + 3.0, y) * smoothstep(end + 3.0, end - 3.0, y);
    over(c, min(col, vec3(1.0)), a * lip * smoothstep(0.3, 1.2, hw));
  }

  // steam: thin sheets of vapour that curl as they rise
  if (steam > 0.0) {
    float h = (M.y - 10.0 - P.y) / 640.0; // 0 at the surface, 1 at the top
    if (h > -0.12 && h < 1.0) {
      float x = (P.x - M.x) / 300.0;
      vec2 q = vec2(x * 1.5, h * 2.4 - time * 0.2);
      vec2 b = vec2(fbm(q + vec2(0.0, -time * 0.1)), fbm(q + vec2(4.7, 2.1)));
      float n = fbm(vec2(x * 2.2 + (b.x - 0.5) * 3.4 * (0.35 + h), h * 1.7 - time * 0.3 + b.y * 1.5));
      float wisp = smoothstep(0.4, 0.74, n) + 0.8 * smoothstep(0.07, 0.0, abs(n - 0.5)) * smoothstep(0.35, 0.6, b.y);
      float wide = 0.72 + 0.35 * h;
      float mask = smoothstep(-0.12, 0.1, h) * pow(1.0 - max(h, 0.0), 1.5) * smoothstep(wide, wide * 0.25, abs(x + (b.x - 0.5) * 0.5));
      over(c, vec3(1.0, 0.965, 0.92), clamp(wisp * mask * steam * 0.46, 0.0, 0.5));
    }
  }
  gl_FragColor = c;
}`

const NAMES = ['time', 'level', 'crema', 'milk', 'art', 'swirl', 'ripple', 'steam', 'espresso', 'pour', 'thick']

// Returns { draw(values), size(w, h), free() }, or null when WebGL cannot be used.
export function coffeePainter(canvas, image) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) return null
  const prog = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('Coffee shader:', gl.getShaderInfoLog(s)); return null }
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  const p = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  const at = Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(prog, n)]))
  return {
    lost: () => gl.isContextLost(),
    size(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h) } },
    draw(values) {
      for (const n of NAMES) { const x = values[n]; if (Array.isArray(x)) gl[`uniform${x.length}fv`](at[n], x); else gl.uniform1f(at[n], x) }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },
    free() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}
