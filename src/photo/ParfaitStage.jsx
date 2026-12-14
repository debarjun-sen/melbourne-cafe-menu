import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, motionValue, animate, useMotionTemplate } from 'framer-motion'
import Column, { useSize } from './Column'
import glassP from '../assets/parfait/glass.webp'
import bGranola from '../assets/parfait/band-granola.webp'
import bYogurt from '../assets/parfait/band-yogurt.webp'
import bCompote from '../assets/parfait/band-compote.webp'
import bHoney from '../assets/parfait/band-honey.webp'
import bCloud from '../assets/parfait/band-cloud.webp'
import bBerries from '../assets/parfait/band-berries.webp'
import bCrunch from '../assets/parfait/band-crunch.webp'
import granolaP from '../assets/parfait/granola.webp'
import yogurtP from '../assets/parfait/yogurt.webp'
import compoteP from '../assets/parfait/compote.webp'
import honeyP from '../assets/parfait/honey.webp'
import cloudP from '../assets/parfait/cloud.webp'
import berriesP from '../assets/parfait/berries.webp'
import crunchP from '../assets/parfait/crunch.webp'

// Parfait: one jar fills layer by layer. Each step shows a large faded word behind the jar, the ingredient drops into
// the jar mouth and disappears into the rising layer, and the layer is named beside the jar.
const JAR = 1160 / 600 // jar photo height / width
// bands: [left, top, width, height] as fractions of the jar box; sprite = the falling ingredient (w in jar widths)
const BANDS = [
  { src: bGranola, box: [0.08, 0.7216, 0.8267, 0.2388], sprite: granolaP, sw: 0.62, sar: 0.633 },
  { src: bYogurt, box: [0.0733, 0.6181, 0.8483, 0.2819], sprite: yogurtP, sw: 0.56, sar: 0.677 },
  { src: bCompote, box: [0.0633, 0.3707, 0.8717, 0.319], sprite: compoteP, sw: 0.6, sar: 0.648 },
  { src: bHoney, box: [0.0633, 0.3448, 0.8733, 0.2172], sprite: honeyP, sw: 0.34, sar: 1.544, honey: true },
  { src: bCloud, box: [0.0467, 0.2034, 0.91, 0.2147], sprite: cloudP, sw: 0.5, sar: 1.253 },
  { src: bBerries, box: [0.0417, 0.0121, 0.9183, 0.256], sprite: berriesP, sw: 0.62, sar: 0.833, land: true },
  { src: bCrunch, box: [0.0417, 0.0121, 0.9167, 0.256], crumbs: true },
]
// where each layer's label points (fraction of jar height)
const LABEL_Y = [0.84, 0.69, 0.5, 0.385, 0.27, 0.12, 0.05]

const COLUMN = [
  { src: glassP, w: 0.55, ar: JAR, labels: [[0, 0.55]] },
  { src: granolaP, w: 0.8, ar: 0.633, labels: [[1, 0.5]] },
  { src: yogurtP, w: 0.75, ar: 0.677, labels: [[2, 0.5]] },
  { src: compoteP, w: 0.8, ar: 0.648, labels: [[3, 0.5]] },
  { src: honeyP, w: 0.42, ar: 1.544, labels: [[4, 0.6]] },
  { src: cloudP, w: 0.5, ar: 1.253, labels: [[5, 0.5]] },
  { src: berriesP, w: 0.7, ar: 0.833, labels: [[6, 0.5]] },
  { src: crunchP, w: 0.6, ar: 1.029, labels: [[7, 0.55]] },
]

function layout(view, { w: vw, h: vh }) {
  const [t, b] = view === 'reveal' ? [0.12, 0.64] : view === 'assemble' ? [0.24, 0.72] : [0.26, 0.7]
  const Hg = Math.min((b - t) * vh, vw * 0.52 * JAR)
  const Wg = Hg / JAR
  const cx = view === 'assemble' && vw < 700 ? vw * 0.36 : view === 'assemble' ? vw * 0.44 : vw / 2
  return { Hg, Wg, gx: cx - Wg / 2, gy: (t * vh + b * vh) / 2 - Hg / 2, vw }
}

const EASE = [0.22, 0.8, 0.24, 1]

export default function ParfaitStage({ dish, view, selected, hovered, onHover, onSelect, onStep, onDone, reduced }) {
  const size = useSize()
  const scene = view !== 'explode'
  const L = useMemo(() => layout(view === 'explode' ? 'hero' : view, size), [view, size])
  const intro = useRef(view === 'hero')
  const handles = useRef([])
  const cb = useRef({}); cb.current = { onStep, onDone }
  const [word, setWord] = useState({ text: '', k: 0 })
  const [shown, setShown] = useState(BANDS.length) // labels shown beside the jar
  const [crumbs, setCrumbs] = useState(0)

  const mv = useRef(null)
  if (!mv.current) {
    mv.current = {
      jarY: motionValue(0), wordO: motionValue(0),
      p: BANDS.map(() => motionValue(1)), o: BANDS.map(() => motionValue(1)),
      sx: motionValue(0), sy: motionValue(0), sr: motionValue(0), so: motionValue(0), ss: motionValue(1),
      clip: motionValue(0),
      stream: { y: motionValue(0), h: motionValue(0), o: motionValue(0) },
    }
  }
  const M = mv.current
  const [cur, setCur] = useState(-1) // which sprite is falling
  // a soft-edged wipe from the bottom of each band
  const masks = M.p.map((p) => useMotionTemplate`linear-gradient(to top, #000 calc(${p} * 118% - 18%), transparent calc(${p} * 118%))`) // eslint-disable-line react-hooks/rules-of-hooks
  const clipTpl = useMotionTemplate`inset(0 0 max(0px, calc(100% - ${M.clip}px)) 0)`

  const stop = () => { handles.current.forEach((h) => (h.stop ? h.stop() : clearTimeout(h))); handles.current = [] }
  const at = (s, f) => handles.current.push(setTimeout(f, s * 1000))
  const go = (v, to, tr) => handles.current.push(animate(v, to, tr))
  const X = (fx) => L.gx + fx * L.Wg
  const Y = (fy) => L.gy + fy * L.Hg

  function finalState() {
    M.jarY.set(0); M.wordO.set(0); M.so.set(0); M.stream.o.set(0)
    BANDS.forEach((_, i) => { M.p[i].set(1); M.o[i].set(1) })
    setShown(BANDS.length); setCur(-1)
  }

  function step(i, t0) {
    const B = BANDS[i], top = Y(B.box[1] + (B.land ? 0.06 : 0.015))
    at(t0, () => {
      cb.current.onStep(i + 1)
      setWord((w) => ({ text: dish.layers[i + 1].word, k: w.k + 1 })); M.wordO.set(0)
      go(M.wordO, 1, { duration: 0.45 })
      setShown(i + 1)
    })
    if (B.sprite) {
      const w = B.sw * L.Wg, h = w * B.sar
      at(t0 + 0.1, () => {
        setCur(i); M.clip.set(B.land ? 9999 : top)
        M.so.set(1); M.ss.set(1)
        if (B.honey) {
          // dipper glides in above the mouth, tilts and drips a ribbon into the jar
          M.sx.set(X(1.25) - w / 2); M.sy.set(Y(-0.4) - h / 2); M.sr.set(30)
          go(M.sx, X(0.62) - w / 2, { duration: 0.55, ease: EASE }); go(M.sy, Y(-0.17) - h / 2, { duration: 0.55, ease: EASE })
          go(M.sr, 12, { duration: 0.55, ease: EASE })
          at(0.5, () => {
            M.stream.y.set(Y(-0.17) + h * 0.38); M.stream.h.set(0); M.stream.o.set(1)
            go(M.stream.h, top - (Y(-0.17) + h * 0.38), { duration: 0.25, ease: 'easeIn' })
          })
          at(1.25, () => { go(M.stream.y, top, { duration: 0.2, ease: 'easeIn' }); go(M.stream.h, 0, { duration: 0.2, ease: 'easeIn' }) })
          at(1.3, () => { go(M.sx, X(1.3) - w / 2, { duration: 0.45, ease: [0.6, 0, 0.8, 0.4] }); go(M.sy, Y(-0.7) - h / 2, { duration: 0.45, ease: [0.6, 0, 0.8, 0.4] }) })
          at(1.75, () => M.so.set(0))
        } else if (B.land) {
          // berries drop onto the cloud with a small bounce, then settle into the crown
          const land = Y(B.box[1] + 0.03)
          M.sx.set(X(0.5) - w / 2); M.sy.set(Y(-0.9)); M.sr.set(-18); M.ss.set(0.9)
          go(M.sy, [Y(-0.9), land, land - L.Hg * 0.03, land], { duration: 0.75, times: [0, 0.62, 0.82, 1], ease: ['easeIn', 'easeOut', 'easeIn'] })
          go(M.sr, 0, { duration: 0.7 })
          at(0.75, () => go(M.so, 0, { duration: 0.35 }))
        } else {
          // falls into the mouth and is swallowed by the rising layer
          M.sx.set(X(0.5) - w / 2); M.sy.set(Y(-0.75) - h); M.sr.set(i % 2 ? 8 : -8)
          go(M.sy, top - h * 0.15, { duration: 0.75, ease: [0.45, 0, 0.85, 0.5] })
          go(M.sr, 0, { duration: 0.75 })
          go(M.ss, [1, 1, 0.82], { duration: 0.9, times: [0, 0.7, 1] })
          at(0.85, () => go(M.so, 0, { duration: 0.2 }))
        }
      })
    }
    if (B.crumbs) at(t0 + 0.05, () => setCrumbs((c) => c + 1))
    // the layer itself
    const tl = t0 + (B.honey ? 0.8 : B.land ? 0.72 : B.crumbs ? 0.35 : 0.6)
    at(tl, () => {
      if (B.land || B.crumbs) { M.p[i].set(1); go(M.o[i], 1, { duration: B.crumbs ? 0.8 : 0.45 }) }
      else { M.o[i].set(1); go(M.p[i], 1, { duration: B.honey ? 0.7 : 0.85, ease: [0.3, 0.1, 0.3, 1] }) }
    })
    at(t0 + 1.35, () => go(M.wordO, 0, { duration: 0.4 }))
  }

  function build() {
    finalState()
    BANDS.forEach((_, i) => { M.p[i].set(0); M.o[i].set(0) })
    setShown(0)
    M.jarY.set(-L.Hg * 1.5)
    at(0.15, () => { cb.current.onStep(0); go(M.jarY, 0, { type: 'spring', stiffness: 150, damping: 15 }) })
    const S = 1.6, T0 = 0.95
    BANDS.forEach((_, i) => step(i, T0 + i * S))
    at(T0 + BANDS.length * S + 0.2, () => { intro.current = false; if (view === 'assemble') cb.current.onDone() })
  }

  useLayoutEffect(() => {
    stop()
    if (reduced) { finalState(); if (view === 'assemble') at(0.2, () => cb.current.onDone()); return stop }
    if (view === 'assemble' || (view === 'hero' && intro.current)) build()
    else { intro.current = false; finalState() }
    return stop
  }, [view, L])

  const B = cur >= 0 ? BANDS[cur] : null
  const lx = X(1) + 10
  return (
    <div className="pstage" role="img" aria-label={`Photo of ${dish.name}`}>
      <motion.div className="mscene" animate={{ opacity: scene ? 1 : 0 }} transition={{ duration: reduced ? 0 : 0.35 }}>
        <motion.div key={word.k} className="bigword" style={{ opacity: M.wordO, top: Y(0.42) }} aria-hidden="true">{word.text}</motion.div>
        <motion.div className="pshadow2" style={{ left: X(0.02), top: Y(0.95), width: L.Wg * 0.96, height: L.Wg * 0.16, y: M.jarY, opacity: 0.9 }} />
        <motion.div className="pjar" style={{ left: L.gx, top: L.gy, width: L.Wg, height: L.Hg, y: M.jarY }}>
          {BANDS.map((b, i) => (
            <motion.img key={i} src={b.src} alt="" draggable={false} className="pband"
              style={{ left: `${b.box[0] * 100}%`, top: `${b.box[1] * 100}%`, width: `${b.box[2] * 100}%`, height: `${b.box[3] * 100}%`, opacity: M.o[i], WebkitMaskImage: masks[i], maskImage: masks[i], zIndex: i === 6 ? 2 : 1 }} />
          ))}
        </motion.div>
        {B && B.sprite && (
          <motion.div className="pclip" style={{ clipPath: clipTpl }}>
            <motion.img src={B.sprite} alt="" className="mtool" draggable={false} style={{ x: M.sx, y: M.sy, rotate: M.sr, scale: M.ss, opacity: M.so, width: B.sw * L.Wg }} />
          </motion.div>
        )}
        <motion.div className="mstream honey" style={{ x: X(0.5) - L.Wg * 0.015, y: M.stream.y, height: M.stream.h, width: L.Wg * 0.03, opacity: M.stream.o }} />
        <motion.img src={glassP} alt="" draggable={false} className="pjarglass" style={{ left: L.gx, top: L.gy, width: L.Wg, height: L.Hg, y: M.jarY }} />
        {crumbs > 0 && (
          <div key={crumbs} className="crumbs" style={{ left: X(0.2), top: Y(-0.16), width: L.Wg * 0.6, '--fall': `${Y(0.06) - Y(-0.16)}px` }}>
            {Array.from({ length: 30 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) * 0.06}s`, background: i % 3 === 0 ? '#8fa64e' : i % 3 === 1 ? '#c9935a' : '#b07a3e', width: 3 + (i % 3), height: 3 + ((i + 1) % 3) }} />)}
          </div>
        )}
        {view === 'assemble' && BANDS.map((b, i) => (
          <div key={i} className="pl-anchor" style={{ transform: `translate(${lx}px, ${Y(LABEL_Y[i])}px)` }}>
            <span className={'plab' + (i < shown ? ' on' : '') + (i === shown - 1 ? ' new' : '')}>
              <i style={{ width: L.Wg * 0.22 }} /><b>{dish.layers[i + 1].short}</b>
            </span>
          </div>
        ))}
      </motion.div>
      <Column dish={dish} items={COLUMN} show={!scene} selected={selected} hovered={hovered} onHover={onHover} onSelect={onSelect} reduced={reduced} size={size} />
    </div>
  )
}
