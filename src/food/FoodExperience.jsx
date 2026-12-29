import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, animate } from 'framer-motion'
import { BRAND, ingredientsOf, price } from '../menu/menu'
import { Arrow, EASE, ErrorBoundary, fade } from '../ui'
import PhotoStage from '../photo/PhotoStage'
import { useSize } from '../photo/Column'
import ParfaitStage from '../photo/ParfaitStage'
import CakeStage from '../photo/CakeStage'
import CappuccinoStage from '../photo/CappuccinoStage'
import PizzaStage from '../photo/PizzaStage'

const Stage3D = lazy(() => import('../three/Stage')) // for dishes that have no photos
const SCENES = { parfait: ParfaitStage, cake: CakeStage, cappuccino: CappuccinoStage, pizza: PizzaStage }
const VIEWS = ['explode', 'assemble', 'reveal']
// the details rise from below while the stage lifts the finished dish
const rise = { i: { opacity: 0, y: 44 }, a: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } } }

// price that counts up to its new value (ease-out, 650 ms)
function Count({ value }) {
  const ref = useRef(null), last = useRef(value)
  useEffect(() => {
    const from = last.current; last.current = value
    const c = animate(from, value, { duration: 0.65, ease: [0.33, 1, 0.68, 1], onUpdate: (v) => { if (ref.current) ref.current.textContent = price(v) } })
    return () => c.stop()
  }, [value])
  return <span ref={ref} className="count-up">{price(last.current)}</span>
}

// One dish on its own stage: ingredients (explode), assembly (assemble) and the finished dish (reveal).
// fades one panel out before the next comes in. With reduced motion they switch at once: the build is so short then that
// the change could arrive in the middle of a fade, and AnimatePresence would sometimes keep the old panel for good.
const Swap = ({ still, children }) => (still ? children : <AnimatePresence mode="wait">{children}</AnimatePresence>)

export default function FoodExperience({ dish, start, reduced, onBack, onNext, onHome }) {
  const [view, setView] = useState(start)
  const [sel, setSel] = useState(null)
  const [hov, setHov] = useState(null)
  const [step, setStep] = useState(-1)
  const rot = useRef({ y: 0.6, vel: 0, drag: false, idle: 9, lx: 0 })
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])

  const go = useCallback((v) => { clearTimeout(timer.current); setSel(null); setStep(-1); setView(v) }, [])
  const replay = () => { go('explode'); timer.current = setTimeout(() => setView('assemble'), reduced ? 300 : 1500) }
  // a late "done" from a skipped or interrupted build must not change the view
  const done = useCallback(() => setView((v) => (v === 'assemble' ? 'reveal' : v)), [])

  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') onBack() }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [onBack])

  // drag to rotate (3D stage only)
  const down = (e) => { const r = rot.current; r.drag = true; r.lx = e.clientX; r.vel = 0; r.idle = 0 }
  const move = (e) => { const r = rot.current; if (!r.drag) return; const dx = e.clientX - r.lx; r.lx = e.clientX; r.y += dx * 0.012; r.vel = dx * 0.6; r.idle = 0 }
  const up = () => { rot.current.drag = false }

  const n = dish.layers.length
  const L = sel != null ? dish.layers[sel] : null
  const Scene = SCENES[dish.id] ?? (dish.photo ? PhotoStage : Stage3D)
  const ingredients = ingredientsOf(dish)
  const word = dish.drink ? 'drink' : 'dish'
  // the price so far while the dish is built
  const sum = dish.base != null && <Count value={dish.base + dish.layers.slice(0, step + 1).reduce((a, l) => a + (l.add || 0), 0)} />

  // the finished dish's text and buttons. An invisible copy is always laid out, so the stage knows how much room they take.
  const details = (
    <>
      <motion.h1 variants={{ i: { opacity: 0, y: 44, letterSpacing: '0.16em' }, a: { opacity: 1, y: 0, letterSpacing: '0.01em', transition: { duration: 0.9, ease: EASE } } }}>{dish.name}</motion.h1>
      <motion.p className="price" variants={rise}>{price(dish.price)}</motion.p>
      <motion.p className="tag" variants={rise}>{dish.tagline}</motion.p>
      <motion.p className="made" variants={rise}>{ingredients.join(' · ')}</motion.p>
      <motion.div className="row" variants={rise}>
        <button className="ghost" onClick={replay}>Replay</button>
        <button className="ghost" onClick={() => go('explode')}>Ingredients</button>
        <button className="ghost" onClick={onNext}>Next dish</button>
        <button className="cta" onClick={onBack}>Back to the menu</button>
      </motion.div>
    </>
  )
  // the card of a chosen ingredient covers the bottom of the screen: slide the column up when it would hide that ingredient
  const [sheetH, setSheetH] = useState(0)
  const [slide, setSlide] = useState(0)
  const size = useSize()
  useEffect(() => {
    const y = (el) => new DOMMatrix(getComputedStyle(el).transform).m42
    const measure = () => {
      const label = document.querySelector('.food .lbl.sel')?.parentElement, photo = document.querySelector('.food .pcolimg.sel')
      // on short, wide screens the card is beside the column instead
      if (view !== 'explode' || sel == null || !sheetH || !label || size.h < 520) return setSlide(0)
      setSlide(Math.min(0, size.h - sheetH - 34 - Math.max(y(label) + 46, photo ? y(photo) + photo.offsetHeight : 0)))
    }
    measure()
    const t = setTimeout(measure, 900) // again once a column that was still moving has settled
    return () => clearTimeout(t)
  }, [view, sel, sheetH, size])

  const sizer = useRef(null)
  const [textTop, setTextTop] = useState(() => innerHeight * 0.6)
  useLayoutEffect(() => {
    const measure = () => setTextTop(Math.round(sizer.current.getBoundingClientRect().top))
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(sizer.current); addEventListener('resize', measure)
    return () => { seen.disconnect(); removeEventListener('resize', measure) }
  }, [])

  return (
    <>
      <div className={'set on-' + view} aria-hidden="true"><i className="lamps" /><i className="pool" /><i className="table" /></div>
      <div className={'stagewrap' + (slide ? ' slid' : '')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
        <ErrorBoundary fallback={<div className="loading">This dish could not be shown. Please go back to the menu.</div>}>
          <Suspense fallback={<div className="loading">Warming the oven…</div>}>
            {/* a slow push-in while the dish is built (not on filmed dishes) */}
            <motion.div className="cam" animate={{ scale: view === 'assemble' && !dish.look ? 1.04 : 1, y: slide }} transition={{ duration: reduced ? 0 : view === 'assemble' ? 5 : 1.2, ease: view === 'assemble' ? 'linear' : EASE, y: { duration: reduced ? 0 : 0.45, ease: EASE } }}>
              <Scene dish={dish} view={view} selected={sel} hovered={hov} onHover={setHov} onSelect={setSel} onStep={setStep} onDone={done} rot={rot} reduced={reduced} textTop={textTop} />
            </motion.div>
          </Suspense>
        </ErrorBoundary>
        {dish.hot && view === 'reveal' && !reduced && <div className="steam" aria-hidden="true"><i /><i /><i /></div>}
      </div>

      <header className="top">
        <div className="lead">
          <button className="brand home" onClick={onHome} aria-label={`${BRAND.name}, back to the cover`}><span className="mark" aria-hidden="true">{BRAND.mark}</span></button>
          <button className="ghost" onClick={onBack}><Arrow dir={-1} /> Menu</button>
        </div>
        <ol className="steps" aria-label="Progress">
          {['Ingredients', 'Assemble', 'Reveal'].map((s, i) => <li key={s} className={VIEWS.indexOf(view) >= i ? 'on' : ''} aria-current={VIEWS.indexOf(view) === i ? 'step' : undefined}>{s}</li>)}
        </ol>
      </header>

      <Swap still={reduced}>
        {view !== 'reveal' && !slide && (
          <motion.section key="x" className={'title small on-' + view} {...fade}>
            <h1>{dish.name}</h1>
            <p className="tag">{ingredients.length} ingredients · {(view === 'assemble' && sum) || price(dish.price)}</p>
          </motion.section>
        )}
      </Swap>

      <div className="bottom sizer" aria-hidden="true"><div className="reveal" ref={sizer}>{details}</div></div>
      <div className="bottom">
        <Swap still={reduced}>
          {view === 'explode' && !L && (
            <motion.div key="ex" {...fade} className="panel">
              <p className="hint">Tap any ingredient to see what goes into it.</p>
              <button className="cta pulse" onClick={() => setView('assemble')}>Assemble the {word}</button>
            </motion.div>
          )}

          {view === 'explode' && L && (
            <motion.div key={'sel' + sel} {...fade} ref={(el) => { if (el) setSheetH(el.offsetHeight) }} className="sheet" role="dialog" aria-label={L.name}>
              <div className="sheethead">
                <span className="count">{sel + 1} / {n}</span>
                <button className="x" aria-label="Close" onClick={() => setSel(null)}>×</button>
              </div>
              <h2>{L.name}</h2>
              <p>{L.desc}</p>
              <div className="row">
                <button className="round" aria-label="Previous ingredient" onClick={() => setSel((sel + n - 1) % n)}><Arrow dir={-1} /></button>
                <button className="cta" onClick={() => { setSel(null); setView('assemble') }}>Assemble</button>
                <button className="round" aria-label="Next ingredient" onClick={() => setSel((sel + 1) % n)}><Arrow /></button>
              </div>
            </motion.div>
          )}

          {view === 'assemble' && (
            <motion.div key="as" {...fade} className="panel">
              <p className="adding" aria-live="polite">
                <span>Adding</span>
                <AnimatePresence initial={false}>
                  <motion.b key={step} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0 } }} transition={{ duration: 0.25 }}>
                    {step >= 0 ? dish.layers[step].name : '…'}
                  </motion.b>
                </AnimatePresence>
                {dish.look && sum && <span className="sofar" aria-hidden="true">{sum}</span>}
              </p>
              <div className="bar">{dish.layers.map((l, i) => <i key={l.id} className={i <= step ? 'on' : ''} />)}</div>
              <button className="ghost" onClick={() => setView('reveal')}>Skip</button>
            </motion.div>
          )}

          {view === 'reveal' && (
            <motion.div key="rv" className="reveal" initial="i" animate="a" exit={{ opacity: 0, transition: { duration: 0.18 } }} variants={{ a: { transition: { staggerChildren: 0.1, delayChildren: 0.15 } } }}>
              {details}
            </motion.div>
          )}
        </Swap>
      </div>

      <ul className="sr">{dish.layers.map((l) => <li key={l.id}>{l.name}: {l.desc}</li>)}</ul>
    </>
  )
}
