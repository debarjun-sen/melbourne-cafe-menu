import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { bumpTex } from '../three/geo'
import { H, HC, ROOT_CLOSED, TC, W, WC, bendLeaf, createLeaf, createMotion, depthOf, easeCover, leafZ, stepMotion } from './bookModel'
import { TH, TW, createPages, drawEndpaper, drawFoil, fontsReady, loadPhotos } from './pageArt'
import Surroundings from './Surroundings'
import Candles from './Candles'

const damp = THREE.MathUtils.damp
const FOV = 30

// ---------- artwork ----------
function makeTexture(canvas, aniso, srgb = true) {
  const t = new THREE.CanvasTexture(canvas)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = aniso
  return t
}
// Page textures: text first, then photos one at a time starting from the page the visitor will see.
function useArtwork(firstSpread) {
  const { gl, invalidate } = useThree()
  const [art, setArt] = useState(null)
  useEffect(() => {
    let dead = false, made = null
    fontsReady().then(() => {
      if (dead) return
      const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy())
      const pages = createPages()
      made = { pages, maps: pages.map((p) => makeTexture(p.canvas, aniso)), foil: makeTexture(drawFoil(), aniso, false), endpaper: makeTexture(drawEndpaper(), aniso) }
      setArt(made)
      loadPhotos(pages, firstSpread, (i) => { made.maps[i].needsUpdate = true; invalidate() }, () => dead)
    })
    return () => { dead = true; if (made) [...made.maps, made.foil, made.endpaper].forEach((t) => t.dispose()) }
  }, [])
  return art
}

// ---------- book ----------
const cornerShape = (() => {
  const s = new THREE.Shape()
  s.moveTo(0.02, 0.02); s.lineTo(-0.46, 0.02); s.lineTo(-0.4, -0.05); s.lineTo(-0.16, -0.08); s.quadraticCurveTo(-0.09, -0.09, -0.08, -0.16); s.lineTo(-0.05, -0.4); s.lineTo(0.02, -0.46)
  return s
})()

function Board({ mats, corner, children, ...props }) {
  return (
    <group {...props}>
      <RoundedBox args={[WC, HC, TC]} radius={0.022} smoothness={3} position={[WC / 2, 0, 0]} material={mats.leather} castShadow receiveShadow />
      {[1, -1].map((s) => (
        <mesh key={s} geometry={corner} material={mats.gold} position={[WC, (s * HC) / 2, s > 0 ? -TC / 2 - 0.012 : TC / 2 + 0.012]} rotation-x={s > 0 ? 0 : Math.PI} castShadow />
      ))}
      {children}
    </group>
  )
}

function Book({ art, open, spread, startOpen, reduced, interactive, narrow, onTurn, onDish, onCategory, onOpenTap, onOpened, onClosed }) {
  const { gl, invalidate } = useThree()
  const n = (art.pages.length + 1) / 2
  const D = depthOf(n)
  const motion = useRef(null)
  if (!motion.current) motion.current = createMotion(n, startOpen, spread)
  const geos = useMemo(() => Array.from({ length: n }, createLeaf), [n])
  const corner = useMemo(() => new THREE.ExtrudeGeometry(cornerShape, { depth: TC + 0.024, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 6 }), [])
  const mats = useMemo(() => {
    const leather = new THREE.MeshPhysicalMaterial({ color: '#1b1917', roughness: 0.55, bumpMap: bumpTex(), bumpScale: 0.35, sheen: 0.25, sheenColor: new THREE.Color('#5a4630'), sheenRoughness: 0.6 })
    const gold = new THREE.MeshStandardMaterial({ color: '#e3c084', metalness: 1, roughness: 0.32, emissive: '#6b4a20', emissiveIntensity: 0.25 })
    const foil = new THREE.MeshStandardMaterial({ color: '#ecca8e', metalness: 1, roughness: 0.36, alphaMap: art.foil, transparent: true, emissive: '#8f6c36', emissiveIntensity: 0.42, polygonOffset: true, polygonOffsetFactor: -2 })
    const paperOf = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.78, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.42, envMapIntensity: 0.35 })
    const blank = new THREE.MeshStandardMaterial({ color: '#211c19', roughness: 0.85 })
    const edge = new THREE.MeshStandardMaterial({ color: '#b98d4c', metalness: 0.75, roughness: 0.45 })
    const faces = art.maps.map(paperOf)
    return { leather, gold, foil, blank, edge, faces, endpaper: paperOf(art.endpaper) }
  }, [art])
  useEffect(() => () => { geos.forEach((g) => g.dispose()); corner.dispose(); [mats.leather, mats.gold, mats.foil, mats.blank, mats.edge, mats.endpaper, ...mats.faces].forEach((m) => m.dispose()) }, [geos, corner, mats])

  const leaves = useRef([]), cover = useRef(), spine = useRef(), drawn = useRef([]), opened = useRef(startOpen), closed = useRef(!startOpen)
  const place = () => {
    const m = motion.current, c = easeCover(m.cover.p)
    const a = (Math.PI / 2) * (1 + THREE.MathUtils.smoothstep(m.cover.p, 0.3, 0.95)) // spine folds from upright to flat
    cover.current.position.set(Math.cos(a) * D, 0, Math.sin(a) * D)
    cover.current.rotation.y = -Math.PI * c
    spine.current.rotation.y = -a
    const k = -Math.cos(a), root = ROOT_CLOSED * (1 - k) - (D / 2) * k
    m.leaves.forEach((l, i) => {
      leaves.current[i]?.position.set(root, 0, leafZ(i, n, l.p))
      if (drawn.current[i] !== l.p) { bendLeaf(geos[i], l.p); drawn.current[i] = l.p }
    })
  }
  useLayoutEffect(() => { place(); gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; invalidate() }, [geos])
  useEffect(() => { invalidate() }, [open, spread])

  useFrame((_, raw) => {
    const m = motion.current
    if (stepMotion(m, open, spread, Math.min(raw, 0.05), reduced)) { place(); gl.shadowMap.needsUpdate = true; invalidate() }
    if (open) closed.current = false; else opened.current = false
    if (open && !opened.current && m.cover.p > 0.9) { opened.current = true; onOpened() }
    if (!open && !closed.current && m.cover.p === 0 && m.leaves.every((l) => l.p === 0)) { closed.current = true; onClosed() }
  })

  // tapping: a printed dish or category opens it, anywhere else on a page turns it
  const hit = (e, i) => {
    const l = motion.current.leaves[i], right = e.face?.materialIndex === 4
    if (!interactive || !e.uv || e.face.materialIndex < 4 || l.p !== (right ? 0 : 1)) return null
    const x = e.uv.x * TW, y = (1 - e.uv.y) * TH
    const page = art.pages[i * 2 + (right ? 0 : 1)]
    const r = page?.regions.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
    if (r) return r.dish || r.cat !== undefined ? r : null
    return { turn: narrow ? (x < TW * 0.4 ? -1 : 1) : right ? 1 : -1 }
  }
  const click = (e, i) => {
    e.stopPropagation()
    if (e.delta > 10) return
    if (!open) return onOpenTap()
    const h = hit(e, i)
    if (h?.dish) onDish(h.dish); else if (h?.turn) onTurn(h.turn); else if (h) onCategory(h.cat)
  }
  const cursor = (c) => { gl.domElement.style.cursor = c }
  const tapCover = (e) => { e.stopPropagation(); if (!open && e.delta <= 10) onOpenTap() }

  return (
    <group onPointerOut={() => cursor('')}>
      {/* back cover */}
      <Board mats={mats} corner={corner} position={[0, 0, TC / 2]} />
      {/* spine */}
      <group ref={spine}>
        <RoundedBox args={[D, HC - 0.006, TC]} radius={0.022} smoothness={3} position={[D / 2, 0, -TC / 2]} material={mats.leather} castShadow receiveShadow />
      </group>
      {/* front cover: hinged on the outer edge of the spine */}
      <group ref={cover} onClick={tapCover} onPointerOver={() => !open && cursor('pointer')}>
        <Board mats={mats} corner={corner} position={[0, 0, -TC / 2]}>
          <mesh position={[WC / 2, 0, TC / 2 + 0.002]} material={mats.foil}><planeGeometry args={[WC, HC]} /></mesh>
          {/* pressed hinge groove and two brass binding posts */}
          <mesh position={[0.3, 0, TC / 2 + 0.001]}><planeGeometry args={[0.028, HC - 0.05]} /><meshStandardMaterial color="#040303" roughness={0.9} transparent opacity={0.85} /></mesh>
          {[1.35, -1.35].map((y) => (
            <mesh key={y} position={[0.15, y, TC / 2]} material={mats.gold} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.045, 0.052, 0.03, 24]} /></mesh>
          ))}
          {/* ends exactly where the turned pages end, so none of it shows beyond them */}
          <mesh position={[(W - D / 2) / 2, 0, -TC / 2 - 0.002]} rotation-y={Math.PI} material={mats.endpaper} receiveShadow><planeGeometry args={[W - D / 2, H]} /></mesh>
        </Board>
      </group>
      {geos.map((g, i) => (
        <mesh
          key={i}
          ref={(r) => (leaves.current[i] = r)}
          geometry={g}
          material={[mats.edge, mats.edge, mats.edge, mats.edge, mats.faces[i * 2], mats.faces[i * 2 + 1] ?? mats.blank]}
          castShadow
          receiveShadow
          onClick={(e) => click(e, i)}
          onPointerMove={(e) => { e.stopPropagation(); cursor(hit(e, i) ? 'pointer' : '') }}
        />
      ))}
    </group>
  )
}

// ---------- camera ----------
// Frames the closed book, the open spread, or (on narrow screens) a single page, leaving room for the buttons.
function Rig({ leaves, open, side, narrow, diving, reduced, pad }) {
  const { camera, size, invalidate } = useThree()
  const s = useRef(null), mouse = useRef({ x: 0, y: 0 })
  useEffect(() => {
    if (reduced || !matchMedia('(hover: hover)').matches) return
    const f = (e) => { mouse.current = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 }; invalidate() }
    addEventListener('pointermove', f); return () => removeEventListener('pointermove', f)
  }, [reduced])
  useEffect(() => { invalidate() }, [open, side, narrow, diving, size, pad])

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), D = depthOf(leaves), tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), aspect = size.width / size.height
    const [top, bottom] = open ? pad : [24, 24]
    const free = Math.max(0.35, (size.height - top - bottom) / size.height)
    const fw = !open ? 3.9 : narrow ? W + 0.16 : 2 * WC + D + 0.2
    const fh = open ? HC + 0.12 : HC + 1.5
    const d = Math.max(fh / (2 * tan * free), fw / (2 * tan * aspect))
    const goal = {
      x: !open ? WC / 2 : narrow ? (side ? W / 2 : -W / 2) - D / 2 : -D / 2,
      y: open ? -((bottom - top) / 2 / size.height) * 2 * d * tan : 0.12,
      d: (diving ? 0.62 : 1) * d,
      tilt: open ? 0.015 : 0.085,
      yaw: open ? 0 : -0.1,
    }
    if (!s.current) s.current = reduced ? { ...goal } : { ...goal, d: goal.d * (open ? 1.06 : 1.16), yaw: open ? 0 : -0.3 }
    const c = s.current, k = reduced ? 1e3 : open ? (c.k = damp(c.k ?? 0.5, 2.6, 0.9, dt)) : (c.k = 0.9)
    let rest = 0
    for (const key in goal) { const before = c[key]; c[key] = damp(c[key], goal[key], k, dt); rest = Math.max(rest, Math.abs(c[key] - goal[key])); if (Math.abs(before - goal[key]) < 4e-4) c[key] = goal[key] }
    const sway = open ? 0.035 : 0.1
    c.mx = damp(c.mx ?? 0, mouse.current.x * sway, 3, dt); c.my = damp(c.my ?? 0, mouse.current.y * sway, 3, dt)
    rest = Math.max(rest, Math.abs(c.mx - mouse.current.x * sway), Math.abs(c.my - mouse.current.y * sway))
    const yaw = c.yaw + c.mx, tilt = c.tilt + c.my * 0.6
    camera.position.set(c.x + c.d * Math.sin(yaw) * Math.cos(tilt), c.y + c.d * Math.sin(tilt), c.d * Math.cos(yaw) * Math.cos(tilt))
    camera.lookAt(c.x, c.y, 0)
    if (rest > 5e-4) invalidate()
  })
  return null
}

// Redraws the first page when a category opens or closes, with its rows fading in.
function useCategoryPage(art, cat, reduced) {
  const invalidate = useThree((s) => s.invalidate)
  const drawn = useRef(null)
  useEffect(() => {
    if (!art || drawn.current === cat) return
    drawn.current = cat
    let raf = 0, start
    const paint = (t) => { art.pages[0].draw(cat, t); art.maps[0].needsUpdate = true; invalidate() }
    const tick = (now) => { start ??= now; const t = Math.min(1, (now - start) / 450); paint(t); if (t < 1) raf = requestAnimationFrame(tick) }
    if (reduced) paint(1); else { paint(0); raf = requestAnimationFrame(tick) }
    return () => cancelAnimationFrame(raf)
  }, [art, cat])
}

function World(props) {
  const { gl } = useThree()
  const art = useArtwork(props.spread)
  useCategoryPage(art, props.cat, props.reduced)
  const ready = useRef(false)
  useEffect(() => {
    const lost = (e) => { e.preventDefault(); props.onLost() }
    gl.domElement.addEventListener('webglcontextlost', lost)
    return () => gl.domElement.removeEventListener('webglcontextlost', lost)
  }, [gl])
  // report readiness once the book has actually been drawn
  useFrame(() => { if (art && !ready.current) { ready.current = true; requestAnimationFrame(props.onReady) } })
  return art && (
    <>
      <Book art={art} {...props} />
      <Rig leaves={(art.pages.length + 1) / 2} {...props} />
      <Surroundings />
      <Candles reduced={props.reduced} small={props.narrow} />
    </>
  )
}

export default function BookScene({ paused, small, ...props }) {
  return (
    <Canvas
      className="stage"
      shadows
      frameloop={paused ? 'never' : 'demand'}
      dpr={[1, Math.min(small ? 1.75 : 2, window.devicePixelRatio || 1)]}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMappingExposure: 1.3 }}
      camera={{ fov: FOV, position: [1.5, 0.5, 14], near: 0.5, far: 60 }}
      aria-hidden="true"
    >
      <color attach="background" args={['#0c0806']} />
      <ambientLight intensity={0.35} color="#ffdcb0" />
      <spotLight position={[-3.5, 5.5, 9]} angle={0.5} penumbra={1} intensity={210} color="#fff0d8" castShadow shadow-mapSize={small ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={6} shadow-camera-near={2} shadow-camera-far={24} />
      <Environment resolution={128} frames={1} environmentIntensity={0.95}>
        <Lightformer intensity={2.4} color="#ffd9a0" position={[-3, 3, 5]} rotation-y={Math.PI * 0.8} scale={[3, 5, 1]} />
        <Lightformer intensity={1.6} color="#ffb765" position={[5, 0, 3]} rotation-y={-Math.PI / 2.4} scale={[2, 5, 1]} />
        <Lightformer intensity={1.2} color="#ffe6c2" position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer intensity={0.7} color="#e8a54b" position={[0, 0, 8]} rotation-y={Math.PI} scale={[9, 1.2, 1]} />
      </Environment>
      <World {...props} />
    </Canvas>
  )
}
