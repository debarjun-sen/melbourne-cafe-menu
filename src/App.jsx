import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, MotionConfig, animate } from 'framer-motion'
import burger from './dishes/burger'
import pizza from './dishes/pizza'
import parfait from './dishes/parfait'
import cake from './dishes/cake'

const Stage = lazy(() => import('./three/Stage'))
import PhotoStage from './photo/PhotoStage'
import ParfaitStage from './photo/ParfaitStage'
import CakeStage from './photo/CakeStage'
const SCENES = { parfait: ParfaitStage, cake: CakeStage }
const DISHES = [burger, pizza, parfait, cake]
const CUR = '$'
const price = (p) => CUR + p.toFixed(2)
const ease = [0.22, 1, 0.36, 1]
const fade = { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease } }, exit: { opacity: 0, y: 8, transition: { duration: 0.18 } } }

const Arrow = ({ dir = 1 }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: dir < 0 ? 'scaleX(-1)' : undefined }}>
    <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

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

function useReduced() {
  const q = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null
  const [r, setR] = useState(!!q?.matches)
  useEffect(() => { if (!q) return; const h = () => setR(q.matches); q.addEventListener('change', h); return () => q.removeEventListener('change', h) }, [])
  return r
}

export default function App() {
  const reduced = useReduced()
  const fromHash = () => DISHES.findIndex((d) => d.id === location.hash.slice(1))
  const [idx, setIdx] = useState(() => Math.max(0, fromHash()))
  const [view, setView] = useState(() => (fromHash() >= 0 ? 'explode' : 'hero'))
  const [sel, setSel] = useState(null)
  const [hov, setHov] = useState(null)
  const [step, setStep] = useState(-1)
  const [list, setList] = useState(false)
  const rot = useRef({ y: 0.6, vel: 0, drag: false, idle: 9, lx: 0, sx: 0 })
  const dish = DISHES[idx]
  const replayTimer = useRef()

  const go = useCallback((v) => { clearTimeout(replayTimer.current); setSel(null); setStep(-1); setView(v) }, [])
  useEffect(() => {
    const h = () => { const i = fromHash(); if (i >= 0) { setIdx(i); go('explode') } else go('hero') }
    addEventListener('hashchange', h); return () => removeEventListener('hashchange', h)
  }, [go])
  const setHash = (h) => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search) } catch { location.hash = h } }

  const open = () => { setHash(dish.id); go('explode') }
  const back = () => { setHash(''); go('hero') }
  const pick = (i) => { setIdx(i); rot.current.y = 0.6; rot.current.idle = 9; go('hero') }
  const replay = () => { go('explode'); replayTimer.current = setTimeout(() => setView('assemble'), reduced ? 300 : 1500) }

  // drag to rotate
  const down = (e) => { const r = rot.current; r.drag = true; r.lx = e.clientX; r.vel = 0; r.idle = 0 }
  const move = (e) => { const r = rot.current; if (!r.drag) return; const dx = e.clientX - r.lx; r.lx = e.clientX; r.y += dx * 0.012; r.vel = dx * 0.6; r.idle = 0 }
  const up = () => { rot.current.drag = false }

  const n = dish.layers.length
  const L = sel != null ? dish.layers[sel] : null

  return (
    <MotionConfig reducedMotion="user">
      <div className="app">
        <div className="glow" aria-hidden="true" />
        <div className="stagewrap" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
          <Suspense fallback={<div className="loading">Warming the oven…</div>}>
            {SCENES[dish.id]
              ? (() => { const S = SCENES[dish.id]; return <S key={dish.id} dish={dish} view={view} selected={sel} hovered={hov} onHover={setHov} onSelect={setSel} onStep={setStep} onDone={() => setView('reveal')} reduced={reduced} /> })()
              : dish.photo
              ? <PhotoStage key={dish.id} dish={dish} view={view} selected={sel} hovered={hov} onHover={setHov} onSelect={setSel} onStep={setStep} onDone={() => setView('reveal')} reduced={reduced} />
              : <Stage dish={dish} view={view} selected={sel} hovered={hov} onHover={setHov} onSelect={setSel} onStep={setStep} onDone={() => setView('reveal')} rot={rot} reduced={reduced} />}
          </Suspense>
        </div>

        <header className="top">
          {view === 'hero' ? (
            <div className="brand"><span className="mark" aria-hidden="true">M</span><span>The Melbourne Roastery</span></div>
          ) : (
            <button className="ghost" onClick={back}><Arrow dir={-1} /> Menu</button>
          )}
          {view === 'hero' ? (
            <button className="ghost" onClick={() => setList(true)}>All items</button>
          ) : (
            <ol className="steps" aria-label="Progress">
              {['Ingredients', 'Assemble', 'Reveal'].map((s, i) => (
                <li key={s} className={['explode', 'assemble', 'reveal'].indexOf(view) >= i ? 'on' : ''}>{s}</li>
              ))}
            </ol>
          )}
        </header>

        <AnimatePresence mode="wait">
          {view === 'hero' && (
            <motion.section key={'h' + dish.id} className="title" {...fade}>
              <p className="cat">{dish.cat}</p>
              <h1>{dish.name}</h1>
              <p className="tag">{dish.tagline}</p>
            </motion.section>
          )}
          {(view === 'explode' || view === 'assemble') && (
            <motion.section key="x" className="title small" {...fade}>
              <h1>{dish.name}</h1>
              <p className="tag">{n} ingredients · {dish.base != null && view === 'assemble' ? <Count value={dish.base + dish.layers.slice(0, step + 1).reduce((a, l) => a + (l.add || 0), 0)} /> : price(dish.price)}</p>
            </motion.section>
          )}
        </AnimatePresence>

        <div className="bottom">
          <AnimatePresence mode="wait">
            {view === 'hero' && (
              <motion.div key="hero" {...fade} className="panel">
                <div className="chips" role="tablist" aria-label="Menu items">
                  {DISHES.map((d, i) => (
                    <button key={d.id} role="tab" aria-selected={i === idx} className={'chip' + (i === idx ? ' on' : '')} onClick={() => pick(i)}>
                      <span>{d.cat}</span><b>{price(d.price)}</b>
                    </button>
                  ))}
                </div>
                <div className="row">
                  <button className="round" aria-label="Previous item" onClick={() => pick((idx + DISHES.length - 1) % DISHES.length)}><Arrow dir={-1} /></button>
                  <button className="cta" onClick={open}>Explore ingredients</button>
                  <button className="round" aria-label="Next item" onClick={() => pick((idx + 1) % DISHES.length)}><Arrow /></button>
                </div>
                <p className="note">{dish.photo || SCENES[dish.id] ? 'Sample menu and prices for this prototype.' : 'Sample menu and prices for this prototype. Drag the dish to turn it.'}</p>
              </motion.div>
            )}

            {view === 'explode' && !L && (
              <motion.div key="ex" {...fade} className="panel">
                <p className="hint">Tap any ingredient to see what goes into it.</p>
                <button className="cta pulse" onClick={() => setView('assemble')}>Assemble the {dish.cat === 'Coffee' ? 'drink' : 'dish'}</button>
              </motion.div>
            )}

            {view === 'explode' && L && (
              <motion.div key={'sel' + sel} {...fade} className="sheet" role="dialog" aria-label={L.name}>
                <div className="sheethead">
                  <span className="count">{sel + 1} / {n}</span>
                  <button className="x" aria-label="Close" onClick={() => setSel(null)}>×</button>
                </div>
                <h2>{L.name}</h2>
                <p>{L.desc}</p>
                <div className="row">
                  <button className="round" aria-label="Previous ingredient" onClick={() => setSel((sel + n - 1) % n)}><Arrow dir={-1} /></button>
                  <button className="cta" onClick={() => setView('assemble')}>Assemble</button>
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
                </p>
                <div className="bar">{dish.layers.map((l, i) => <i key={l.id} className={i <= step ? 'on' : ''} />)}</div>
                <button className="ghost" onClick={() => setView('reveal')}>Skip</button>
              </motion.div>
            )}

            {view === 'reveal' && (
              <motion.div key="rv" className="reveal" initial="i" animate="a" exit={{ opacity: 0, transition: { duration: 0.18 } }} variants={{ a: { transition: { staggerChildren: 0.12, delayChildren: 0.25 } } }}>
                <motion.p className="cat" variants={{ i: { opacity: 0, y: 12 }, a: { opacity: 1, y: 0 } }}>Your {dish.cat === 'Coffee' ? 'drink' : 'dish'}, assembled</motion.p>
                <motion.h1 variants={{ i: { opacity: 0, y: 20, letterSpacing: '0.2em' }, a: { opacity: 1, y: 0, letterSpacing: '0.01em', transition: { duration: 0.9, ease } } }}>{dish.name}</motion.h1>
                <motion.p className="price" variants={{ i: { opacity: 0 }, a: { opacity: 1 } }}>{price(dish.price)}</motion.p>
                <motion.div className="row" variants={{ i: { opacity: 0, y: 12 }, a: { opacity: 1, y: 0 } }}>
                  <button className="ghost" onClick={replay}>Replay</button>
                  <button className="ghost" onClick={() => go('explode')}>Ingredients</button>
                  <button className="cta" onClick={() => { setHash(''); pick((idx + 1) % DISHES.length) }}>Next item <Arrow /></button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <ul className="sr">
          {dish.layers.map((l) => <li key={l.id}>{l.name}: {l.desc}</li>)}
        </ul>

        <AnimatePresence>
          {list && (
            <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setList(false)}>
              <motion.div className="sheet list" role="dialog" aria-label="All menu items" initial={{ y: '100%' }} animate={{ y: 0, transition: { duration: 0.35, ease } }} exit={{ y: '100%', transition: { duration: 0.2 } }} onClick={(e) => e.stopPropagation()}>
                <div className="sheethead"><h2>Menu</h2><button className="x" aria-label="Close" onClick={() => setList(false)}>×</button></div>
                {DISHES.map((d, i) => (
                  <button key={d.id} className="item" onClick={() => { setList(false); pick(i) }}>
                    <span><small>{d.cat}</small>{d.name}<em>{d.tagline}</em></span><b>{price(d.price)}</b>
                  </button>
                ))}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}
