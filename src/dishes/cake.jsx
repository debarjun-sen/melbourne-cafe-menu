import wholeP from '../assets/cake/whole.webp'
import { useMemo } from 'react'
import * as THREE from 'three'
import { lathe, disc, roughen, colorize, displace, mix, smooth, fbm, rand, reseed, matrices, leafGeo, bumpTex } from '../three/geo'
import Inst from '../three/Inst'

const Biscuit = () => {
  const g = useMemo(() => {
    const g = roughen(disc(1.0, 0.14, 0.03, 10, 96), 0.03, 14, 3)
    return colorize(g, (v, n, c) => mix(c, '#c58b4c', '#8c5a2b', fbm(v.x * 18, v.y * 18, v.z * 18) * 1.4 - 0.2))
  }, [])
  return <mesh geometry={g}><meshStandardMaterial vertexColors roughness={0.9} bumpMap={bumpTex()} bumpScale={3} /></mesh>
}

const Sponge = () => {
  const g = useMemo(() => {
    const g = roughen(disc(1.0, 0.42, 0.04, 10, 96), 0.018, 10, 3)
    return colorize(g, (v, n, c) => mix(c, '#4a2414', '#26110a', fbm(v.x * 16, v.y * 16, v.z * 16) * 1.3 - 0.15))
  }, [])
  return <mesh geometry={g}><meshStandardMaterial vertexColors roughness={0.85} bumpMap={bumpTex()} bumpScale={4} /></mesh>
}

const Cream = () => {
  const g = useMemo(() => {
    const g = disc(0.99, 0.14, 0.06, 10, 96)
    displace(g, (v) => { const k = 1 + Math.sin((v.y / 0.14) * Math.PI) * 0.035 + (fbm(v.x * 5, v.y * 5, v.z * 5) - 0.5) * 0.03; v.x *= k; v.z *= k })
    return colorize(g, (v, n, c) => mix(c, '#fff3e2', '#f0d9c6', fbm(v.x * 6, v.y * 6, v.z * 6)))
  }, [])
  return <mesh geometry={g}><meshPhysicalMaterial vertexColors roughness={0.5} sheen={0.8} sheenColor="#fff" /></mesh>
}

const Ganache = () => {
  const { top, drip, mats } = useMemo(() => {
    const top = disc(1.035, 0.08, 0.035, 10, 96)
    reseed(9)
    const list = []
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + rand() * 0.15, L = 0.08 + Math.pow(rand(), 1.5) * 0.38
      list.push({ p: [Math.cos(a) * 1.02, 0.05 - L / 2, Math.sin(a) * 1.02], s: [1, L / 0.3, 0.8] })
    }
    const drip = new THREE.CapsuleGeometry(0.045, 0.3, 4, 10)
    return { top, drip, mats: matrices(list) }
  }, [])
  return (
    <group>
      <mesh geometry={top}><meshPhysicalMaterial color="#1e0c06" roughness={0.1} clearcoat={1} clearcoatRoughness={0.05} /></mesh>
      <Inst geo={drip} mats={mats}><meshPhysicalMaterial color="#1e0c06" roughness={0.1} clearcoat={1} /></Inst>
    </group>
  )
}

const Strawberries = () => {
  const { g, mats, cap, capMats } = useMemo(() => {
    const p = []
    for (let i = 0; i <= 14; i++) { const t = i / 14; p.push(new THREE.Vector2(Math.sin(Math.PI * Math.pow(t, 0.75)) * 0.15 * (1 - t * 0.25), t * 0.32)) }
    p[0].x = 0; p[p.length - 1].x = 0
    const g = lathe(p, 32)
    colorize(g, (v, n, c) => { mix(c, '#7c0a12', '#e02c32', v.y / 0.3 + 0.15); if (fbm(v.x * 60, v.y * 60, v.z * 60) > 0.68) c.set('#f2d36b') })
    g.rotateX(Math.PI) // tip up
    g.translate(0, 0.32, 0)
    const cap = leafGeo(0.14, 0.08, 0.3, -0.3)
    const pos = [[0.62, 0], [0.19, 0.59], [-0.5, 0.36], [-0.5, -0.36], [0.19, -0.59], [0, 0]]
    reseed(2)
    const mats = matrices(pos.map(([x, z]) => ({ p: [x, 0, z], r: [(rand() - 0.5) * 0.4, rand() * 6, (rand() - 0.5) * 0.4] })))
    const capList = []
    pos.forEach(([x, z]) => { for (let k = 0; k < 4; k++) capList.push({ p: [x, 0.01, z], r: [0, (k / 4) * 6.28 + x, 0.25] }) })
    return { g, mats, cap, capMats: matrices(capList) }
  }, [])
  return (
    <group>
      <Inst geo={g} mats={mats}><meshPhysicalMaterial vertexColors roughness={0.2} clearcoat={1} /></Inst>
      <Inst geo={cap} mats={capMats}><meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.5} /></Inst>
    </group>
  )
}

const Berries = () => {
  const { mats } = useMemo(() => {
    reseed(13)
    const list = []
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28 + 0.35, r = 0.4 + rand() * 0.45; list.push({ p: [Math.cos(a) * r, 0.065, Math.sin(a) * r] }) }
    return { mats: matrices(list) }
  }, [])
  const g = useMemo(() => new THREE.SphereGeometry(0.07, 18, 12), [])
  return <Inst geo={g} mats={mats}><meshPhysicalMaterial color="#2b3364" roughness={0.55} sheen={1} sheenColor="#8fa0d8" /></Inst>
}

const Garnish = () => {
  const { leaf, leafMats, flake, flakeMats } = useMemo(() => {
    reseed(17)
    const leaf = leafGeo(0.2, 0.12, 0.25, 0.2)
    const leafMats = matrices([{ p: [0.05, 0.36, 0.05], r: [0.5, 0.4, 0] }, { p: [-0.02, 0.36, -0.04], r: [-0.4, 2.6, 0] }, { p: [0.33, 0.06, 0.2], r: [0, 1.6, 0] }])
    const flake = new THREE.PlaneGeometry(0.05, 0.04)
    const fl = []
    for (let i = 0; i < 28; i++) { const a = rand() * 6.28, r = rand() * 0.95; fl.push({ p: [Math.cos(a) * r, 0.02 + rand() * 0.25, Math.sin(a) * r], r: [rand() * 6, rand() * 6, rand() * 6] }) }
    return { leaf, leafMats, flake, flakeMats: matrices(fl) }
  }, [])
  return (
    <group>
      <Inst geo={leaf} mats={leafMats}><meshPhysicalMaterial vertexColors side={THREE.DoubleSide} roughness={0.35} clearcoat={0.5} /></Inst>
      <Inst geo={flake} mats={flakeMats}><meshStandardMaterial color="#e3b453" metalness={1} roughness={0.25} side={THREE.DoubleSide} /></Inst>
    </group>
  )
}

export default {
  id: 'cake', cat: 'Desserts', name: 'Midnight Berry Gâteau', price: 299,
  tagline: 'Dark chocolate sponge, vanilla bean cream and a mirror ganache.',
  finished: { ar: 0.93, stack: [{ src: wholeP, box: [0, 0, 1, 1] }] },
  R: 1.05, elev: 0.36, gap: 0.42, shift: 0.75,
  layers: [
    { id: 'biscuit', name: 'Hazelnut sablé', desc: 'A buttery biscuit base with toasted Piedmont hazelnuts.', y: 0, h: 0.14, C: Biscuit },
    { id: 'sponge1', name: 'Chocolate sponge', desc: 'Moist cocoa sponge soaked with espresso syrup.', y: 0.14, h: 0.42, C: Sponge },
    { id: 'cream', name: 'Vanilla bean cream', desc: 'Madagascan vanilla whipped into mascarpone.', y: 0.56, h: 0.14, C: Cream },
    { id: 'sponge2', name: 'Chocolate sponge', desc: 'A second tier of the same sponge for height.', y: 0.7, h: 0.42, C: Sponge },
    { id: 'ganache', name: 'Mirror ganache', desc: 'Glossy dark chocolate glaze poured warm so it drips.', y: 1.1, h: 0.08, eh: 0.08, C: Ganache },
    { id: 'straw', name: 'Strawberries', desc: 'Sweet local berries, hulled and set tip-up.', y: 1.17, h: 0.33, C: Strawberries },
    { id: 'blue', name: 'Blueberries', desc: 'Plump berries for a burst of tartness.', y: 1.17, h: 0.13, C: Berries },
    { id: 'garnish', name: 'Mint & gold leaf', desc: 'Fresh mint tips and flakes of edible 24k gold.', y: 1.17, h: 0.4, C: Garnish },
  ],
}
