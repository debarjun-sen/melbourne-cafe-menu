import { useLayoutEffect, useMemo, useRef } from 'react'
import { motion } from 'framer-motion'
import Column, { maxDish, revealBand, revealCentre, useGlide, useSize } from './Column'
import { AREA, coffeePainter } from './coffeeShader'
import cupP from '../assets/cappuccino/cup.webp'
import finishedP from '../assets/cappuccino/finished.webp'
import surfacesP from '../assets/cappuccino/surfaces.webp'
import jugP from '../assets/cappuccino/jug.webp'
import beansP from '../assets/cappuccino/beans.webp'
import espressoP from '../assets/cappuccino/espresso.webp'
import foamP from '../assets/cappuccino/foam.webp'

// Hot Cappuccino: espresso fills an empty cup, the jug pours the milk and draws the latte art.
// The cup never changes: only its inside is repainted (coffeeShader.js), and it ends as the finished photo.
// One clock drives everything, so every frame depends only on the time. Positions are pixels of the 1264 px cup photo.
const PHOTO = { x: 60, y: 240, w: 1180, h: 890 }  // part of the photo in cup.webp and finished.webp
const DISH = { x: 645, y: 662, w: 1038, h: 780 }  // centre and size of cup and saucer in it
const JUG = { w: 816, h: 884, lipX: 17, lipY: 543, k: 0.62 } // jug.webp and its pouring lip; k = photo px per image px

const COLUMN = [
  { src: cupP, w: 1.2, ar: 890 / 1180, labels: [[0, 0.55]] },
  { src: beansP, w: 0.72, ar: 570 / 790, labels: [[1, 0.5]] },
  { src: espressoP, w: 0.74, ar: 332 / 649, labels: [[2, 0.5]] },
  { src: jugP, w: 0.6, ar: 884 / 816, labels: [[3, 0.5]] },
  { src: foamP, w: 0.74, ar: 316 / 649, labels: [[4, 0.4]] },
]

// the build, in seconds
const START = 1.1, END = 11 // the clock runs from START to END
const STEPS = [[1.15, 0], [2.1, 2], [5.0, 3], [7.6, 4]] // [time, menu layer]; the beans (layer 1) arrive as the espresso
const clamp = (x) => Math.min(1, Math.max(0, x))
const ramp = (t, a, b) => clamp((t - a) / (b - a))
const ease = (x) => x * x * (3 - 2 * x)
const smooth = (t, a, b) => ease(ramp(t, a, b))
// a stream's leading or trailing end falls faster and faster
const drop = (t, from, top) => top + Math.max(0, t - from) * 500 + Math.max(0, t - from) ** 2 * 1500

function frame(t) {
  const espOn = 2.1, espOff = 4.35, milkOn = 5.35, milkOff = 9.45
  const fill = 0.12 * smooth(t, 2.45, 2.9) + 0.88 * ramp(t, 2.6, 4.6) ** 0.85
  const art = ramp(t, 7.6, 9.5)
  const level = clamp(fill) + 0.8 * smooth(t, 5.7, 8.1) + 0.2 * smooth(t, 7.7, 9.5)
  // jug: swings in, tips, comes closer for the art while it wiggles, lifts off
  const inn = smooth(t, 4.5, 5.35), near = smooth(t, 7.1, 7.8), out = smooth(t, 9.4, 10.4)
  const wiggle = Math.sin((t - 7.8) * 11) * smooth(t, 7.8, 8.2) * (1 - smooth(t, 8.9, 9.3))
  const jug = {
    x: 652 + (1 - inn) * 420 + wiggle * 13 - near * 6 + out * 460,
    y: 120 - (1 - inn) * 170 + near * 48 - smooth(t, 8.9, 9.4) * 14 - out * 230 + Math.sin(t * 2.1) * 2,
    r: 26 - 32 * smooth(t, 4.85, 5.5) - 8 * near + 34 * smooth(t, 9.25, 9.9),
    o: smooth(t, 4.5, 4.8) * (1 - smooth(t, 10.0, 10.4)),
  }
  return {
    jug,
    cup: { o: smooth(t, START, START + 0.5), y: -46 * (1 - ramp(t, START, START + 0.75)) ** 3 },
    done: smooth(t, 9.9, 10.5),
    ink: {
      level, art, crema: ramp(t, 2.7, 4.7), milk: ramp(t, 5.65, 7.9),
      swirl: 0.5 * smooth(t, 2.4, 6) + 1.5 * smooth(t, 5.4, 9),
      ripple: Math.max(0.75 * smooth(t, 2.4, 2.7) * (1 - smooth(t, 4.5, 5.2)), smooth(t, 5.6, 5.85) * (1 - 0.45 * near) * (1 - smooth(t, 9.4, 10))),
      steam: 0.55 * smooth(t, 3, 5) + 0.45 * smooth(t, 9, 11),
      espresso: t < espOn || t > espOff + 1 ? [0, 0] : [t > espOff ? drop(t, espOff, AREA.y) : AREA.y - 60, drop(t, espOn, AREA.y)],
      pour: t < milkOn || t > milkOff + 1 ? [0, 0, 0, 0] : [jug.x + 4, jug.y - 7, t > milkOff ? drop(t, milkOff, jug.y) : jug.y - 80, drop(t, milkOn, jug.y)],
      thick: smooth(t, milkOn, milkOn + 0.35) * (1 - 0.3 * near) * (1 - 0.6 * smooth(t, 9.0, milkOff)),
    },
  }
}

function layout(view, { w: vw, h: vh }, textTop) {
  const ar = DISH.h / DISH.w
  if (view === 'reveal') {
    const band = revealBand(vh, textTop), W = Math.min(((band[1] - band[0]) * vh) / ar, vw * 0.8, maxDish(vw, vh))
    return { W, cx: vw / 2, cy: revealCentre(band, vh, W * ar) }
  }
  // while building, the jug needs room above the cup
  const W = Math.min((vh * (vh < 520 ? 0.36 : 0.38)) / ar, vw * 0.78, maxDish(vw, vh))
  return { W, cx: vw / 2, cy: vh * 0.5 }
}

const picture = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src })

export default function CappuccinoStage({ dish, view, selected, hovered, onHover, onSelect, onStep, onDone, reduced, textTop }) {
  const size = useSize()
  const scene = view !== 'explode'
  const below = view === 'reveal' ? textTop : 0
  const L = useMemo(() => layout(view, size, below), [view, size, below])
  const glide = useGlide({ cx: L.cx, cy: L.cy, w: L.W }, view, reduced)
  const cb = useRef({}); cb.current = { onStep, onDone }
  const host = useRef(null), cup = useRef(null), finished = useRef(null), jug = useRef(null), shadow = useRef(null)
  const k = L.W / DISH.w // screen px per photo px
  const now = useRef({}); now.current = { k, ox: L.cx - DISH.x * k, oy: L.cy - DISH.y * k }
  const painter = useRef(null)
  const clock = useRef(START), drawn = useRef(0)
  const pace = useRef({ d: 2, ms: 16 }) // canvas pixels per screen pixel, lowered when this device cannot keep up

  // the canvas lives as long as the stage; without WebGL the finished photo simply fades in over the empty cup
  useLayoutEffect(() => {
    if (reduced) return
    let dead = false, p = null
    const canvas = document.createElement('canvas')
    host.current.appendChild(canvas)
    const ready = Promise.all([picture(surfacesP), ...[cupP, finishedP, jugP].map((s) => picture(s).catch(() => null))])
      .then(([im]) => { if (!dead) p = coffeePainter(canvas, im) }).catch(() => {}).then(() => p)
    painter.current = { ready, get: () => (p && !p.lost() ? p : null) }
    return () => { dead = true; painter.current = null; p?.free(); canvas.remove() }
  }, [reduced])

  const paint = (t, skip, seconds) => {
    const f = frame(t), { k, ox, oy } = now.current, p = painter.current?.get()
    const show = Math.max(f.done, skip) // the finished photo takes over from the painted surface
    cup.current.style.opacity = f.cup.o
    cup.current.style.transform = shadow.current.style.transform = `translateY(${f.cup.y * k}px)`
    shadow.current.style.opacity = f.cup.o
    finished.current.style.opacity = p ? show : Math.max(show, smooth(t, 5.7, 8.5))
    jug.current.style.opacity = f.jug.o * (1 - skip)
    jug.current.style.transform = `translate(${ox + (f.jug.x - JUG.lipX * JUG.k) * k}px, ${oy + (f.jug.y - JUG.lipY * JUG.k) * k}px) rotate(${f.jug.r}deg)`
    if (p) {
      const d = Math.min(devicePixelRatio || 1, pace.current.d)
      p.size(Math.round(AREA.w * k * d), Math.round(AREA.h * k * d))
      p.draw({ ...f.ink, time: seconds, level: show >= 1 ? 0 : f.ink.level, steam: Math.max(f.ink.steam, skip) })
    }
  }

  useLayoutEffect(() => {
    if (view === 'explode') { clock.current = START; return } // fading out: leave the last picture alone
    if (reduced) {
      paint(END, 1, 0)
      if (view !== 'assemble') return
      const id = setTimeout(() => cb.current.onDone(), 200)
      return () => clearTimeout(id)
    }
    let raf, last = 0, dead = false, step = 0, skip = 0
    const from = drawn.current
    if (view === 'assemble') { clock.current = START; paint(START, 0, from) }
    const tick = (ms) => {
      const gap = last ? ms - last : 16, dt = Math.min(0.1, gap / 1000); last = ms
      const q = pace.current
      if (gap < 500) q.ms += (gap - q.ms) * 0.08
      if (q.ms > 30 && q.d > 0.75) { q.d = Math.max(0.75, Math.min(q.d, devicePixelRatio || 1) * 0.75); q.ms = 16 }
      drawn.current += dt // steam and ripples keep moving after the build
      if (view === 'assemble') {
        clock.current = Math.min(END, clock.current + dt)
        while (step < STEPS.length && clock.current >= STEPS[step][0]) cb.current.onStep(STEPS[step++][1])
      } else if (clock.current < END) { // skipped: fade to the finished cup
        skip = Math.min(1, skip + dt / 0.45)
        if (skip === 1) clock.current = END
      }
      paint(clock.current, ease(skip), drawn.current)
      if (view === 'assemble' && clock.current === END) cb.current.onDone()
      raf = requestAnimationFrame(tick)
    }
    // start once the pictures are there, but never keep the visitor waiting for them
    Promise.race([painter.current.ready, new Promise((r) => setTimeout(r, 5000))]).then(() => { if (!dead) raf = requestAnimationFrame(tick) })
    return () => { dead = true; cancelAnimationFrame(raf) }
  }, [view, reduced])

  const { ox, oy } = now.current
  const box = { left: ox + PHOTO.x * k, top: oy + PHOTO.y * k, width: PHOTO.w * k, height: PHOTO.h * k }
  return (
    <div className="pstage" role="img" aria-label={`Photo of ${dish.name}`}>
      <motion.div className="mscene" style={glide} animate={{ opacity: scene ? 1 : 0 }} transition={{ duration: reduced ? 0 : 0.35 }}>
        <div ref={shadow} className="pshadow2" style={{ left: L.cx - L.W * 0.56, top: L.cy + L.W * 0.25, width: L.W * 1.12, height: L.W * 0.17 }} />
        <img ref={cup} src={cupP} alt="" className="cap" draggable={false} style={{ ...box, opacity: 0 }} />
        <img ref={finished} src={finishedP} alt="" className="cap finished" draggable={false} style={{ ...box, opacity: 0 }} />
        <div ref={host} className="cap brew" style={{ left: ox + AREA.x * k, top: oy + AREA.y * k, width: AREA.w * k, height: AREA.h * k }} />
        <img ref={jug} src={jugP} alt="" className="cap jug" draggable={false} style={{ width: JUG.w * JUG.k * k, opacity: 0, transformOrigin: `${(JUG.lipX / JUG.w) * 100}% ${(JUG.lipY / JUG.h) * 100}%` }} />
      </motion.div>
      <Column dish={dish} items={COLUMN} show={!scene} selected={selected} hovered={hovered} onHover={onHover} onSelect={onSelect} reduced={reduced} size={size} />
    </div>
  )
}
