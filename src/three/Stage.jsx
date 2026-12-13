import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Html, Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { shadowTex } from './geo'

export const STEP = 1.0 // seconds between layers during assembly
const START = 0.45
const damp = THREE.MathUtils.damp

export function geoInfo(dish) {
  let acc = 0
  const ey = dish.layers.map((l) => { const y = acc; acc += (l.eh ?? l.h) + dish.gap; return y })
  return { ey, explodedH: acc - dish.gap, assembledH: Math.max(...dish.layers.map((l) => l.y + l.h)) }
}

function Dish({ dish, view, selected, hovered, onHover, onSelect, onStep, onDone, rot, reduced }) {
  const n = dish.layers.length
  const info = useMemo(() => geoInfo(dish), [dish])
  const S = useRef(null)
  if (!S.current) S.current = { f: Array(n).fill(0), v: Array(n).fill(0), s: Array(n).fill(reduced ? 1 : 0), sv: Array(n).fill(0), t: 0, ti: 0, step: -1, done: false, x: 0, sel: Array(n).fill(0) }
  const root = useRef(), layerRefs = useRef([]), spinRefs = useRef([]), shadow = useRef()
  const viewR = useRef(view), selR = useRef(selected)
  selR.current = selected
  useEffect(() => { viewR.current = view; S.current.t = 0; S.current.step = -1; S.current.done = false }, [view])

  useFrame((state, raw) => {
    const dt = Math.min(raw, 1 / 30), s = S.current, v = viewR.current
    s.t += dt; s.ti += dt
    const time = state.clock.elapsedTime
    let avg = 0
    for (let i = 0; i < n; i++) {
      // entrance: drop in from above, staggered bottom-up
      const sT = s.ti > i * 0.06 ? 1 : 0
      if (reduced) s.s[i] = 1
      else { s.sv[i] += (120 * (sT - s.s[i]) - 15 * s.sv[i]) * dt; s.s[i] += s.sv[i] * dt }
      // explode factor target
      let T = 0
      if (v === 'explode') T = s.t > (n - 1 - i) * 0.05 ? 1 : 0
      else if (v === 'assemble') T = s.t > START + i * STEP ? 0 : 1
      if (reduced) { s.f[i] = T; s.v[i] = 0 }
      else { s.v[i] += (v === "assemble" ? 45 * (T - s.f[i]) - 9 * s.v[i] : 95 * (T - s.f[i]) - 12 * s.v[i]) * dt; s.f[i] += s.v[i] * dt }
      const f = s.f[i], l = dish.layers[i]
      avg += Math.min(1, Math.max(0, f))
      s.sel[i] = damp(s.sel[i], selR.current === i && v === 'explode' ? 1 : 0, 8, dt)
      const g = layerRefs.current[i], sp = spinRefs.current[i]
      if (!g) continue
      const bob = v === 'explode' && !reduced ? Math.sin(time * 1.1 + i * 1.7) * 0.025 * f : 0
      g.position.y = THREE.MathUtils.lerp(l.y, info.ey[i], f) + bob + (1 - s.s[i]) * 1.4
      g.position.x = s.sel[i] * 0.05
      const sc = Math.max(0.001, s.s[i]) * (1 + s.sel[i] * 0.06)
      g.scale.setScalar(sc)
      sp.rotation.y = rot.current.y + f * Math.sin(time * 0.35 + i) * 0.35 + (1 - s.s[i]) * 2
      sp.rotation.x = f * Math.sin(i * 2.3) * 0.08
      sp.rotation.z = f * Math.cos(i * 1.9) * 0.06
    }
    avg /= n
    const centre = THREE.MathUtils.lerp(info.assembledH / 2, info.explodedH / 2, avg)
    s.x = damp(s.x, v === 'explode' || v === 'assemble' ? -dish.shift : 0, 4, dt)
    root.current.position.set(s.x, -centre, 0)
    shadow.current.material.opacity = 0.75 - avg * 0.35
    if (v === 'assemble') {
      const step = Math.min(n - 1, Math.floor((s.t - START) / STEP))
      if (step >= 0 && step !== s.step) { s.step = step; onStep(step) }
      if (!s.done && s.t > START + (n - 1) * STEP + 1.4) { s.done = true; onDone() }
    }
  })

  const showLabels = view === 'explode'
  return (
    <group ref={root}>
      <mesh ref={shadow} rotation-x={-Math.PI / 2} position-y={-0.015} scale={dish.R * 2.8}>
        <planeGeometry />
        <meshBasicMaterial map={shadowTex()} transparent depthWrite={false} opacity={0.7} />
      </mesh>
      {dish.layers.map((l, i) => (
        <group key={l.id} ref={(r) => (layerRefs.current[i] = r)}>
          <group
            ref={(r) => (spinRefs.current[i] = r)}
            onClick={(e) => { if (view !== 'explode' || e.delta > 10) return; e.stopPropagation(); onSelect(i) }}
            onPointerOver={(e) => { if (view !== 'explode') return; e.stopPropagation(); onHover(i) }}
            onPointerOut={() => onHover(null)}
          >
            <l.C />
          </group>
          <Html position={[dish.R + 0.08, Math.min(l.eh ?? l.h, 0.5) / 2, 0]} zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
            <button
              type="button"
              className={'lbl' + (showLabels ? ' on' : '') + (selected === i ? ' sel' : '') + (hovered === i ? ' hov' : '')}
              style={{ transitionDelay: showLabels ? `${0.35 + (n - i) * 0.05}s` : '0s' }}
              onClick={() => onSelect(i)}
              tabIndex={showLabels ? 0 : -1}
              aria-label={`${l.name}: ${l.desc}`}
            >
              <i />
              <span>{l.name}</span>
            </button>
          </Html>
        </group>
      ))}
    </group>
  )
}

function Rig({ dish, view }) {
  const { camera, size } = useThree()
  const look = useRef(new THREE.Vector3())
  const info = useMemo(() => geoInfo(dish), [dish])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const aspect = size.width / size.height
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const e = dish.elev
    const ex = view === 'explode' || view === 'assemble'
    const H = ex ? info.explodedH : info.assembledH
    const W = ex ? 2 * (dish.R + 1.6) : 2 * dish.R
    const [fv, fw, c] = ex ? [0.6, 0.96, -0.01] : view === 'reveal' ? [0.46, 0.8, 0.14] : [0.38, 0.62, 0.06]
    const Hp = H * Math.cos(e) + 2 * dish.R * Math.sin(e)
    const d = Math.max(Hp / 2 / (tanH * fv), W / 2 / (tanH * aspect * fw))
    const ty = -c * d * tanH
    const k = 2.6
    camera.position.x = damp(camera.position.x, 0, k, dt)
    camera.position.y = damp(camera.position.y, ty + d * Math.sin(e), k, dt)
    camera.position.z = damp(camera.position.z, d * Math.cos(e), k, dt)
    look.current.y = damp(look.current.y, ty, k, dt)
    camera.lookAt(look.current)
  })
  return null
}

function Spin({ rot, view, reduced }) {
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30), r = rot.current
    if (!r.drag) {
      r.vel = damp(r.vel, 0, 3, dt)
      const auto = reduced || r.idle < 2.5 ? 0 : view === 'reveal' ? 0.45 : view === 'hero' ? 0.3 : 0.08
      r.y += (r.vel + auto) * dt
    }
    r.idle += dt
  })
  return null
}

export default function Stage(props) {
  const { dish, view, reduced, rot } = props
  return (
    <Canvas
      className="stage"
      dpr={[1, Math.min(2, window.devicePixelRatio || 1)]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: 32, position: [0, 2, 9], near: 0.1, far: 60 }}
      role="img"
      aria-label={`3D view of ${dish.name}`}
    >
      <ambientLight intensity={0.25} color="#ffe6c2" />
      <spotLight position={[3.5, 7, 5]} angle={0.55} penumbra={1} intensity={170} color="#ffe6c2" />
      <directionalLight position={[-5, 3, -5]} intensity={3.2} color="#e8a54b" />
      <directionalLight position={[-4, 1, 4]} intensity={0.45} color="#9db4d6" />
      <Environment resolution={128} frames={1} environmentIntensity={0.75}>
        <Lightformer intensity={2.2} color="#ffe6c2" position={[0, 5, 1]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer intensity={3} color="#fff1dc" position={[4, 1.5, 3]} rotation-y={-Math.PI / 3} scale={[2, 5, 1]} />
        <Lightformer intensity={1.2} color="#9db4d6" position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[3, 4, 1]} />
        <Lightformer form="ring" intensity={2.5} color="#e8a54b" position={[-2, 3, -5]} scale={2.5} />
      </Environment>
      {!reduced && <Sparkles count={36} scale={[7, 6, 3]} size={2.2} speed={0.25} opacity={0.5} color="#e8a54b" />}
      <Rig dish={dish} view={view} />
      <Spin rot={rot} view={view} reduced={reduced} />
      <Dish key={dish.id} {...props} />
    </Canvas>
  )
}
