import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, motionValue, animate, useMotionTemplate } from 'framer-motion'
import Column, { useSize } from './Column'
import glassP from '../assets/mocha/glass.webp'
import contentsP from '../assets/mocha/contents.webp'
import jugP from '../assets/mocha/jug.webp'
import shotP from '../assets/mocha/shot.webp'
import pitcherP from '../assets/mocha/pitcher.webp'
import pipingP from '../assets/mocha/piping.webp'
import sieveP from '../assets/mocha/sieve.webp'
import beansP from '../assets/mocha/beans.webp'

// Mocha: the glass drops in, then each tool slides in, tips and pours, filling the glass layer by layer,
// cream is piped on, chocolate drizzled, cocoa sifted and beans dropped on top.
const GAR = 980 / 520 // glass photo height / width
// fill levels: fraction of the glass photo (from its top) that is still hidden
const FILL = { empty: 0.9, syrup: 0.745, espresso: 0.59, milk: 0.29, full: 0 }
// pourers: w = width in glass widths, pose = centre in glass box fractions (x of width, y of height), rot = pour angle
const TOOLS = {
  jug: { src: jugP, w: 0.62, ar: 0.859, pose: [0.98, -0.02], rot: -48, stream: [0.53, 0.06], color: '#2a1208', sw: 0.05 },
  shot: { src: shotP, w: 0.36, ar: 1.239, pose: [0.86, -0.04], rot: -78, stream: [0.55, 0.05], color: '#3b1d0e', sw: 0.045 },
  pitcher: { src: pitcherP, w: 0.62, ar: 1.018, pose: [1.0, -0.06], rot: -52, stream: [0.52, 0.06], color: '#e6d3b8', sw: 0.07 },
  piping: { src: pipingP, w: 0.2, ar: 2.884, pose: [0.5, -0.11], rot: 0 },
  drizzle: { src: jugP, w: 0.5, ar: 0.859, pose: [0.9, -0.14], rot: -55, stream: [0.48, -0.02], color: '#2a1208', sw: 0.025 },
  sieve: { src: sieveP, w: 0.72, ar: 0.443, pose: [0.62, -0.1], rot: -8 },
}
const ORDER = ['jug', 'shot', 'pitcher', 'piping', 'drizzle', 'sieve']

const COLUMN = [
  { src: glassP, w: 0.8, ar: GAR * 0.92, labels: [[0, 0.6]], feather: true },
  { src: jugP, w: 0.8, ar: 0.859, labels: [[1, 0.35], [5, 0.75]] },
  { src: shotP, w: 0.5, ar: 1.239, labels: [[2, 0.5]] },
  { src: pitcherP, w: 0.8, ar: 1.018, labels: [[3, 0.5]] },
  { src: pipingP, w: 0.3, ar: 2.884, labels: [[4, 0.5]] },
  { src: sieveP, w: 0.95, ar: 0.443, labels: [[6, 0.5]] },
  { src: beansP, w: 0.55, ar: 0.71, labels: [[7, 0.5]] },
]

function layout(view, { w: vw, h: vh }) {
  const [t, b] = view === 'reveal' ? [0.13, 0.62] : [0.25, 0.71]
  const Hg = Math.min((b - t) * vh, vw * 0.5 * GAR)
  const Wg = Hg / GAR
  return { Hg, Wg, gx: vw / 2 - Wg / 2, gy: (t * vh + b * vh) / 2 - Hg / 2 }
}

export default function MochaStage({ dish, view, selected, hovered, onHover, onSelect, onStep, onDone, reduced }) {
  const size = useSize()
  const scene = view !== 'explode'
  const L = useMemo(() => layout(view === 'explode' ? 'hero' : view, size), [view, size])
  const intro = useRef(view === 'hero')
  const handles = useRef([])
  const cb = useRef({}); cb.current = { onStep, onDone }
  const [cocoa, setCocoa] = useState(0)

  const mv = useRef(null)
  if (!mv.current) {
    const m = () => ({ x: motionValue(0), y: motionValue(0), r: motionValue(0), o: motionValue(0) })
    mv.current = {
      glassY: motionValue(0), glassO: motionValue(1), fill: motionValue(FILL.full),
      beansY: motionValue(0), beansO: motionValue(1), beansR: motionValue(0),
      stream: { x: motionValue(0), y: motionValue(0), h: motionValue(0), o: motionValue(0), w: motionValue(4) },
      streamColor: '#2a1208',
      tools: Object.fromEntries(ORDER.map((k) => [k, m()])),
    }
  }
  const M = mv.current
  const [streamColor, setStreamColor] = useState('#2a1208')
  const mask = useMotionTemplate`linear-gradient(to bottom, transparent calc(${M.fill} * 100% - 0.8%), #000 calc(${M.fill} * 100% + 0.8%))`

  const stop = () => { handles.current.forEach((h) => (h.stop ? h.stop() : clearTimeout(h))); handles.current = [] }
  const at = (s, f) => handles.current.push(setTimeout(f, s * 1000))
  const go = (v, to, tr) => handles.current.push(animate(v, to, tr))

  // positions in px for a tool at glass-box fractions
  const X = (fx) => L.gx + fx * L.Wg
  const Y = (fy) => L.gy + fy * L.Hg
  const offPose = (k) => { const T = TOOLS[k]; return { x: X(1.6) - (T.w * L.Wg) / 2, y: Y(-0.75) } }
  const pose = (k) => { const T = TOOLS[k]; return { x: X(T.pose[0]) - (T.w * L.Wg) / 2, y: Y(T.pose[1]) - (T.w * T.ar * L.Wg) / 2 } }
  const beansLand = () => Y(0.13) - 0.42 * 0.71 * L.Wg

  function finalState() {
    M.glassY.set(0); M.glassO.set(1); M.fill.set(FILL.full)
    M.beansY.set(beansLand()); M.beansO.set(1); M.beansR.set(0)
    M.stream.o.set(0)
    ORDER.forEach((k) => { const o = offPose(k); M.tools[k].x.set(o.x); M.tools[k].y.set(o.y); M.tools[k].o.set(0); M.tools[k].r.set(0) })
  }

  function pour(k, t0, fillTo, step) {
    const T = TOOLS[k], m = M.tools[k], o = offPose(k), p = pose(k)
    at(t0, () => {
      m.x.set(o.x); m.y.set(o.y); m.r.set(14); m.o.set(1)
      go(m.x, p.x, { duration: 0.55, ease: [0.2, 0.8, 0.3, 1] }); go(m.y, p.y, { duration: 0.55, ease: [0.2, 0.8, 0.3, 1] })
      go(m.r, -10, { duration: 0.55 })
      if (step != null) cb.current.onStep(step)
    })
    at(t0 + 0.55, () => go(m.r, T.rot, { duration: 0.32, ease: 'easeInOut' }))
    if (T.stream) {
      const top = Y(T.stream[1]), bottom = Y(Math.max(fillTo, 0.12) + 0.01)
      at(t0 + 0.8, () => {
        setStreamColor(T.color)
        M.stream.x.set(X(T.stream[0]) - (T.sw * L.Wg) / 2); M.stream.w.set(T.sw * L.Wg); M.stream.y.set(top); M.stream.h.set(0); M.stream.o.set(1)
        go(M.stream.h, bottom - top, { duration: 0.16, ease: 'easeIn' })
        if (k === 'drizzle') go(M.stream.x, [X(0.35), X(0.65), X(0.4), X(0.6), X(0.5)], { duration: 0.9, ease: 'easeInOut' })
      })
      at(t0 + 0.92, () => go(M.fill, fillTo, { duration: 0.75, ease: [0.4, 0, 0.3, 1] }))
      at(t0 + 1.7, () => { go(M.stream.y, bottom, { duration: 0.18, ease: 'easeIn' }); go(M.stream.h, 0, { duration: 0.18, ease: 'easeIn' }) })
    }
    if (k === 'piping') {
      at(t0 + 0.6, () => {
        go(m.x, [p.x, p.x - L.Wg * 0.18, p.x, p.x + L.Wg * 0.15, p.x - L.Wg * 0.08, p.x], { duration: 1.1, ease: 'easeInOut' })
        go(m.y, [p.y, p.y + L.Hg * 0.03, p.y + L.Hg * 0.01, p.y - L.Hg * 0.02, p.y - L.Hg * 0.05, p.y - L.Hg * 0.08], { duration: 1.1, ease: 'easeInOut' })
        go(M.fill, FILL.full, { duration: 1.1, ease: 'easeOut' })
      })
    }
    if (k === 'sieve') {
      at(t0 + 0.75, () => { setCocoa((c) => c + 1); go(m.x, [p.x, p.x - 8, p.x + 8, p.x - 8, p.x + 8, p.x - 6, p.x + 6, p.x], { duration: 0.9 }) })
    }
    const out = k === 'piping' || k === 'sieve' ? 1.85 : 1.9
    at(t0 + out, () => {
      go(m.r, 10, { duration: 0.3 })
      go(m.x, o.x, { duration: 0.5, ease: [0.6, 0, 0.8, 0.4] }); go(m.y, o.y, { duration: 0.5, ease: [0.6, 0, 0.8, 0.4] })
    })
    at(t0 + out + 0.5, () => m.o.set(0))
  }

  function build() {
    finalState()
    M.fill.set(FILL.empty + 0.1); M.beansO.set(0)
    M.glassY.set(-L.Hg * 1.4)
    at(0.15, () => { cb.current.onStep(0); go(M.glassY, 0, { type: 'spring', stiffness: 160, damping: 14, mass: 1 }) })
    const S = 1.55
    pour('jug', 0.75, FILL.syrup, 1)
    pour('shot', 0.75 + S, FILL.espresso, 2)
    pour('pitcher', 0.75 + 2 * S, FILL.milk, 3)
    pour('piping', 0.75 + 3 * S, FILL.full, 4)
    pour('drizzle', 0.75 + 4 * S, FILL.full, 5)
    pour('sieve', 0.75 + 5 * S, FILL.full, 6)
    const tb = 0.75 + 6 * S
    at(tb, () => {
      cb.current.onStep(7)
      M.beansO.set(1); M.beansY.set(Y(-0.9)); M.beansR.set(-40)
      const land = beansLand()
      go(M.beansY, [Y(-0.9), land, land - L.Hg * 0.035, land], { duration: 0.75, times: [0, 0.6, 0.8, 1], ease: ['easeIn', 'easeOut', 'easeIn'] })
      go(M.beansR, 0, { duration: 0.6 })
    })
    at(tb + 1.0, () => { intro.current = false; if (view === 'assemble') cb.current.onDone() })
  }

  useLayoutEffect(() => {
    stop()
    if (reduced) { finalState(); if (view === 'assemble') at(0.2, () => cb.current.onDone()); return stop }
    if (view === 'assemble' || (view === 'hero' && intro.current)) build()
    else { intro.current = false; finalState() }
    return stop
  }, [view, L])

  const tool = (k) => {
    const T = TOOLS[k], m = M.tools[k]
    return <motion.img key={k} src={T.src} alt="" className="mtool" draggable={false} style={{ x: m.x, y: m.y, rotate: m.r, opacity: m.o, width: T.w * L.Wg }} />
  }

  return (
    <div className="pstage" role="img" aria-label={`Photo of ${dish.name}`}>
      <motion.div className="mscene" animate={{ opacity: scene ? 1 : 0 }} transition={{ duration: reduced ? 0 : 0.35 }}>
        <motion.div className="mglass" style={{ left: L.gx, top: L.gy, width: L.Wg, height: L.Hg, y: M.glassY, opacity: M.glassO }}>
          <img src={glassP} alt="" draggable={false} />
          <motion.img src={contentsP} alt="" draggable={false} style={{ WebkitMaskImage: mask, maskImage: mask }} />
        </motion.div>
        <motion.div className="mstream" style={{ x: M.stream.x, y: M.stream.y, height: M.stream.h, width: M.stream.w, opacity: M.stream.o, background: `linear-gradient(90deg, ${streamColor}cc, ${streamColor} 45%, ${streamColor}aa)` }} />
        <motion.img src={beansP} alt="" className="mtool" draggable={false} style={{ left: X(0.42) - 0.21 * L.Wg, top: 0, width: 0.42 * L.Wg, y: M.beansY, rotate: M.beansR, opacity: M.beansO }} />
        {cocoa > 0 && (
          <div key={cocoa} className="cocoa" style={{ left: X(0.3), top: Y(-0.08), width: L.Wg * 0.4, height: Y(0.12) - Y(-0.08) }}>
            {Array.from({ length: 26 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * 0.07}s` }} />)}
          </div>
        )}
        {ORDER.map(tool)}
      </motion.div>
      <Column dish={dish} items={COLUMN} show={!scene} selected={selected} hovered={hovered} onHover={onHover} onSelect={onSelect} reduced={reduced} size={size} />
    </div>
  )
}
