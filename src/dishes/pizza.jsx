import crustP from '../assets/pizza/crust.webp'
import sauceP from '../assets/pizza/sauce.webp'
import mozzP from '../assets/pizza/mozz.webp'
import pepP from '../assets/pizza/pep.webp'
import mushP from '../assets/pizza/mush.webp'
import oliveP from '../assets/pizza/olive.webp'
import basilP from '../assets/pizza/basil.webp'
import { useMemo } from 'react'
import * as THREE from 'three'
import { lathe, disc, roughen, colorize, displace, mix, smooth, fbm, rand, reseed, matrices, leafGeo, bumpTex } from '../three/geo'
import Inst from '../three/Inst'

function Crust() {
  const g = useMemo(() => {
    const p = [[0, 0], [0.6, 0], [1.1, 0], [1.26, 0.015], [1.33, 0.07], [1.34, 0.14], [1.29, 0.21], [1.2, 0.235], [1.12, 0.2], [1.08, 0.1], [0.7, 0.08], [0.35, 0.08], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y))
    const g = lathe(p, 120)
    displace(g, (v) => {
      const r = Math.hypot(v.x, v.z)
      if (r > 1.05) { const n = fbm(v.x * 3, 0, v.z * 3) - 0.5; v.y += n * 0.12 * (v.y / 0.24); v.x *= 1 + n * 0.04; v.z *= 1 + n * 0.04 }
    })
    return colorize(g, (v, n, c) => {
      const r = Math.hypot(v.x, v.z), f = fbm(v.x * 8, v.y * 8, v.z * 8)
      if (r < 1.06 && v.y < 0.03) return mix(c, '#e9c48a', '#c99555', f)
      if (r < 1.06) return mix(c, '#f0d29d', '#e0b878', f)
      mix(c, '#e7b46a', '#a5602a', smooth(0.05, 0.22, v.y) * 0.7 + (f - 0.5))
      if (fbm(v.x * 6 + 4, v.y * 6, v.z * 6) > 0.66) c.lerp(new THREE.Color('#2d1609'), 0.75)
    })
  }, [])
  return <mesh geometry={g}><meshStandardMaterial vertexColors roughness={0.75} bumpMap={bumpTex()} bumpScale={1.2} /></mesh>
}

function Sauce() {
  const g = useMemo(() => {
    const g = disc(1.08, 0.035, 0.015, 14, 96)
    displace(g, (v) => { const a = Math.atan2(v.z, v.x), k = 1 + (fbm(Math.cos(a) * 2, 0, Math.sin(a) * 2) - 0.5) * 0.08; v.x *= k; v.z *= k })
    return colorize(g, (v, n, c) => mix(c, '#c4301c', '#7d140a', fbm(v.x * 7, 0, v.z * 7) * 1.3 - 0.2))
  }, [])
  return <mesh geometry={g}><meshPhysicalMaterial vertexColors roughness={0.28} clearcoat={0.8} /></mesh>
}

function Mozzarella() {
  const g = useMemo(() => {
    const g = disc(1.02, 0.05, 0.025, 18, 128)
    displace(g, (v) => {
      const a = Math.atan2(v.z, v.x), k = 1 + (fbm(Math.cos(a) * 3, 5, Math.sin(a) * 3) - 0.5) * 0.18
      v.x *= k; v.z *= k
      if (v.y > 0.02) v.y += (fbm(v.x * 3, 0, v.z * 3) - 0.4) * 0.08
    })
    return colorize(g, (v, n, c) => {
      const f = fbm(v.x * 5 + 9, 0, v.z * 5)
      mix(c, '#fff6df', '#f3dcae', f)
      if (f > 0.64) c.lerp(new THREE.Color('#d08f3a'), smooth(0.64, 0.75, f))
    })
  }, [])
  return <mesh geometry={g}><meshPhysicalMaterial vertexColors roughness={0.4} clearcoat={0.5} sheen={0.5} sheenColor="#fff0cc" /></mesh>
}

function Pepperoni() {
  const { g, mats } = useMemo(() => {
    const g = disc(0.17, 0.03, 0.012, 6, 40)
    displace(g, (v) => { const r = Math.hypot(v.x, v.z); v.y += r * r * 1.6 })
    colorize(g, (v, n, c) => { mix(c, '#a3271a', '#5c1009', fbm(v.x * 20, v.y * 20, v.z * 20)); if (fbm(v.x * 35, 1, v.z * 35) > 0.66) c.set('#e19a80'); if (Math.hypot(v.x, v.z) > 0.15) c.set('#4a0d06') })
    reseed(3)
    const pts = [[0, 0], [0.55, 0.15], [-0.5, 0.3], [0.2, -0.6], [-0.3, -0.5], [0.15, 0.62], [-0.72, -0.05], [0.72, -0.35], [0.5, 0.65]]
    return { g, mats: matrices(pts.map(([x, z]) => ({ p: [x, rand() * 0.02, z], r: [0, rand() * 6, 0] }))) }
  }, [])
  return <Inst geo={g} mats={mats}><meshPhysicalMaterial vertexColors roughness={0.3} clearcoat={0.7} /></Inst>
}

function Mushrooms() {
  const { g, mats } = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-0.05, -0.14); s.lineTo(-0.045, -0.02); s.bezierCurveTo(-0.17, -0.02, -0.17, 0.12, 0, 0.12); s.bezierCurveTo(0.17, 0.12, 0.17, -0.02, 0.045, -0.02); s.lineTo(0.05, -0.14); s.lineTo(-0.05, -0.14)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 16 })
    g.rotateX(-Math.PI / 2)
    colorize(g, (v, n, c) => mix(c, '#e8dcc6', '#8a6845', Math.abs(n.y) < 0.6 ? 0.9 : smooth(0.05, 0.12, -v.z)))
    reseed(11)
    const pts = [[0.35, -0.2], [-0.15, 0.25], [-0.6, -0.4], [0.75, 0.2], [-0.1, -0.8], [0.4, 0.4], [-0.8, 0.45]]
    return { g, mats: matrices(pts.map(([x, z]) => ({ p: [x, 0.01, z], r: [0, rand() * 6, 0] }))) }
  }, [])
  return <Inst geo={g} mats={mats}><meshStandardMaterial vertexColors roughness={0.55} /></Inst>
}

function Olives() {
  const { g, mats } = useMemo(() => {
    const g = new THREE.TorusGeometry(0.05, 0.028, 10, 24); g.rotateX(Math.PI / 2)
    reseed(5)
    const list = []
    for (let i = 0; i < 12; i++) { const a = rand() * 6.28, r = 0.15 + rand() * 0.8; list.push({ p: [Math.cos(a) * r, 0.02, Math.sin(a) * r], s: [1, 0.8, 1] }) }
    return { g, mats: matrices(list) }
  }, [])
  return <Inst geo={g} mats={mats}><meshPhysicalMaterial color="#17130f" roughness={0.18} clearcoat={1} /></Inst>
}

function Basil() {
  const { g, mats } = useMemo(() => {
    const g = leafGeo(0.36, 0.2, 0.25, 0.4)
    reseed(21)
    const pts = [[0.1, 0.3], [-0.45, -0.15], [0.55, -0.1], [-0.05, -0.4], [-0.3, 0.6]]
    return { g, mats: matrices(pts.map(([x, z]) => ({ p: [x, 0.05, z], r: [0, rand() * 6, 0] }))) }
  }, [])
  return <Inst geo={g} mats={mats}><meshPhysicalMaterial vertexColors side={THREE.DoubleSide} roughness={0.3} clearcoat={0.6} /></Inst>
}

// photo layers, centred on the crust: w = width relative to the crust, ar = height/width, dy = lift of the centre (crust widths)
const C0 = 0.787 / 2
const ph = (src, w, ar, dy, flip) => ({ src, w, ar, ya: C0 + dy - (w * ar) / 2, flip })
const PHOTO = {
  crust: ph(crustP, 1, 0.787, 0),
  sauce: ph(sauceP, 0.84, 0.799, 0.01),
  mozz: ph(mozzP, 0.8, 0.777, 0.015),
  pep: ph(pepP, 0.74, 0.771, 0.02),
  mush: ph(mushP, 0.8, 0.737, 0.02, true),
  olive: ph(oliveP, 0.58, 0.757, 0.025, true),
  basil: ph(basilP, 0.78, 0.728, 0.03),
}

const dish = {
  id: 'pizza', cat: 'Wood-fired', name: 'Margherita Nera', price: 399, hot: true,
  tagline: 'Forty-eight-hour dough, blistered at 450°C and finished with basil.',
  R: 1.34, elev: 0.42, gap: 0.85, shift: 0.75,
  layers: [
    { id: 'crust', name: 'Sourdough crust', desc: 'Slow-fermented for 48 hours, leopard-spotted in the wood oven.', y: 0, h: 0.24, C: Crust },
    { id: 'sauce', name: 'San Marzano sauce', desc: 'Hand-crushed tomatoes with sea salt and a little olive oil.', y: 0.075, h: 0.04, C: Sauce },
    { id: 'mozz', name: 'Fior di latte', desc: 'Fresh cow’s-milk mozzarella that melts into creamy pools.', y: 0.1, h: 0.08, C: Mozzarella },
    { id: 'pep', name: 'Spicy chicken pepperoni', desc: 'Chicken pepperoni, thin-sliced so the edges cup and crisp in the heat.', y: 0.15, h: 0.06, C: Pepperoni },
    { id: 'mush', name: 'Cremini mushrooms', desc: 'Sliced fine and roasted for a deep, earthy note.', y: 0.16, h: 0.04, C: Mushrooms },
    { id: 'olive', name: 'Kalamata olives', desc: 'Briny, buttery olives from the Peloponnese.', y: 0.17, h: 0.05, C: Olives },
    { id: 'basil', name: 'Fresh basil', desc: 'Added the moment it leaves the oven so it stays bright.', y: 0.17, h: 0.08, C: Basil },
  ],
}

dish.photo = { expK: 0.48, expGap: 0.1, maxW: 0.86, layers: dish.layers.map((l) => ({ ...l, ...PHOTO[l.id] })) }
export default dish
