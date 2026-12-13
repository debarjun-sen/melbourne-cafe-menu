import { useMemo } from 'react'
import * as THREE from 'three'
import { lathe, colorize, displace, mix, smooth, fbm, rand, reseed, matrices, beanGeo } from '../three/geo'
import Inst from '../three/Inst'

const BASE = 0.24, TOP = 2.0
const rIn = (y) => 0.6 + (0.76 - 0.6) * ((y - BASE) / (TOP - BASE))

function Glass() {
  const g = useMemo(() => {
    const p = [[0, 0], [0.58, 0], [0.63, 0.02], [0.65, 0.08], [0.8, TOP], [0.815, TOP + 0.03], [0.79, TOP + 0.04], [0.775, TOP], [0.6, BASE + 0.02], [0.55, BASE], [0, BASE]].map(([x, y]) => new THREE.Vector2(x, y))
    return lathe(p, 96)
  }, [])
  return (
    <mesh geometry={g} renderOrder={10}>
      <meshPhysicalMaterial color="#ffffff" transparent opacity={0.16} roughness={0.04} metalness={0} clearcoat={1} envMapIntensity={2.4} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}

// a liquid band filling the glass between y0 and y1 (geometry local base at 0)
function band(y0, y1, c0, c1, wobble = 0) {
  const g = new THREE.CylinderGeometry(rIn(y1) - 0.012, rIn(y0) - 0.012, y1 - y0, 72, 10)
  g.translate(0, (y1 - y0) / 2, 0)
  if (wobble) displace(g, (v) => { if (v.y > y1 - y0 - 0.001) v.y += (fbm(v.x * 4, 0, v.z * 4) - 0.5) * wobble })
  return colorize(g, (v, n, c) => mix(c, c0, c1, v.y / (y1 - y0) + (fbm(v.x * 6, v.y * 6, v.z * 6) - 0.5) * 0.25))
}

const Liquid = ({ y0, y1, c0, c1, rough = 0.2 }) => {
  const g = useMemo(() => band(y0, y1, c0, c1, 0.02), [])
  return <mesh geometry={g}><meshPhysicalMaterial vertexColors roughness={rough} clearcoat={0.8} /></mesh>
}

const swirl = (t, R0 = 0.66, H = 0.78, turns = 3.4, off = 0) => {
  const R = R0 * Math.pow(1 - t, 0.85) + 0.04 + off
  const a = t * Math.PI * 2 * turns
  return new THREE.Vector3(Math.cos(a) * R, t * H + off * 0.6, Math.sin(a) * R)
}

function Cream() {
  const g = useMemo(() => {
    const curve = new (class extends THREE.Curve { getPoint(t) { return swirl(t) } })()
    const g = new THREE.TubeGeometry(curve, 360, 0.15, 14, false)
    displace(g, (v) => { const k = 1 - v.y * 0.35; v.x *= k; v.z *= k })
    return colorize(g, (v, n, c) => mix(c, '#fffaf1', '#efe2cc', fbm(v.x * 9, v.y * 9, v.z * 9)))
  }, [])
  return (
    <group position-y={0.08}>
      <mesh geometry={g}><meshPhysicalMaterial vertexColors roughness={0.55} sheen={1} sheenColor="#fff7e8" /></mesh>
      <mesh position-y={0.05} scale={[0.72, 0.12, 0.72]}><sphereGeometry args={[1, 40, 16]} /><meshStandardMaterial color="#f8eedd" roughness={0.6} /></mesh>
    </group>
  )
}

function Drizzle() {
  const g = useMemo(() => {
    const curve = new (class extends THREE.Curve { getPoint(t) { const p = swirl(t * 0.9 + 0.05, 0.66, 0.78, 2.6, 0.13); p.y += Math.sin(t * 40) * 0.02; return p } })()
    return new THREE.TubeGeometry(curve, 300, 0.028, 8, false)
  }, [])
  return <mesh geometry={g} position-y={0.06}><meshPhysicalMaterial color="#2b1209" roughness={0.12} clearcoat={1} /></mesh>
}

function Cocoa() {
  const { g, mats } = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(0.012, 0)
    reseed(4)
    const list = []
    for (let i = 0; i < 260; i++) {
      const t = Math.pow(rand(), 1.6) * 0.9, p = swirl(t)
      const a = rand() * 6.28, rr = 0.1 + rand() * 0.06
      list.push({ p: [p.x * 1.02 + Math.cos(a) * rr * 0.4, p.y + 0.14 + rand() * 0.04, p.z * 1.02 + Math.sin(a) * rr * 0.4], s: [1 + rand(), 1, 1 + rand()] })
    }
    return { g, mats: matrices(list) }
  }, [])
  return <Inst geo={g} mats={mats}><meshStandardMaterial color="#6a3a1c" roughness={0.9} /></Inst>
}

function Beans() {
  const { g, mats } = useMemo(() => {
    const g = beanGeo()
    return { g, mats: matrices([{ p: [0.06, 0.03, 0.05], r: [0.2, 0.6, 0.1] }, { p: [-0.22, -0.06, -0.08], r: [0.5, 2.2, -0.4] }, { p: [0.2, -0.08, -0.18], r: [-0.3, -1, 0.5] }]) }
  }, [])
  return <Inst geo={g} mats={mats}><meshPhysicalMaterial color="#4a230f" roughness={0.3} clearcoat={0.7} /></Inst>
}

export default {
  id: 'mocha', cat: 'Coffee', name: 'Mocha Royale', price: 6.5,
  tagline: 'Double ristretto, dark chocolate and silky milk under a whipped crown.',
  R: 0.82, elev: 0.2, gap: 0.42, shift: 0.8,
  layers: [
    { id: 'glass', name: 'Weighted glass', desc: 'A heavy-based tumbler that keeps every layer on show.', y: 0, h: 2.04, C: Glass },
    { id: 'syrup', name: 'Dark chocolate sauce', desc: '70% single-origin chocolate melted with a pinch of salt.', y: BASE, h: 0.16, C: () => <Liquid y0={BASE} y1={0.4} c0="#1d0a04" c1="#2e1208" rough={0.1} /> },
    { id: 'espresso', name: 'Double ristretto', desc: 'Short, syrupy shots pulled from our house blend.', y: 0.4, h: 0.55, C: () => <Liquid y0={0.4} y1={0.95} c0="#2f1508" c1="#5a2c12" /> },
    { id: 'milk', name: 'Steamed whole milk', desc: 'Micro-textured to 62°C for a sweet, velvety body.', y: 0.95, h: 0.9, C: () => <Liquid y0={0.95} y1={1.85} c0="#9b6538" c1="#efdcc0" rough={0.35} /> },
    { id: 'cream', name: 'Whipped cream', desc: 'Lightly sweetened Chantilly, piped in a tall swirl.', y: 1.8, h: 0.95, C: Cream },
    { id: 'drizzle', name: 'Chocolate drizzle', desc: 'A ribbon of warm ganache spun over the cream.', y: 1.8, h: 0.9, eh: 0.7, C: Drizzle },
    { id: 'cocoa', name: 'Cocoa dust', desc: 'Raw cocoa powder sifted over the top.', y: 1.8, h: 0.95, eh: 0.6, C: Cocoa },
    { id: 'beans', name: 'Roasted beans', desc: 'Medium-roast Arabica beans from Huila, Colombia.', y: 2.68, h: 0.12, C: Beans },
  ],
}
