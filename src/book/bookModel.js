import * as THREE from 'three'

// The physical book, in scene units. It stands upright facing +z with the spine at x = 0, pages to the right when closed.
export const W = 3, H = 4.2            // page
export const T = 0.018                 // page thickness (heavy card)
export const TC = 0.06                 // cover board thickness
export const WC = W + 0.12, HC = H + 0.16 // cover board
export const depthOf = (leaves) => 2 * TC + leaves * T * 1.06 + 0.01
export const ROOT_CLOSED = TC + 0.012  // where the pages start while the book is shut

const SEG = 44, ROWS = 6
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const ease = (p) => p * p * (3 - 2 * p)
export const easeCover = (p) => p * p * p * (p * (6 * p - 15) + 10)

export function createLeaf() {
  const g = new THREE.BoxGeometry(W, H, T, SEG, ROWS, 1)
  g.translate(W / 2, 0, 0)
  g.userData.base = g.attributes.position.array.slice()
  // the leaf sweeps a half circle; one fixed sphere keeps culling and tapping correct without recomputing it
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), Math.hypot(W, H))
  bendLeaf(g, 0)
  return g
}

// p: 0 = flat on the right, 1 = flat on the left.
// The page is integrated outwards from the spine. Its local angle stays within 0..PI, so it can never dip through the
// pages below, and grows with p at every point, so two turning pages never cross as long as they keep their order.
const xs = new Float32Array(SEG + 1), zs = new Float32Array(SEG + 1), an = new Float32Array(SEG + 1)
export function bendLeaf(g, p) {
  const base = g.userData.base, pos = g.attributes.position, ds = W / SEG
  const turn = Math.PI * ease(p), lead = 0.55 * Math.sin(2 * Math.PI * p), rest = Math.cos(turn)
  let row = NaN
  const build = (y) => {
    row = y
    const B = lead * (1 - 0.35 * (y / H + 0.5)) // the lower corner lifts first
    let x = 0, z = 0
    for (let k = 0; k <= SEG; k++) {
      const s = k * ds
      const a = clamp(turn + B * Math.pow(s / W, 1.5), 0, Math.PI) + rest * (0.3 * Math.exp(-s / 0.2) - 0.02)
      an[k] = a
      if (k) { x += Math.cos(a) * ds; z += Math.sin(a) * ds }
      xs[k] = x; zs[k] = z
    }
  }
  // visit vertices grouped by row so each curve is built once
  for (let r = 0; r <= ROWS; r++) {
    const y = H / 2 - (r / ROWS) * H
    build(y)
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(base[i * 3 + 1] - row) > 1e-3) continue
      const k = Math.round(base[i * 3] / ds), o = base[i * 3 + 2]
      pos.setXYZ(i, xs[k] - Math.sin(an[k]) * o, row, zs[k] + Math.cos(an[k]) * o)
    }
  }
  pos.needsUpdate = true
  g.computeVertexNormals()
}

// Height of leaf i's spine edge: it keeps clear of its neighbours by sinking late and rising early.
export function leafZ(i, n, p) {
  const step = T * 1.06, right = TC + (n - 1 - i) * step + T / 2 + 0.003, left = TC + i * step + T / 2 + 0.003
  return right + (left - right) * (left < right ? ss(0.45, 1, p) : ss(0, 0.5, p))
}

// Motion of the cover and every leaf. Targets can change at any time (rapid clicks, direction changes):
// each part accelerates towards its target and is held back only to keep the pages in order.
export function createMotion(n, open, spread) {
  return { cover: { p: open ? 1 : 0, v: 0 }, leaves: Array.from({ length: n }, (_, i) => ({ p: open && i < spread ? 1 : 0, v: 0 })) }
}
export function stepMotion(m, open, spread, dt, instant) {
  const n = m.leaves.length
  if (instant) {
    const before = m.cover.p + m.leaves.reduce((a, l) => a + l.p, 0)
    m.cover.p = open ? 1 : 0
    m.leaves.forEach((l, i) => { l.p = open && i < spread ? 1 : 0; l.v = 0 })
    return before !== m.cover.p + m.leaves.reduce((a, l) => a + l.p, 0)
  }
  let moving = false
  const move = (o, target, rate, lo, hi) => {
    if (o.p === target) { o.v = 0; return }
    moving = true
    const dir = Math.sign(target - o.p)
    o.v += (dir * rate - o.v) * (1 - Math.exp(-9 * dt))
    let p = o.p + o.v * dt
    if ((target - p) * dir <= 0) { p = target; o.v = 0 }
    if (dir > 0 && p > hi) { p = Math.max(o.p, hi); o.v = 0 }
    if (dir < 0 && p < lo) { p = Math.min(o.p, lo); o.v = 0 }
    o.p = clamp(p)
  }
  // closing: the cover waits until the first page is back underneath it
  move(m.cover, open ? 1 : 0, open ? 1 / 2.6 : 1 / 1.9, m.leaves[0]?.p > 0 ? m.leaves[0].p + 0.26 : 0, 1)
  // hurry a little when several pages turn at once
  const pending = m.leaves.filter((l, i) => l.p !== (open && i < spread ? 1 : 0)).length
  const rate = ((1 + Math.max(0, pending - 1) * 0.22) / 1.25) * (open ? 1 : 1.6)
  for (let i = 0; i < n; i++) {
    const prev = i ? m.leaves[i - 1].p : m.cover.p, next = i < n - 1 ? m.leaves[i + 1].p : 0
    const gapPrev = i ? 0.16 : 0.26
    move(m.leaves[i], open && i < spread ? 1 : 0, rate, next === 0 ? 0 : next + 0.16, prev === 1 ? 1 : prev - gapPrev)
  }
  return moving
}
