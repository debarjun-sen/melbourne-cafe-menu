import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'

// Photo-based dish: real cut-out ingredient photos, exploded into a labelled column,
// then dropped into place one by one and cross-faded into the finished photo.
export const STEP = 1.1 // seconds between layers during assembly
const START = 0.5
const REF = 300 // px width the images are laid out at before scaling

function useSize() {
  const [s, setS] = useState({ w: innerWidth, h: innerHeight })
  useEffect(() => { const f = () => setS({ w: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  return s
}

function layout(dish, view, { w: vw, h: vh }) {
  const L = dish.photo.layers
  const asm = L.map((l) => l.ya)
  const Ha = Math.max(...L.map((l) => l.ya + l.w * l.ar))
  const exp = []; let acc = 0
  L.forEach((l) => { exp.push(acc); acc += l.w * l.ar * 0.72 + 0.07 })
  const He = exp[exp.length - 1] + L[L.length - 1].w * L[L.length - 1].ar
  const ex = view === 'explode' || view === 'assemble'
  const narrow = vw < 700
  // region the dish may occupy, as [top, bottom] in px
  const [t, b] = view === 'hero' ? [0.26, 0.71] : view === 'reveal' ? [0.12, 0.63] : [0.19, 0.83]
  const avail = (b - t) * vh
  let Wd = ex ? Math.min(avail / He, vw * (narrow ? 0.44 : 0.3), 260) : Math.min(avail / Ha, vw * 0.66, 400)
  const cx = ex ? vw * (narrow ? 0.33 : 0.42) : vw / 2
  const H = ex ? He : Ha
  const base = (t * vh + b * vh) / 2 + (H * Wd) / 2
  return { Wd, cx, base, asm, exp, Ha, ex }
}

export default function PhotoStage({ dish, view, selected, hovered, onHover, onSelect, onStep, onDone, reduced }) {
  const size = useSize()
  const L = dish.photo.layers, n = L.length
  const g = useMemo(() => layout(dish, view, size), [dish, view, size])
  const timers = useRef([])

  useEffect(() => {
    timers.current.forEach(clearTimeout); timers.current = []
    if (view !== 'assemble') return
    const k = reduced ? 0.15 : 1
    L.forEach((_, i) => timers.current.push(setTimeout(() => onStep(i), (START + i * STEP) * 1000 * k)))
    timers.current.push(setTimeout(onDone, (START + (n - 1) * STEP + 1.6) * 1000 * k))
    return () => timers.current.forEach(clearTimeout)
  }, [view])

  const s = g.Wd / REF
  const showLayers = view !== 'hero'
  const heroOn = view === 'hero' || view === 'reveal'
  const t = (o) => (reduced ? { duration: 0 } : o)

  return (
    <div className="pstage" role="img" aria-label={`Photo of ${dish.name}`}>
      <motion.div
        className="pshadow"
        animate={{ x: g.cx, y: g.base, scaleX: (g.Wd * 1.25) / 100, opacity: g.ex ? 0.35 : 0.8 }}
        transition={t({ type: 'spring', stiffness: 70, damping: 18 })}
      />
      {L.map((l, i) => {
        // exploded until its turn in the assembly, then assembled
        const placed = view === 'reveal' || view === 'hero' || (view === 'assemble')
        const y = placed ? g.asm[i] : g.exp[i]
        const delay = view === 'assemble' ? START + i * STEP : view === 'explode' ? (n - 1 - i) * 0.05 : 0
        const sel = selected === i && view === 'explode'
        return (
          <motion.div
            key={l.id}
            className="player"
            style={{ zIndex: 10 + i }}
            initial={false}
            animate={{
              x: g.cx + (sel ? 6 : 0),
              y: g.base - y * g.Wd,
              scale: s * (sel ? 1.08 : 1),
              opacity: showLayers ? (view === 'reveal' ? 0 : 1) : 0,
            }}
            transition={t({
              x: { type: 'spring', stiffness: 80, damping: 18 },
              scale: { type: 'spring', stiffness: 80, damping: 18 },
              y: view === 'assemble'
                ? { type: 'spring', stiffness: 55, damping: 11, mass: 1.1, delay }
                : { type: 'spring', stiffness: 70, damping: 16, delay },
              opacity: view === 'reveal' ? { duration: 1.1, delay: 0.35 } : { duration: 0.35, delay: view === 'hero' ? 0.25 : 0 },
            })}
          >
            <img
              src={l.src}
              alt=""
              draggable={false}
              className={'pimg' + (sel ? ' sel' : '') + (hovered === i && view === 'explode' ? ' hov' : '') + (view === 'explode' && !reduced ? ' bob' : '')}
              style={{ width: l.w * REF, left: (-l.w * REF) / 2, animationDelay: `${-i * 0.7}s` }}
              onClick={() => view === 'explode' && onSelect(i)}
              onPointerEnter={() => view === 'explode' && onHover(i)}
              onPointerLeave={() => onHover(null)}
            />
          </motion.div>
        )
      })}

      <motion.img
        src={dish.photo.hero}
        alt={dish.name}
        className="phero"
        draggable={false}
        initial={false}
        animate={{
          x: g.cx - (dish.photo.heroW * g.Wd) / 2,
          y: g.base - dish.photo.heroW * g.Wd * dish.photo.heroAr + g.Wd * 0.02,
          width: dish.photo.heroW * g.Wd,
          opacity: heroOn ? 1 : 0,
          scale: view === 'reveal' ? [0.96, 1] : 1,
        }}
        transition={t({ default: { type: 'spring', stiffness: 70, damping: 18 }, opacity: { duration: view === 'reveal' ? 1.2 : 0.4, delay: view === 'reveal' ? 0.25 : 0 }, scale: { duration: 1.6, ease: [0.22, 1, 0.36, 1] } })}
      />

      {L.map((l, i) => {
        const cyl = g.base - (g.exp[i] + l.w * l.ar * 0.45) * g.Wd
        const on = view === 'explode'
        return (
          <motion.div key={l.id} className="pl-anchor" initial={false} animate={{ x: g.cx + g.Wd * 0.58, y: cyl }} transition={t({ type: 'spring', stiffness: 70, damping: 16 })}>
          <button
            type="button"
            className={'lbl' + (on ? ' on' : '') + (selected === i ? ' sel' : '') + (hovered === i ? ' hov' : '')}
            style={{ transitionDelay: on ? `${0.35 + (n - i) * 0.05}s` : '0s' }}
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
