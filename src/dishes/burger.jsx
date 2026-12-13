import bunB from '../assets/burger/bun-b.webp'
import lettuceP from '../assets/burger/lettuce.webp'
import pattyP from '../assets/burger/patty.webp'
import cheeseP from '../assets/burger/cheese.webp'
import tomatoP from '../assets/burger/tomato.webp'
import onionP from '../assets/burger/onion.webp'
import picklesP from '../assets/burger/pickles.webp'
import bunT from '../assets/burger/bun-t.webp'
import heroP from '../assets/burger/hero.webp'
import { useMemo } from 'react'
import * as THREE from 'three'
import { lathe, disc, roughen, colorize, displace, mix, smooth, fbm, rand, reseed, matrices, bumpTex } from '../three/geo'
import Inst from '../three/Inst'

function BottomBun() {
  const g = useMemo(() => {
    const p = [[0, 0], [0.6, 0], [0.95, 0.005], [1.04, 0.05], [1.08, 0.14], [1.06, 0.24], [1.0, 0.3], [0.9, 0.325], [0.6, 0.33], [0.3, 0.33], [0, 0.33]].map(([x, y]) => new THREE.Vector2(x, y))
    const g = roughen(lathe(p, 80), 0.025, 6)
    return colorize(g, (v, n, c) => {
      const f = fbm(v.x * 9, v.y * 9, v.z * 9)
      if (n.y > 0.7 && v.y > 0.28) mix(c, '#f3d9a8', '#e2b97a', f)
      else mix(c, '#d99343', '#a8611f', smooth(0.05, 0.3, v.y) * 0.4 + f * 0.6)
    })
  }, [])
  return <mesh geometry={g}><meshStandardMaterial vertexColors roughness={0.62} bumpMap={bumpTex()} bumpScale={0.6} /></mesh>
}

function TopBun() {
  const { g, seeds, mats } = useMemo(() => {
    const p = [new THREE.Vector2(0, 0), new THREE.Vector2(0.95, 0), new THREE.Vector2(1.07, 0.05)]
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * (Math.PI / 2); p.push(new THREE.Vector2(1.1 * Math.pow(Math.cos(a), 0.75), 0.09 + 0.7 * Math.sin(a))) }
    const g = roughen(lathe(p, 96), 0.02, 4)
    colorize(g, (v, n, c) => {
      const f = fbm(v.x * 5, v.y * 5, v.z * 5)
      if (n.y < -0.7) mix(c, '#f3d9a8', '#e6c08a', f)
      else mix(c, '#e09a45', '#8a4316', smooth(0.1, 0.8, v.y) * 0.75 + (f - 0.5) * 0.5)
    })
    reseed(7)
    const list = []
    for (let i = 0; i < 70; i++) {
      const a = 0.25 + rand() * 1.15, th = rand() * Math.PI * 2
      const r = 1.1 * Math.pow(Math.cos(a), 0.75), y = 0.09 + 0.7 * Math.sin(a)
      const nrm = new THREE.Vector3(Math.cos(a) * Math.cos(th), Math.sin(a) * 1.4, Math.cos(a) * Math.sin(th)).normalize()
      list.push({ p: [r * Math.cos(th) + nrm.x * 0.008, y + nrm.y * 0.008, r * Math.sin(th) + nrm.z * 0.008], look: nrm, r: [0, 0, rand() * 6] })
    }
    const seeds = new THREE.SphereGeometry(1, 10, 6); seeds.scale(0.026, 0.05, 0.012)
    return { g, seeds, mats: matrices(list) }
  }, [])
  return (
    <group>
      <mesh geometry={g}><meshPhysicalMaterial vertexColors roughness={0.38} clearcoat={0.5} clearcoatRoughness={0.4} bumpMap={bumpTex()} bumpScale={0.4} /></mesh>
      <Inst geo={seeds} mats={mats}><meshStandardMaterial color="#f6ead0" roughness={0.5} /></Inst>
    </group>
  )
}

function Patty() {
  const g = useMemo(() => {
    const g = disc(1.12, 0.3, 0.09, 10, 96)
    displace(g, (v) => {
      const n = fbm(v.x * 6, v.y * 6, v.z * 6, 4) - 0.5
      const r = Math.hypot(v.x, v.z) || 1
      v.x += (v.x / r) * n * 0.09; v.z += (v.z / r) * n * 0.09; v.y += n * 0.05
    })
    return colorize(g, (v, n, c) => {
      const f = fbm(v.x * 14, v.y * 14, v.z * 14, 4)
      mix(c, '#5a301b', '#1f0f08', f * 1.4 - 0.2)
      if (f > 0.62) c.lerp(new THREE.Color('#8a5232'), 0.5)
    })
  }, [])
  return <mesh geometry={g}><meshStandardMaterial vertexColors roughness={0.55} metalness={0.05} bumpMap={bumpTex()} bumpScale={2} /></mesh>
}

function Cheese() {
  const g = useMemo(() => {
    const g = new THREE.BoxGeometry(2.05, 0.05, 2.05, 36, 1, 36)
    g.rotateY(Math.PI / 4)
    return displace(g, (v) => {
      const r = Math.hypot(v.x, v.z)
      v.y -= 0.85 * Math.pow(Math.max(0, r - 0.92), 2) + (fbm(v.x * 3, 0, v.z * 3) - 0.5) * 0.03
    })
  }, [])
  return <mesh geometry={g} position-y={0.03}><meshPhysicalMaterial color="#f4a62a" roughness={0.32} clearcoat={0.6} emissive="#a34f00" emissiveIntensity={0.12} /></mesh>
}

function Lettuce() {
  const g = useMemo(() => {
    const g = new THREE.RingGeometry(0.02, 1.32, 180, 10)
    g.rotateX(-Math.PI / 2)
    displace(g, (v) => {
      const r = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x)
      const k = Math.pow(r / 1.32, 1.6)
      const rr = r * (1 + 0.05 * Math.sin(a * 7 + 1))
      v.x = Math.cos(a) * rr; v.z = Math.sin(a) * rr
      v.y = (Math.sin(a * 13 + fbm(v.x * 3, 0, v.z * 3) * 6) * 0.07 + (fbm(v.x * 4, 1, v.z * 4) - 0.5) * 0.1) * k
    })
    return colorize(g, (v, n, c) => mix(c, '#d4ea8a', '#3f8a26', Math.hypot(v.x, v.z) / 1.25 + (fbm(v.x * 8, 2, v.z * 8) - 0.5) * 0.4))
  }, [])
  return (
    <group position-y={0.06}>
      <mesh geometry={g}><meshPhysicalMaterial vertexColors side={THREE.DoubleSide} roughness={0.35} clearcoat={0.4} /></mesh>
      <mesh geometry={g} rotation-y={1.3} position-y={0.02} scale={0.93}><meshPhysicalMaterial vertexColors side={THREE.DoubleSide} roughness={0.35} clearcoat={0.4} /></mesh>
    </group>
  )
}

function Tomato() {
  const g = useMemo(() => {
    const g = disc(0.52, 0.1, 0.02, 14, 72)
    return colorize(g, (v, n, c) => {
      const r = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x)
      if (Math.abs(n.y) < 0.5 || r > 0.45) return mix(c, '#d6301f', '#a3170e', fbm(v.x * 9, v.y * 9, v.z * 9))
      const wall = Math.abs(Math.sin(a * 2.5)) < 0.18 || r < 0.12
      if (wall) return mix(c, '#e54a32', '#c8301e', r)
      const seedy = fbm(v.x * 30, 0, v.z * 30) > 0.62
      mix(c, '#ff8a5c', '#e8553a', r * 2)
      if (seedy) c.set('#f6d27a')
    })
  }, [])
  return (
    <group>
      <mesh geometry={g} position={[-0.42, 0, 0.12]}><meshPhysicalMaterial vertexColors roughness={0.22} clearcoat={1} /></mesh>
      <mesh geometry={g} position={[0.45, 0.01, -0.1]} rotation-y={1}><meshPhysicalMaterial vertexColors roughness={0.22} clearcoat={1} /></mesh>
    </group>
  )
}

function Onion() {
  const rings = [[0.5, -0.35, 0.3], [0.38, 0.42, 0.25], [0.3, 0.05, -0.5]]
  return (
    <group position-y={0.03}>
      {rings.map(([R, x, z], i) => (
        <group key={i} position={[x, 0, z]} rotation-x={-Math.PI / 2}>
          <mesh scale={[1, 1, 0.55]}><torusGeometry args={[R, 0.045, 10, 60]} /><meshPhysicalMaterial color="#efe0f0" roughness={0.25} transmission={0} clearcoat={1} /></mesh>
          <mesh scale={[1, 1, 0.55]}><torusGeometry args={[R + 0.04, 0.012, 6, 60]} /><meshStandardMaterial color="#8a2f6e" roughness={0.3} /></mesh>
        </group>
      ))}
    </group>
  )
}

function Pickles() {
  const g = useMemo(() => {
    const g = disc(0.2, 0.045, 0.015, 8, 40)
    roughen(g, 0.02, 9, 2)
    return colorize(g, (v, n, c) => {
      const r = Math.hypot(v.x, v.z)
      if (r > 0.17 || Math.abs(n.y) < 0.5) return c.set('#3d5a1c')
      mix(c, '#c9d27a', '#97a647', r / 0.17)
      if (r > 0.06 && r < 0.12 && fbm(v.x * 40, 0, v.z * 40) > 0.6) c.set('#efe9b8')
    })
  }, [])
  const pos = [[0.5, 0.3], [-0.45, 0.4], [0.05, -0.55], [-0.4, -0.35], [0.15, 0.1]]
  return pos.map(([x, z], i) => <mesh key={i} geometry={g} position={[x, i * 0.004, z]} rotation={[0.05 * i, i, 0]}><meshPhysicalMaterial vertexColors roughness={0.25} clearcoat={0.8} /></mesh>)
}

// photo layers: w = width relative to the bottom bun, ar = image height/width, ya = assembled bottom (in bun widths)
const PHOTO = {
  'bun-b': { src: bunB, w: 1, ar: 0.668, ya: 0 },
  lettuce: { src: lettuceP, w: 1.12, ar: 0.633, ya: 0.28 },
  patty: { src: pattyP, w: 1.02, ar: 0.509, ya: 0.35 },
  cheese: { src: cheeseP, w: 1.02, ar: 0.634, ya: 0.39 },
  tomato: { src: tomatoP, w: 0.95, ar: 0.496, ya: 0.56 },
  onion: { src: onionP, w: 0.85, ar: 0.474, ya: 0.65 },
  pickles: { src: picklesP, w: 0.85, ar: 0.25, ya: 0.75 },
  'bun-t': { src: bunT, w: 1, ar: 0.643, ya: 0.78 },
}

const dish = {
  id: 'burger', cat: 'Burgers', name: 'Smash Royale', price: 14.5,
  tagline: 'Double-seared beef, aged cheddar and a toasted brioche crown.',
  R: 1.15, elev: 0.3, gap: 0.42, shift: 0.75,
  layers: [
    { id: 'bun-b', name: 'Brioche heel', desc: 'Butter-toasted on the flat-top so it stays crisp under the juices.', y: 0, h: 0.33, C: BottomBun },
    { id: 'lettuce', name: 'Butter lettuce', desc: 'Cold, crunchy leaves picked each morning for snap and freshness.', y: 0.27, h: 0.14, C: Lettuce },
    { id: 'patty', name: 'Smashed beef patty', desc: 'Chuck and brisket blend, smashed hard for a deep caramelised crust.', y: 0.43, h: 0.3, C: Patty },
    { id: 'cheese', name: 'Aged cheddar', desc: 'Twelve-month cheddar melted straight onto the hot patty.', y: 0.71, h: 0.06, C: Cheese },
    { id: 'tomato', name: 'Vine tomato', desc: 'Thick-cut heirloom slices, lightly salted.', y: 0.77, h: 0.1, C: Tomato },
    { id: 'onion', name: 'Red onion', desc: 'Shaved thin and rinsed in ice water for a mild, sweet bite.', y: 0.86, h: 0.06, C: Onion },
    { id: 'pickles', name: 'House pickles', desc: 'Dill cucumbers brined for five days in garlic and mustard seed.', y: 0.92, h: 0.05, C: Pickles },
    { id: 'bun-t', name: 'Sesame brioche crown', desc: 'Glazed with egg wash and toasted sesame, baked in-house daily.', y: 0.96, h: 0.8, C: TopBun },
  ],
}

dish.photo = { hero: heroP, heroW: 1.18, heroAr: 0.943, layers: dish.layers.map((l) => ({ ...l, ...PHOTO[l.id] })) }
export default dish
