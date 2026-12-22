import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, motionValue, animate } from 'framer-motion'
import Column, { maxDish, revealBand, revealCentre, useGlide, useSize } from './Column'
import wholeP from '../assets/cake/whole.webp'
import sliceP from '../assets/cake/slice.webp'
import splashP from '../assets/cake/splash.webp'
import strawP from '../assets/cake/straw.webp'
import blueP from '../assets/cake/blue.webp'
import mintP from '../assets/cake/mint.webp'

// Midnight Berry: the cake cracks open into a fan of floating slices with a ganache splash, berries and gold leaf
// drifting around it, then everything sweeps back together into the whole cake on its slate.
const WAR = 0.93 // whole cake photo height / width
const SLICES = 6
// fan positions in cake widths, relative to the cake centre: [x, y, rotation, scale]
const FAN = Array.from({ length: SLICES }, (_, i) => {
  const t = i / (SLICES - 1) - 0.5 // -0.5 .. 0.5
  return [t * 1.25, -0.12 - Math.cos(t * Math.PI) * 0.18, t * 52, 0.46]
})
const FLOAT = {
  splash: { src: splashP, w: 1.15, ar: 0.639, at: [0, 0.05], rot: -8, z: 1 },
  straw: { src: strawP, w: 0.34, ar: 1.049, at: [-0.52, -0.62], rot: -14, z: 20 },
  blue: { src: blueP, w: 0.26, ar: 1.007, at: [0.55, -0.55], rot: 10, z: 20 },
  mint: { src: mintP, w: 0.3, ar: 1.162, at: [0.5, 0.32], rot: 18, z: 20 },
}
const FLAKES = Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * Math.PI * 2 + (i % 3) * 0.3, r: 0.55 + ((i * 7) % 5) * 0.09, s: 6 + ((i * 5) % 7) }))

const COLUMN = [
  { src: sliceP, w: 1.05, ar: 1.101, labels: [[0, 0.9], [1, 0.72], [2, 0.57], [3, 0.42]] },
  { src: splashP, w: 0.95, ar: 0.639, labels: [[4, 0.5]] },
  { src: strawP, w: 0.5, ar: 1.049, labels: [[5, 0.5]] },
  { src: blueP, w: 0.4, ar: 1.007, labels: [[6, 0.5]] },
  { src: mintP, w: 0.42, ar: 1.162, labels: [[7, 0.5]] },
]

function layout(view, { w: vw, h: vh }, textTop) {
  const [t, b] = view === 'reveal' ? revealBand(vh, textTop) : [0.28, 0.72]
  const W = Math.min(((b - t) * vh) / WAR, vw * 0.72, maxDish(vw, vh))
  return { W, cx: vw / 2, cy: view === 'reveal' ? revealCentre([t, b], vh, W * WAR) : (t * vh + b * vh) / 2 }
}

export default function CakeStage({ dish, view, selected, hovered, onHover, onSelect, onStep, onDone, reduced, textTop }) {
  const size = useSize()
  const scene = view !== 'explode'
  const below = view === 'reveal' ? textTop : 0 // only the reveal depends on it, so a late change cannot restart a build
  const L = useMemo(() => layout(view === 'explode' ? 'hero' : view, size, below), [view, size, below])
  const glide = useGlide({ cx: L.cx, cy: L.cy, w: L.W }, view, reduced)
  const intro = useRef(view === 'hero')
  const handles = useRef([])
  const cb = useRef({}); cb.current = { onStep, onDone }
  const [burst, setBurst] = useState(0)

  const mv = useRef(null)
  if (!mv.current) {
    const m = () => ({ x: motionValue(0), y: motionValue(0), r: motionValue(0), s: motionValue(1), o: motionValue(0) })
    mv.current = { whole: m(), slices: FAN.map(m), float: Object.fromEntries(Object.keys(FLOAT).map((k) => [k, m()])) }
  }
  const M = mv.current
  const stop = () => { handles.current.forEach((h) => (h.stop ? h.stop() : clearTimeout(h))); handles.current = [] }
  const at = (s, f) => handles.current.push(setTimeout(f, s * 1000))
  const go = (v, to, tr) => handles.current.push(animate(v, to, tr))
  const set = (m, o) => Object.entries(o).forEach(([k, v]) => m[k].set(v))
  const tween = (m, o, tr) => Object.entries(o).forEach(([k, v]) => go(m[k], v, tr))

  const sliceW = () => L.W * 0.62
  const finalState = () => {
    set(M.whole, { x: 0, y: 0, r: 0, s: 1, o: 1 })
    M.slices.forEach((m) => set(m, { x: 0, y: 0, r: 0, s: 0.4, o: 0 }))
    Object.values(M.float).forEach((m) => set(m, { x: 0, y: 0, r: 0, s: 0.4, o: 0 }))
  }

  function build() {
    finalState()
    set(M.whole, { o: 0, s: 0.9 })
    // 1. crack open: slices burst out from the centre into a fan
    at(0.15, () => {
      cb.current.onStep(0); setBurst((b) => b + 1)
      M.slices.forEach((m, i) => {
        const [fx, fy, fr, fs] = FAN[i]
        set(m, { x: 0, y: L.W * 0.05, r: 0, s: 0.25, o: 0 })
        tween(m, { x: fx * L.W, y: fy * L.W, r: fr, s: fs }, { type: 'spring', stiffness: 70, damping: 12, delay: Math.abs(i - 2.5) * 0.05 })
        go(m.o, 1, { duration: 0.3, delay: Math.abs(i - 2.5) * 0.05 })
      })
    })
    at(0.45, () => {
      cb.current.onStep(1)
      Object.entries(FLOAT).forEach(([k, f], j) => {
        const m = M.float[k]
        set(m, { x: 0, y: 0, r: 0, s: 0.3, o: 0 })
        tween(m, { x: f.at[0] * L.W, y: f.at[1] * L.W, r: f.rot, s: 1 }, { type: 'spring', stiffness: 55, damping: 11, delay: j * 0.08 })
        go(m.o, 1, { duration: 0.35, delay: j * 0.08 })
      })
    })
    // 2. hang in the air, drifting
    const steps = [2, 3, 4, 5, 6, 7]
    steps.forEach((s, j) => at(0.8 + j * 0.28, () => cb.current.onStep(s)))
    at(1.1, () => {
      M.slices.forEach((m, i) => go(m.y, FAN[i][1] * L.W - 10 - (i % 2) * 6, { duration: 1.3, ease: 'easeInOut' }))
      Object.entries(FLOAT).forEach(([k, f], j) => { go(M.float[k].y, f.at[1] * L.W - 14, { duration: 1.4, ease: 'easeInOut' }); go(M.float[k].r, f.rot + (j % 2 ? 8 : -8), { duration: 1.4 }) })
    })
    // 3. sweep back together
    const T = 2.55
    at(T, () => {
      M.slices.forEach((m, i) => tween(m, { x: (i - 2.5) * L.W * 0.03, y: L.W * 0.02, r: 0, s: 0.62 }, { duration: 0.55, ease: [0.6, 0, 0.4, 1], delay: Math.abs(i - 2.5) * 0.03 }))
      Object.values(M.float).forEach((m) => tween(m, { x: 0, y: -L.W * 0.25, s: 0.35, r: 0 }, { duration: 0.6, ease: [0.6, 0, 0.4, 1] }))
    })
    at(T + 0.45, () => {
      go(M.whole.o, 1, { duration: 0.35 })
      go(M.whole.s, [0.9, 1.035, 0.99, 1], { duration: 0.8, times: [0, 0.4, 0.7, 1], ease: 'easeOut' })
      M.slices.forEach((m) => go(m.o, 0, { duration: 0.3, delay: 0.1 }))
      Object.values(M.float).forEach((m) => go(m.o, 0, { duration: 0.3 }))
      setBurst((b) => b + 1)
    })
    at(T + 1.4, () => { intro.current = false; if (view === 'assemble') cb.current.onDone() })
  }

  useLayoutEffect(() => {
    stop()
    if (reduced) { finalState(); if (view === 'assemble') at(0.2, () => cb.current.onDone()); return stop }
    if (view === 'assemble' || (view === 'hero' && intro.current)) build()
    else { intro.current = false; finalState() }
    return stop
  }, [view, L])

  const place = (w, ar) => ({ left: L.cx - (w * L.W) / 2, top: L.cy - (w * ar * L.W) / 2, width: w * L.W })
  return (
    <div className="pstage" role="img" aria-label={`Photo of ${dish.name}`}>
      <motion.div className="mscene" style={glide} animate={{ opacity: scene ? 1 : 0 }} transition={{ duration: reduced ? 0 : 0.35 }}>
        <div className="pshadow2" style={{ left: L.cx - L.W * 0.55, top: L.cy + L.W * WAR * 0.42, width: L.W * 1.1, height: L.W * 0.14 }} />
        {Object.entries(FLOAT).filter(([, f]) => f.z < 10).map(([k, f]) => (
          <motion.img key={k} src={f.src} alt="" className="mtool" draggable={false} style={{ ...place(f.w, f.ar), x: M.float[k].x, y: M.float[k].y, rotate: M.float[k].r, scale: M.float[k].s, opacity: M.float[k].o }} />
        ))}
        <motion.img src={wholeP} alt="" className="mtool" draggable={false} style={{ ...place(1, WAR), x: M.whole.x, y: M.whole.y, scale: M.whole.s, opacity: M.whole.o, transformOrigin: '50% 80%' }} />
        {M.slices.map((m, i) => (
          <motion.div key={i} className="mtool" style={{ ...place(0.62, 1.101), x: m.x, y: m.y, rotate: m.r, scale: m.s, opacity: m.o }}>
            <img src={sliceP} alt="" draggable={false} style={{ width: '100%', display: 'block', transform: i < 3 ? 'scaleX(-1)' : undefined }} />
          </motion.div>
        ))}
        {Object.entries(FLOAT).filter(([, f]) => f.z >= 10).map(([k, f]) => (
          <motion.img key={k} src={f.src} alt="" className="mtool" draggable={false} style={{ ...place(f.w, f.ar), x: M.float[k].x, y: M.float[k].y, rotate: M.float[k].r, scale: M.float[k].s, opacity: M.float[k].o }} />
        ))}
        {burst > 0 && (
          <div key={burst} className="flakes" style={{ left: L.cx, top: L.cy - L.W * 0.1 }}>
            {FLAKES.map((f, i) => (
              <i key={i} style={{ width: f.s, height: f.s * 0.8, '--tx': `${Math.cos(f.a) * f.r * L.W}px`, '--ty': `${Math.sin(f.a) * f.r * L.W * 0.7}px`, animationDelay: `${(i % 5) * 0.04}s` }} />
            ))}
          </div>
        )}
      </motion.div>
      <Column dish={dish} items={COLUMN} show={!scene} selected={selected} hovered={hovered} onHover={onHover} onSelect={onSelect} reduced={reduced} size={size} />
    </div>
  )
}
