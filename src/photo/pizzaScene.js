// The pizza as separate pieces, and how they move and are painted. No React here.
// Lengths are in crust widths. x, z lie on the pizza (z towards the viewer, already as flat as in the photos), h is the height above it.
import crustP from '../assets/pizza/crust.webp'
import sauceP from '../assets/pizza/sauce.webp'
import piecesP from '../assets/pizza/pieces.webp'

export const AR = 0.787 // crust photo height / width: the angle all the photos were taken from
// boxes in pieces.webp: x, y, width, height. SIZE = crust widths per pixel
const SIZE = { mozz: 0.00089, pep: 0.0008, mush: 0.00077, olive: 0.0006, basil: 0.00087 }
const CUT = {
  mozz: [[0, 0, 260, 226], [264, 0, 271, 221], [453, 230, 211, 206], [1147, 230, 223, 198], [0, 444, 287, 196], [887, 444, 310, 193], [0, 644, 270, 190], [0, 841, 243, 184], [626, 849, 338, 174]],
  pep: [[978, 0, 277, 210], [212, 230, 237, 207], [291, 444, 234, 195], [274, 644, 241, 192], [519, 644, 227, 189], [750, 644, 238, 186], [992, 644, 242, 186], [0, 1029, 210, 178], [214, 1029, 241, 175]],
  mush: [[539, 0, 214, 220], [757, 0, 217, 211], [0, 230, 208, 210], [668, 230, 216, 201], [529, 444, 217, 195], [247, 841, 241, 183], [968, 841, 250, 182]],
  olive: [[750, 444, 133, 194], [492, 841, 130, 183], [459, 1029, 162, 160], [625, 1029, 161, 155], [790, 1029, 144, 146], [938, 1029, 154, 146], [1096, 1029, 192, 146], [0, 1211, 159, 144], [163, 1211, 154, 143], [321, 1211, 185, 139], [510, 1211, 187, 139], [701, 1211, 181, 123]],
  basil: [[888, 230, 255, 200], [886, 1211, 96, 111], [986, 1211, 137, 75]],
}
// where each piece lies on the finished pizza: [cut, x, z] with the sauce as a circle of radius 1, and an optional turn in degrees
const PLACE = {
  mozz: [[4, 0.0, -0.72], [3, 0.62, -0.48], [6, -0.62, -0.42], [1, 0.0, -0.08], [7, 0.72, 0.1], [8, -0.66, 0.2], [2, 0.5, 0.58], [0, -0.32, 0.66], [5, 0.12, 0.3]],
  pep: [[7, -0.36, -0.7], [1, 0.42, -0.64], [4, -0.76, -0.1], [5, 0.78, 0.08], [3, -0.46, 0.56], [6, 0.42, 0.62], [2, 0.12, -0.2]],
  mush: [[4, 0.04, -0.72, 8], [2, -0.34, -0.26], [3, 0.5, -0.2, -14], [0, -0.28, 0.24], [1, 0.36, 0.24, 10], [6, -0.02, 0.76, -8]],
  olive: [[7, 0.16, -0.92], [5, -0.68, -0.48], [9, 0.76, -0.36, 20], [2, -0.12, -0.46], [11, -0.8, 0.28, -30], [8, 0.12, 0.42], [3, -0.12, 0.5], [6, 0.76, 0.42], [10, 0.62, 0.3]],
  basil: [[0, 0.0, 0.04], [1, -0.54, 0.06, 30], [2, 0.3, -0.42, -12]],
}
const SAUCE = 0.375
const clamp = (x) => Math.min(1, Math.max(0, x))
export const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x) }
const lerp = (a, b, t) => a + (b - a) * t
const rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

// every piece, in painting order: lower layers first, then from the back of the pizza to the front
export const PIECES = []
PIECES.push({ layer: 0, src: 'crust', x: 0, z: 0, w: 1, ar: AR, turn: 0 }, { layer: 1, src: 'sauce', x: 0, z: -0.01, w: 0.84, ar: 0.799, turn: 0 })
Object.keys(PLACE).forEach((k, i) => [...PLACE[k]].sort((a, b) => a[2] - b[2]).forEach(([c, x, z, turn = 0]) => {
  const box = CUT[k][c]
  PIECES.push({ layer: i + 2, src: 'pieces', box, x: x * SAUCE, z: (z * AR - 0.02) * SAUCE, w: box[2] * SIZE[k], ar: box[3] / box[2], turn: (turn * Math.PI) / 180 })
}))
PIECES.forEach((p, i) => { p.a = rnd(i + 1); p.b = rnd(i + 50); p.c = rnd(i + 90); p.flat = p.layer < 2 })

// heights of the hanging layers: evenly spread for the labels, or as one loose cloud ready to fall
const CLOUD = [0, 0.2, 0.5, 0.86, 1.08, 1.27, 1.52]
const START = 1.25, SPEED = 0.56 // the cloud starts to sink at START and reaches SPEED
const sunk = (t) => { const s = Math.max(0, t - START); return (SPEED * s * s) / (s + 0.55) }
const NEAR = 0.3, DROP = 0.7033 // below NEAR a piece lets go and speeds up; it lands after DROP * NEAR
PIECES.forEach((p) => {
  p.h0 = p.flat ? CLOUD[p.layer] : CLOUD[p.layer] + (p.b - 0.5) * (p.layer === 6 ? 0.08 : 0.24) - p.z * (p.layer === 6 ? 0.1 : 0.32)
  const need = p.h0 - NEAR * (1 - DROP); let t = START
  if (p.layer) while (sunk(t) < need) t += 1 / 240
  p.land = p.layer ? t : 0
})
export const LANDS = CLOUD.map((_, i) => Math.min(...PIECES.filter((p) => p.layer === i).map((p) => p.land)))
export const LAST = Math.max(...PIECES.map((p) => p.land))
export const END = LAST + 0.75

// poses: { x, z, h, up (1 = faces the camera, tumbling; 0 = lying flat), turn, tip, s }
const hang = (p, h, now, wide) => ({
  x: p.x * wide + (p.flat ? 0 : (p.a - 0.5) * 0.1), z: p.z * wide, h: h + Math.sin(now * (0.7 + p.c * 0.5) + p.a * 6.3) * (p.layer ? 0.012 : 0),
  up: p.flat ? 0 : 1,
  turn: p.flat ? Math.sin(now * 0.6 + p.layer) * 0.02 * p.layer : p.turn + (p.a - 0.5) * 2.4 + Math.sin(now * 0.4 + p.b * 6) * 0.22 + now * (p.c - 0.5) * 0.25,
  tip: p.flat ? 1 : 0.82 + 0.3 * Math.sin(now * (0.5 + p.b * 0.4) + p.c * 6.3), s: 1,
})
// each ingredient keeps to its own height here, so it stays beside its label
export const explodePose = (p, now, gap) => { const q = hang(p, p.layer * gap + (p.flat ? 0 : (p.b - 0.5) * gap * 0.3), now, 1); if (!p.flat) { q.z *= 0.5; q.x *= 1.25 } return q }
export const restPose = (p) => ({ x: p.x, z: p.z, h: 0, up: 0, turn: p.turn, tip: 1, s: 1 })
export function buildPose(p, t, now) {
  if (!p.layer) return restPose(p)
  const far = hang(p, 0, now, 1.12), u = p.h0 - sunk(t)
  const q = (NEAR - u) / NEAR, h = q <= 0 ? u : q >= DROP ? 0 : NEAR * (1 - q - 0.6 * q * q)
  const air = ease(h / 0.42), since = t - p.land
  // on landing: one small hop and a squash that settles
  const hop = since > 0 && since < 0.24 && !p.flat ? 0.016 * Math.sin((since / 0.24) * Math.PI) : 0
  const squash = since > 0 ? Math.exp(-since * 11) * Math.cos(since * 26) * (p.flat ? 0.025 : 0.09) : 0
  return { x: lerp(p.x, far.x, air), z: lerp(p.z, far.z, air), h: Math.max(0, h) + hop + (h > 0 ? far.h * air : 0), up: far.up * air, turn: lerp(p.turn, far.turn, air), tip: lerp(1, far.tip, air), s: 1 + squash }
}
export const mixPose = (a, b, t) => { const o = {}; for (const k in b) o[k] = lerp(a[k], b[k], t); return o }

// crumbs: a few drift around the hanging pieces, more jump up where a piece lands
const TINT = ['#f3e3bd', '#d9b071', '#a86a2c', '#f7edd2', '#b5331a', '#4f7a2a']
const CRUMBS = PIECES.filter((p) => p.layer).flatMap((p, i) => Array.from({ length: p.flat ? 26 : 5 }, (_, j) => {
  const r = (k) => rnd(i * 31 + j * 7.7 + k), a = r(1) * Math.PI * 2, out = p.flat ? 0.4 : p.w * 0.4
  return { at: p.land, x: p.x + Math.cos(a) * out, z: p.z + Math.sin(a) * out * AR, vx: Math.cos(a) * (0.1 + r(2) * 0.4), vz: Math.sin(a) * (0.08 + r(3) * 0.25), vh: 0.35 + r(4) * 0.75, d: 0.0016 + r(5) * 0.0034, c: TINT[Math.floor(r(6) * (p.flat ? 5 : 6))] }
}))
const DUST = Array.from({ length: 46 }, (_, i) => ({ x: (rnd(i + 200) - 0.5) * 1.15, h: rnd(i + 300) * 1.9, z: (rnd(i + 400) - 0.5) * 0.4, d: 0.0012 + rnd(i + 500) * 0.0028, c: TINT[i % 6], s: rnd(i + 600) }))

const picture = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('Pizza photo missing')); im.src = src })
export async function loadSprites() {
  const [crust, sauce, pieces] = await Promise.all([crustP, sauceP, piecesP].map(picture))
  const box = { crust: [0, 0, crust.width, crust.height], sauce: [0, 0, sauce.width, sauce.height] }, sheet = { crust, sauce, pieces }
  const small = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  PIECES.forEach((p) => {
    const [x, y, w, h] = p.box ?? box[p.src]
    p.img = sheet[p.src]; p.cut = [x, y, w, h]
    // a blurred black copy for its shadow (shadowBlur, because Safari has no canvas filter)
    const k = 90 / Math.max(w, h), c = small(130, 130), g = c.getContext('2d')
    g.shadowColor = '#2a0b03'; g.shadowBlur = p.flat ? 5 : 9; g.shadowOffsetX = 1000
    g.drawImage(p.img, x, y, w, h, 65 - (w * k) / 2 - 1000, 65 - (h * k) / 2, w * k, h * k)
    p.shade = c; p.shadeK = 130 / (w * k) // width of the shadow picture in piece widths
  })
  // the crust's side: a darkened copy, stacked below it when the camera is low
  const side = small(crust.width, crust.height), g = side.getContext('2d')
  g.drawImage(crust, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(46,20,6,.5)'; g.fillRect(0, 0, side.width, side.height)
  return { side }
}

// cam: { cx, cy (crust centre on the screen), W (crust width in px), tilt (0.45 low .. AR as photographed) }
export const project = (cam, q) => { const up = Math.sqrt(1 - cam.tilt * cam.tilt); return [cam.cx + q.x * cam.W, cam.cy + q.z * cam.W * (cam.tilt / AR) - q.h * cam.W * up] }

export function paint(ctx, sprites, cam, poses, { t = 0, now = 0, dust = 0, alpha = 1, focus = null } = {}) {
  const { W } = cam, flat = cam.tilt / AR, up = Math.sqrt(1 - cam.tilt * cam.tilt)
  const stamp = (p, q, img, cut, w, h, a, lift = 0) => {
    const [x, y] = project(cam, q)
    ctx.globalAlpha = a * alpha
    ctx.save(); ctx.translate(x, y + lift); ctx.scale(1, lerp(flat, 1, q.up) * q.tip * (2 - q.s)); ctx.rotate(q.turn); ctx.scale(q.s, q.s)
    ctx.drawImage(img, ...cut, -w / 2, -h / 2, w, h); ctx.restore()
  }
  // shadow on the table
  ctx.save(); ctx.globalAlpha = 0.8 * alpha; ctx.translate(cam.cx, cam.cy + W * (0.05 + 0.1 * flat)); ctx.scale(1, 0.72 * flat)
  const g = ctx.createRadialGradient(0, 0, W * 0.3, 0, 0, W * 0.6); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, W * 0.6, 0, 7); ctx.fill(); ctx.restore()

  PIECES.forEach((p, i) => {
    const q = poses[i], big = focus === p.layer ? 1.1 : 1, w = p.w * W * big, h = w * p.ar, a = focus == null || focus === p.layer ? 1 : 0.55
    if (!p.layer) {
      // the crust's side: copies about a pixel apart, narrowing downwards so the edge looks round
      const deep = 0.105 * W * (up - 0.617), n = Math.min(24, Math.ceil(deep))
      for (let k = n; k > 0; k--) { const r = 1 - 0.07 * (k / n) ** 2; stamp(p, q, sprites.side, p.cut, w * r, h * r, a, (k / n) * deep * 1.35) }
    }
    // a topping's shadow on what lies below: tight and dark once it rests, wide and faint while it is high
    if (p.layer && q.h < 0.34) {
      const near = (1 - ease(q.h / 0.34)) ** 1.5, sw = w * p.shadeK * (1 + q.h * 0.5)
      stamp(p, { ...q, h: 0, up: 0, tip: 1, z: q.z + 0.007 + q.h * 0.05 }, p.shade, [0, 0, 130, 130], sw, sw, a * near * (p.flat ? 0.45 : 0.62))
    }
    stamp(p, q, p.img, p.cut, w, h, a)
  })

  const speck = (x, y, d, c, a) => { if (a <= 0) return; ctx.globalAlpha = a * alpha; ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.5, d * W), Math.max(0.4, d * W * 0.7), x, 0, 7); ctx.fill() }
  if (dust > 0) DUST.forEach((d) => {
    const h = (((d.h - now * (0.03 + d.s * 0.05)) % 1.9) + 1.9) % 1.9
    const [x, y] = project(cam, { x: d.x + Math.sin(now * 0.5 + d.s * 9) * 0.02, z: d.z, h })
    speck(x, y, d.d, d.c, dust * 0.75 * ease(h / 0.3) * ease((1.9 - h) / 0.4))
  })
  if (t > 0) CRUMBS.forEach((c) => {
    const s = t - c.at; if (s <= 0 || s > 1.1) return
    const h = c.vh * s - 1.7 * s * s
    if (h < -0.03) return
    const [x, y] = project(cam, { x: c.x + c.vx * s, z: c.z + c.vz * s, h })
    speck(x, y, c.d, c.c, 1 - ease((s - 0.45) / 0.6))
  })
  ctx.globalAlpha = 1
}
