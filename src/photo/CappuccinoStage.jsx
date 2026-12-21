import { useLayoutEffect, useMemo, useRef } from 'react'
import { motion } from 'framer-motion'
import Column, { revealBand, revealCentre, useGlide, useSize } from './Column'
import { AREA, coffeePainter } from './coffeeShader'
import cupP from '../assets/cappuccino/cup.webp'
import finishedP from '../assets/cappuccino/finished.webp'
import surfacesP from '../assets/cappuccino/surfaces.webp'
import jugP from '../assets/cappuccino/jug.webp'
import beanA from '../assets/cappuccino/bean-a.webp'
import beanB from '../assets/cappuccino/bean-b.webp'
import beansP from '../assets/cappuccino/beans.webp'
import espressoP from '../assets/cappuccino/espresso.webp'
import foamP from '../assets/cappuccino/foam.webp'

// Hot Cappuccino: beans tumble past an empty cup, espresso fills it, the jug pours the milk and draws the latte art.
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

// falling beans: start time, x, size, spin (deg/s), depth (behind the cup, or close to the camera and out of focus)
const BEANS = [
  { t: 0.0, x: 380, s: 92, r: 210, back: true }, { t: 0.1, x: 900, s: 100, r: -260, back: true }, { t: 0.18, x: 640, s: 84, r: 300, back: true },
  { t: 0.26, x: 170, s: 128, r: -190 }, { t: 0.36, x: 1120, s: 136, r: 230 }, { t: 0.42, x: 500, s: 96, r: -280, back: true },
  { t: 0.52, x: 790, s: 88, r: 240, back: true }, { t: 0.6, x: 60, s: 230, r: 120, blur: 5 }, { t: 0.66, x: 1010, s: 110, r: -210, back: true },
  { t: 0.74, x: 300, s: 118, r: 260, back: true }, { t: 0.84, x: 1230, s: 250, r: -110, blur: 6 }, { t: 0.92, x: 1090, s: 124, r: 200 },
  { t: 1.0, x: 580, s: 90, r: -230, back: true }, { t: 1.08, x: 210, s: 132, r: 180 }, { t: 0.05, x: 1080, s: 112, r: 190 },
  { t: 0.14, x: 270, s: 104, r: 240, back: true }, { t: 0.3, x: 720, s: 80, r: -320, back: true }, { t: 0.38, x: 1180, s: 90, r: 250, back: true },
  { t: 0.48, x: 110, s: 96, r: -240, back: true }, { t: 0.7, x: 690, s: 94, r: 280, back: true }, { t: 0.8, x: 450, s: 88, r: -300, back: true }, { t: 0.98, x: 860, s: 98, r: 220, back: true },
]

// the build, in seconds
const STEPS = [0.1, 0.55, 2.1, 5.0, 7.6] // when each menu layer starts
const END = 11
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
    cup: { o: smooth(t, 0, 0.5), y: -46 * (1 - ramp(t, 0, 0.75)) ** 3 },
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
    const band = revealBand(vh, textTop), W = Math.min(((band[1] - band[0]) * vh) / ar, vw * 0.8, 520)
    return { W, cx: vw / 2, cy: revealCentre(band, vh, W * ar) }
  }
  // while building, the jug needs room above the cup
  const W = Math.min((vh * (vh < 520 ? 0.36 : 0.38)) / ar, vw * 0.78, 520)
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
  const host = useRef(null), cup = useRef(null), finished = useRef(null), jug = useRef(null), shadow = useRef(null), beans = useRef([])
  const k = L.W / DISH.w // screen px per photo px
  const now = useRef({}); now.current = { k, ox: L.cx - DISH.x * k, oy: L.cy - DISH.y * k }
  const painter = useRef(null)
  const clock = useRef(0), drawn = useRef(0)
  const pace = useRef({ d: 2, ms: 16 }) // canvas pixels per screen pixel, lowered when this device cannot keep up

  // the canvas lives as long as the stage; without WebGL the finished photo simply fades in over the empty cup
  useLayoutEffect(() => {
    if (reduced) return
    let dead = false, p = null
    const canvas = document.createElement('canvas')
    host.current.appendChild(canvas)
    const ready = Promise.all([picture(surfacesP), ...[cupP, finishedP, jugP, beanA, beanB].map((s) => picture(s).catch(() => null))])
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
    BEANS.forEach((b, i) => {
      const el = beans.current[i], s = t - 0.45 - b.t
      const y = -760 + s * 700 + s * s * 1150
      const on = s > 0 && y < 2300
      el.style.opacity = on ? smooth(y, -700, -350) * (1 - smooth(y, 1250, 1700)) * (1 - skip) : 0
      if (on) el.style.transform = `translate(${ox + (b.x - b.s / 2) * k}px, ${oy + y * k}px) rotate(${i * 67 + b.r * s}deg) scaleY(${0.8 + 0.2 * Math.cos(s * 5 + i)})`
    })
    if (p) {
      const d = Math.min(devicePixelRatio || 1, pace.current.d)
      p.size(Math.round(AREA.w * k * d), Math.round(AREA.h * k * d))
      p.draw({ ...f.ink, time: seconds, level: show >= 1 ? 0 : f.ink.level, steam: Math.max(f.ink.steam, skip) })
    }
  }

  useLayoutEffect(() => {
    if (view === 'explode') { clock.current = 0; return } // fading out: leave the last picture alone
    if (reduced) {
      paint(END, 1, 0)
      if (view !== 'assemble') return
      const id = setTimeout(() => cb.current.onDone(), 200)
      return () => clearTimeout(id)
    }
    let raf, last = 0, dead = false, step = -1, skip = 0
    const from = drawn.current
    if (view === 'assemble') { clock.current = 0; paint(0, 0, from) }
    const tick = (ms) => {
      const gap = last ? ms - last : 16, dt = Math.min(0.1, gap / 1000); last = ms
      const q = pace.current
      if (gap < 500) q.ms += (gap - q.ms) * 0.08
      if (q.ms > 30 && q.d > 0.75) { q.d = Math.max(0.75, Math.min(q.d, devicePixelRatio || 1) * 0.75); q.ms = 16 }
      drawn.current += dt // steam and ripples keep moving after the build
      if (view === 'assemble') {
        clock.current = Math.min(END, clock.current + dt)
        while (step + 1 < STEPS.length && clock.current >= STEPS[step + 1]) cb.current.onStep(++step)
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
  const bean = (b, i) => (
    <img key={i} ref={(el) => { beans.current[i] = el }} src={i % 2 ? beanB : beanA} alt="" className="cap" draggable={false}
      style={{ width: b.s * k, opacity: 0, filter: b.blur ? `blur(${b.blur * k * 2}px) brightness(0.7)` : b.back ? 'brightness(0.72)' : undefined }} />
  )
  return (
    <div className="pstage" role="img" aria-label={`Photo of ${dish.name}`}>
      <motion.div className="mscene" style={glide} animate={{ opacity: scene ? 1 : 0 }} transition={{ duration: reduced ? 0 : 0.35 }}>
        <div ref={shadow} className="pshadow2" style={{ left: L.cx - L.W * 0.56, top: L.cy + L.W * 0.25, width: L.W * 1.12, height: L.W * 0.17 }} />
        {BEANS.map((b, i) => b.back && bean(b, i))}
        <img ref={cup} src={cupP} alt="" className="cap" draggable={false} style={{ ...box, opacity: 0 }} />
        <img ref={finished} src={finishedP} alt="" className="cap finished" draggable={false} style={{ ...box, opacity: 0 }} />
        <div ref={host} className="cap brew" style={{ left: ox + AREA.x * k, top: oy + AREA.y * k, width: AREA.w * k, height: AREA.h * k }} />
        <img ref={jug} src={jugP} alt="" className="cap jug" draggable={false} style={{ width: JUG.w * JUG.k * k, opacity: 0, transformOrigin: `${(JUG.lipX / JUG.w) * 100}% ${(JUG.lipY / JUG.h) * 100}%` }} />
        {BEANS.map((b, i) => !b.back && bean(b, i))}
      </motion.div>
      <Column dish={dish} items={COLUMN} show={!scene} selected={selected} hovered={hovered} onHover={onHover} onSelect={onSelect} reduced={reduced} size={size} />
    </div>
  )
}
