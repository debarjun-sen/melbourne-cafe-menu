import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, motionValue, animate } from 'framer-motion'
import { LIFT, buildBand, maxDish, partsBand, partsX, revealBand, revealCentre, useSize } from './Column'

// Photo-based dish built from real cut-out ingredient photos.
//  hero (first load): the ingredients fall in from above the screen and stack up under gravity, then cross-fade to the finished photo.
//  explode: the stack lifts apart into a labelled column.
//  assemble: the whole column falls together; the lowest layer lands first and the rest follow in a wave, each with a small bounce and squash.
//  reveal: the finished stack rises from the centre to make room for the details.
const REF = 300 // px width the images are laid out at before scaling
const GLIDE = [0.4, 0, 0.2, 1]
const PHYS = {
  // G: gravity, C: air drag (sets terminal speed), rel: release time per layer, lift: start height above the screen
  build: { G: 13, C: 1.5, rel: (i) => 0.3 + i * 0.36, gap: 0.25, bounce: 0.14 },
  intro: { G: 15, C: 1.2, rel: (i) => 0.35 + i * 0.17, gap: 0.3, bounce: 0.18 },
  // build: the same fall, paced so each ingredient can be seen landing before the next
}

function layout(dish, view, { w: vw, h: vh }, textTop) {
  const L = dish.photo.layers
  const asm = L.map((l) => l.ya)
  const Ha = Math.max(...L.map((l) => l.ya + l.w * l.ar))
  const exp = []; let acc = 0
  const K = dish.photo.expK ?? 0.74, G0 = dish.photo.expGap ?? 0.08
  L.forEach((l) => { exp.push(acc); acc += l.w * l.ar * K + G0 })
  const He = exp[exp.length - 1] + L[L.length - 1].w * L[L.length - 1].ar
  const ex = view === 'explode' || view === 'assemble'
  const narrow = vw < 700
  const [t, b] = view === 'hero' ? [0.26, 0.71] : view === 'reveal' ? revealBand(vh, textTop) : view === 'build' ? buildBand(vh) : partsBand(vh)
  const avail = (b - t) * vh
  const Wd = ex ? Math.min(avail / He, vw * (narrow ? 0.44 : 0.3), 260) : Math.min(avail / Ha, vw * (dish.photo.maxW ?? 0.66), maxDish(vw, vh))
  const cx = ex ? partsX(vw, vh, Wd) : vw / 2
  const H = ex ? He : Ha
  const base = (view === 'reveal' ? revealCentre([t, b], vh, H * Wd) : (t * vh + b * vh) / 2) + (H * Wd) / 2
  return { Wd, cx, base, asm, exp, ex }
}

export default function PhotoStage({ dish, view, selected, hovered, onHover, onSelect, onStep, onDone, reduced, textTop }) {
  const size = useSize()
  const below = view === 'reveal' ? textTop : 0 // only the reveal depends on it, so a late change cannot restart a build
  const L = dish.photo.layers, n = L.length
  const g = useMemo(() => layout(dish, view, size, below), [dish, view, size, below])
  const [built, setBuilt] = useState(view !== 'hero' || reduced)
  const [building, setBuilding] = useState(false)
  const [shadow, setShadow] = useState(null)
  const introDone = useRef(view !== 'hero' || reduced)
  const raf = useRef(0), anims = useRef([]), mounted = useRef(false)
  const cb = useRef({}); cb.current = { onStep, onDone }
  const mv = useRef(null)
  if (!mv.current) mv.current = L.map(() => ({ x: motionValue(0), y: motionValue(-2000), s: motionValue(1), o: motionValue(1), sy: motionValue(1), sx: motionValue(1), r: motionValue(0) }))
  const M = mv.current

  const stop = () => { cancelAnimationFrame(raf.current); anims.current.forEach((a) => a.stop()); anims.current = [] }
  const go = (v, to, tr) => anims.current.push(animate(v, to, reduced || !mounted.current ? { duration: 0 } : tr))

  // move every layer to where the current view wants it
  function settle() {
    L.forEach((l, i) => {
      const m = M[i], sel = selected === i && view === 'explode'
      const y = view === 'explode' ? g.exp[i] : g.asm[i]
      if (view === 'reveal') { // one shared curve, so the stack rises as a whole
        go(m.x, g.cx, LIFT); go(m.s, g.Wd / REF, LIFT); go(m.y, g.base - y * g.Wd, LIFT)
        go(m.sy, 1, LIFT); go(m.sx, 1, LIFT); go(m.r, 0, LIFT)
        return
      }
      go(m.x, g.cx + (sel ? 6 : 0), { type: 'spring', stiffness: 80, damping: 18 })
      go(m.s, (g.Wd / REF) * (sel ? 1.08 : 1), { type: 'spring', stiffness: 80, damping: 18 })
      go(m.y, g.base - y * g.Wd, view === 'explode'
        ? { type: 'spring', stiffness: 85, damping: 12, delay: (n - 1 - i) * 0.06 }
        : { type: 'spring', stiffness: 90, damping: 17, delay: i * 0.03 })
      go(m.sy, 1, { duration: 0.4 }); go(m.sx, 1, { duration: 0.4 }); go(m.r, 0, { duration: 0.4 })
    })
  }

  // gravity simulation in screen px (y down). Layer i rests at rest[i] and never passes through the layer below.
  function fall(kind, g, fromAssemble) {
    const P = fromAssemble ? PHYS.build : PHYS[kind]
    const Wd = g.Wd, { w: vw, h: vh } = size
    // where the finished stack should end up: centred in the space between the copy and the buttons
    const Ha = Math.max(...L.map((l) => l.ya + l.w * l.ar))
    const baseA = kind === 'intro' ? g.base : Math.min(vh * 0.83, (0.19 * vh + 0.83 * vh) / 2 + (Ha * Wd) / 2)
    const rest = L.map((_, i) => baseA - g.asm[i] * Wd)
    const S = L.map((_, i) => ({
      p: kind === 'intro' ? rest[i] - g.base - Wd * (1.4 + i * P.gap) : g.base - g.exp[i] * Wd,
      v: 0, landed: false, hit: false, bounces: 0, sq: 0, sqv: 0,
      tilt: kind === 'intro' ? (i % 2 ? 1 : -1) * (3 + (i % 3) * 2) : (i % 2 ? 1 : -1) * 1.5,
    }))
    const cxA = kind === 'intro' ? g.cx : vw / 2
    L.forEach((_, i) => {
      M[i].s.set(Wd / REF); M[i].o.set(1); M[i].y.set(S[i].p); M[i].r.set(kind === 'intro' ? S[i].tilt : 0)
      if (kind === 'intro') M[i].x.set(g.cx)
      else anims.current.push(animate(M[i].x, cxA, reduced ? { duration: 0 } : { duration: 2.2, ease: GLIDE, delay: 0.3 + i * 0.12 }))
    })
    setShadow({ x: cxA, y: baseA, w: Wd })
    let t = 0, last = performance.now(), quiet = 0
    const tick = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now; t += dt
      let settled = true
      S.forEach((s, i) => {
        const m = M[i]
        if (!s.landed) {
          settled = false
          if (t >= P.rel(i) - (fromAssemble ? 0.3 : 0)) {
            s.v += (P.G * Wd - P.C * s.v) * dt
            s.p += s.v * dt
          }
          if (i > 0 && !S[i - 1].landed) {
            const max = S[i - 1].p - (rest[i - 1] - rest[i])
            if (s.p > max) { s.p = max; s.v = Math.min(s.v, S[i - 1].v) }
          }
          if (s.p >= rest[i] && s.v > 0) {
            s.p = rest[i]
            if (!s.hit) { s.hit = true; if (kind === 'assemble' || fromAssemble) cb.current.onStep(i) }
            s.sqv -= Math.min(2.2, (s.v / Wd) * 0.9) // squash on impact
            if (s.bounces < 1 && s.v > 0.5 * Wd) { s.v = -s.v * P.bounce; s.bounces++ } else { s.v = 0; s.landed = true }
          }
          const air = s.hit ? 0.25 : Math.min(1, s.v / (1.5 * Wd)) + 0.35
          m.r.set(m.r.get() + (s.tilt * air - m.r.get()) * Math.min(1, dt * (s.hit ? 14 : 4)))
        } else {
          m.r.set(m.r.get() * Math.max(0, 1 - dt * 14))
        }
        s.sqv += (-320 * s.sq - 15 * s.sqv) * dt
        s.sq += s.sqv * dt
        if (Math.abs(s.sq) > 0.01 || Math.abs(s.sqv) > 0.1) settled = false
        m.sy.set(1 + s.sq); m.sx.set(1 - s.sq * 0.55)
        m.y.set(s.p)
      })
      if (settled) quiet += dt; else quiet = 0
      if (quiet > 0.15) {
        setBuilding(false)
        if (kind === 'intro' && !fromAssemble) { introDone.current = true; setBuilt(true) } else { const d = setTimeout(() => cb.current.onDone(), 250); anims.current.push({ stop: () => clearTimeout(d) }) }
        return
      }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }

  useLayoutEffect(() => {
    stop()
    if (view === 'assemble') {
      // same build as the first load: clear the column off the top of the screen, then drop everything in again
      setBuilt(false); setBuilding(!reduced)
      const lay = layout(dish, 'build', size)
      if (reduced) {
        const tm = setTimeout(() => cb.current.onDone(), 200) // no falling: go straight to the finished dish
        anims.current.push({ stop: () => clearTimeout(tm) })
      } else {
        L.forEach((_, i) => anims.current.push(animate(M[i].y, -g.Wd * (1.2 + (n - i) * 0.15), { duration: 0.45, ease: [0.5, 0, 0.9, 0.5], delay: (n - 1 - i) * 0.035 })))
        const tm = setTimeout(() => fall('intro', lay, true), 450 + n * 35)
        anims.current.push({ stop: () => clearTimeout(tm) })
      }
    }
    else if (view === 'hero' && !introDone.current) { setBuilding(true); fall('intro', g) }
    else { setShadow(null); setBuilding(false); if (view === 'hero' || view === 'reveal') setBuilt(true); settle() }
    mounted.current = true
    return stop
  }, [view, g])

  // selection nudges the chosen ingredient out a little
  useEffect(() => {
    if (view !== 'explode') return
    L.forEach((_, i) => {
      const sel = selected === i
      anims.current.push(animate(M[i].x, g.cx + (sel ? 6 : 0), { type: 'spring', stiffness: 120, damping: 16 }))
      anims.current.push(animate(M[i].s, (g.Wd / REF) * (sel ? 1.08 : 1), { type: 'spring', stiffness: 120, damping: 16 }))
    })
  }, [selected])

  const t = (o) => (reduced ? { duration: 0 } : o)
  return (
    <div className={'pstage' + (view === 'explode' ? '' : ' stacked')} role="img" aria-label={`Photo of ${dish.name}`}>
      <motion.div
        className="pshadow"
        initial={{ x: g.cx, y: g.base, scaleX: 0.2, opacity: 0 }}
        animate={{ x: shadow ? shadow.x : g.cx, y: shadow ? shadow.y : g.base, scaleX: ((shadow ? shadow.w : g.Wd) * 1.3) / 100, opacity: g.ex && !building ? 0.35 : 0.85 }}
        transition={t({ ...LIFT, delay: building && view === 'hero' ? 0.6 : 0 })}
      />
      {L.map((l, i) => {
        const sel = selected === i && view === 'explode'
        return (
          <motion.div key={l.id} className="player" style={{ zIndex: 10 + i, x: M[i].x, y: M[i].y, scale: M[i].s, opacity: M[i].o }}>
            <motion.div className="psquash" style={{ scaleY: M[i].sy, scaleX: M[i].sx, rotate: M[i].r }}>
              <img
                src={l.src}
                alt=""
                draggable={false}
                className={'pimg' + (sel ? ' sel' : '') + (hovered === i && view === 'explode' ? ' hov' : '') + (view === 'explode' && !reduced ? ' bob' : '')}
                style={{ width: l.w * REF, left: (-l.w * REF) / 2, animationDelay: `${-i * 0.7}s`, '--fx': l.flip ? -1 : 1 }}
                onClick={() => view === 'explode' && onSelect(i)}
                onPointerEnter={() => view === 'explode' && onHover(i)}
                onPointerLeave={() => onHover(null)}
              />
            </motion.div>
          </motion.div>
        )
      })}

      {L.map((l, i) => {
        const cyl = g.base - (g.exp[i] + l.w * l.ar * 0.45) * g.Wd
        const on = view === 'explode'
        return (
          <motion.div key={l.id} className="pl-anchor" style={{ '--room': `${size.w - g.cx - g.Wd * 0.58}px` }} initial={false} animate={{ x: g.cx + g.Wd * 0.58, y: cyl }} transition={t({ type: 'spring', stiffness: 70, damping: 16 })}>
            <button
              type="button"
              className={'lbl' + (on ? ' on' : '') + (selected === i ? ' sel' : '') + (hovered === i ? ' hov' : '')}
              style={{ '--d': on ? `${0.5 + (n - 1 - i) * 0.09}s` : '0s' }}
              onClick={() => onSelect(i)}
              tabIndex={on ? 0 : -1}
              aria-label={`${l.name}: ${l.desc}`}
            >
              <i />
              <span>{l.name}</span>
            </button>
          </motion.div>
        )
      })}
    </div>
  )
}
