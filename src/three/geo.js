import * as THREE from 'three'

// ---------- noise ----------
const fract = (x) => x - Math.floor(x)
const hash3 = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453)
const sm = (t) => t * t * (3 - 2 * t)
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z)
  const fx = sm(x - ix), fy = sm(y - iy), fz = sm(z - iz)
  const l = (a, b, t) => a + (b - a) * t
  const c = (dx, dy, dz) => hash3(ix + dx, iy + dy, iz + dz)
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), fx), l(c(0, 1, 0), c(1, 1, 0), fx), fy),
    l(l(c(0, 0, 1), c(1, 0, 1), fx), l(c(0, 1, 1), c(1, 1, 1), fx), fy),
    fz
  )
}
export function fbm(x, y, z, oct = 4) {
  let a = 0.5, f = 1, s = 0, n = 0
  for (let i = 0; i < oct; i++) { s += a * noise3(x * f, y * f, z * f); n += a; a *= 0.5; f *= 2.03 }
  return s / n
}
let seed = 1
export const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
export const reseed = (s) => { seed = s }

// ---------- profiles ----------
// rounded disc profile from bottom-centre to top-centre, with rings so caps can take vertex colour / displacement
export function discProfile(r, h, bevel = 0.04, rings = 8) {
  const p = []
  const b = Math.min(bevel, h / 2.01, r / 2)
  for (let i = 0; i <= rings; i++) p.push(new THREE.Vector2(((r - b) * i) / rings, 0))
  for (let i = 1; i <= 5; i++) { const a = -Math.PI / 2 + (i / 5) * (Math.PI / 2); p.push(new THREE.Vector2(r - b + Math.cos(a) * b, b + Math.sin(a) * b)) }
  const sides = Math.max(1, Math.round((h - 2 * b) / 0.06))
  for (let i = 1; i <= sides; i++) p.push(new THREE.Vector2(r, b + ((h - 2 * b) * i) / sides))
  for (let i = 1; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); p.push(new THREE.Vector2(r - b + Math.cos(a) * b, h - b + Math.sin(a) * b)) }
  for (let i = rings - 1; i >= 0; i--) p.push(new THREE.Vector2(((r - b) * i) / rings, h))
  return p
}
export const lathe = (pts, seg = 72) => new THREE.LatheGeometry(pts, seg)
export const disc = (r, h, bevel, rings, seg) => lathe(discProfile(r, h, bevel, rings), seg)

// ---------- geometry ops ----------
export function displace(geo, fn) {
  const p = geo.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, i); p.setXYZ(i, v.x, v.y, v.z) }
  p.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}
// displace along radial + vertical direction with fbm noise (seam-safe because noise is position based)
export function roughen(geo, amp = 0.03, freq = 5, oct = 3) {
  return displace(geo, (v) => {
    const n = fbm(v.x * freq + 11, v.y * freq + 3, v.z * freq + 7, oct) - 0.5
    const r = Math.hypot(v.x, v.z) || 1
    v.x += (v.x / r) * n * amp; v.z += (v.z / r) * n * amp; v.y += n * amp * 0.6
  })
}
export function colorize(geo, fn) {
  const p = geo.attributes.position, n = geo.attributes.normal
  const cols = new Float32Array(p.count * 3), v = new THREE.Vector3(), nv = new THREE.Vector3(), c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); nv.fromBufferAttribute(n, i)
    fn(v, nv, c); cols.set([c.r, c.g, c.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3))
  return geo
}
const tmp = new THREE.Color()
export const mix = (out, a, b, t) => out.set(a).lerp(tmp.set(b), Math.min(1, Math.max(0, t)))
export const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) }

// leaf: a plane masked into a pointed leaf, folded along the midrib
export function leafGeo(len = 0.4, wid = 0.22, fold = 0.25, curl = 0.3) {
  const g = new THREE.PlaneGeometry(1, 1, 14, 8)
  g.rotateX(-Math.PI / 2)
  displace(g, (v) => {
    const t = v.x + 0.5
    const w = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.9) * 0.5
    const z = v.z * 2 * w
    v.set(v.x * len, Math.abs(z) * wid * fold * 2 - curl * v.x * v.x * len, z * wid)
  })
  colorize(g, (v, n, c) => mix(c, '#2f6e2a', '#5fa046', 1 - Math.abs(v.z) / (wid * 0.5) * 1.6 + 0.2))
  return g
}

// coffee bean: squashed sphere with a groove
export function beanGeo() {
  const g = new THREE.SphereGeometry(1, 28, 18)
  displace(g, (v) => {
    if (v.y > 0) { const d = Math.abs(v.x); if (d < 0.22) v.y -= (1 - d / 0.22) * 0.45 * v.y }
    v.set(v.x * 0.085, v.y * 0.055, v.z * 0.12)
  })
  return g
}

// ---------- textures ----------
let bumpCache
export function bumpTex() {
  if (bumpCache) return bumpCache
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S
  const ctx = cv.getContext('2d'), img = ctx.createImageData(S, S)
  const P = 16
  const lat = (x, y) => hash3(((x % P) + P) % P, ((y % P) + P) % P, 3.3)
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy); const a = lat(ix, iy), b = lat(ix + 1, iy), c = lat(ix, iy + 1), d = lat(ix + 1, iy + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x / S) * P, w = (y / S) * P
    let n = vn(u, w) * 0.5 + vn(u * 2, w * 2) * 0.3 + hash3(x, y, 9) * 0.2
    const k = (y * S + x) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = n * 255; img.data[k + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  bumpCache = new THREE.CanvasTexture(cv)
  bumpCache.wrapS = bumpCache.wrapT = THREE.RepeatWrapping
  bumpCache.repeat.set(6, 3)
  return bumpCache
}
let shadowCache
export function shadowTex() {
  if (shadowCache) return shadowCache
  const cv = document.createElement('canvas'); cv.width = cv.height = 128
  const ctx = cv.getContext('2d'), g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.45, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128)
  shadowCache = new THREE.CanvasTexture(cv)
  return shadowCache
}

// place many copies of a geometry into one InstancedMesh-friendly matrix list
export function matrices(list) {
  const o = new THREE.Object3D()
  return list.map(({ p, r = [0, 0, 0], s = [1, 1, 1], look }) => {
    o.position.set(...p); o.rotation.set(...r); o.scale.set(...s)
    if (look) { o.lookAt(o.position.clone().add(look)); o.rotateZ(r[2] || 0) }
    o.updateMatrix(); return o.matrix.clone()
  })
}
