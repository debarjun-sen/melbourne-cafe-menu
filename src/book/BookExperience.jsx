import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BRAND, CATEGORIES, DISHES, SPREADS, ingredientsOf, loadSpread, price, saveSpread } from '../menu/menu'
import { useSize } from '../photo/Column'
import { Arrow, EASE, ErrorBoundary, fade } from '../ui'
import FlatMenu from './FlatMenu'

const BookScene = lazy(() => import('./BookScene'))
const HOLD = 2000 // how long the closed cover is shown before it opens by itself

const canUse3D = () => {
  if (new URLSearchParams(location.search).has('flat')) return false // ?flat previews the fallback menu
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch { return false }
}

// The menu book: closed cover, opening, page turning and category navigation.
// A position is a page: spread * 2 + side (0 left, 1 right). Wide screens show the whole spread, narrow ones a single page.
export default function BookExperience({ active, covered, dishId, startOpen, home, reduced, onDish, onHome }) {
  const size = useSize()
  const narrow = size.w < 760 || size.w / size.h < 0.95
  const [has3D, setHas3D] = useState(canUse3D)
  const [pos, setPos] = useState(() => {
    const i = DISHES.findIndex((d) => d.id === dishId)
    return (i >= 0 ? i + 1 : home ? 0 : loadSpread()) * 2 + 1
  })
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(startOpen)
  const [opened, setOpened] = useState(startOpen)
  const [list, setList] = useState(false)
  const [cat, setCat] = useState(null) // category open on the first page; null lists the categories
  const [shut, setShut] = useState(!startOpen) // the cover is fully closed and the 2-second hold can start
  const spread = pos >> 1, side = pos & 1
  const dish = spread ? DISHES[spread - 1] : null

  // hold on the cover, then open; a tap opens it sooner
  useEffect(() => {
    if (!ready || open || !shut) return
    const t = setTimeout(() => setOpen(true), reduced ? 900 : HOLD)
    return () => clearTimeout(t)
  }, [ready, open, shut, reduced])
  // the logo: close the book where it is, back to the cover, then the usual hold and opening onto the contents
  useEffect(() => {
    if (!home) return
    setList(false); setCat(null); setOpened(false); setOpen(false); setPos(1)
  }, [home])
  useEffect(() => { if (opened) saveSpread(spread) }, [opened, spread])
  // once the visitor is reading, quietly fetch the food experience so the first dish opens at once
  useEffect(() => { if (opened) import('../food/FoodExperience').catch(() => {}) }, [opened])
  // coming back from another dish: turn to its page
  useEffect(() => { const i = DISHES.findIndex((d) => d.id === dishId); if (i >= 0) setPos(i * 2 + 3) }, [dishId])

  const showCategory = useCallback((c) => { setCat(c); setPos(1) }, [])
  const inCategory = spread === 0 && cat != null
  const turn = useCallback((dir) => {
    if (dir < 0 && inCategory) return setCat(null) // back from a category to the list of categories
    setPos((p) => {
      const last = SPREADS * 2 - 1
      if (narrow) return Math.min(last, Math.max(1, p + dir))
      return Math.min(SPREADS - 1, Math.max(0, (p >> 1) + dir)) * 2 + 1
    })
  }, [narrow, inCategory])

  // keep the current category's button in view when the row of buttons scrolls
  const chips = useRef(null)
  const current = spread ? CATEGORIES.findIndex((c) => c.name === dish.cat) : cat ?? -1
  useEffect(() => {
    const row = chips.current, el = row?.children[current + 1]
    if (el) row.scrollTo({ left: el.offsetLeft - row.offsetLeft - (row.clientWidth - el.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' })
  }, [current, opened, active, reduced])

  useEffect(() => {
    if (!active || list || !opened) return
    const key = (e) => { if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1) }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [active, list, opened, turn])
  useEffect(() => {
    if (!list) return
    const key = (e) => e.key === 'Escape' && setList(false)
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [list])

  // swipe to turn
  const down = useRef(null)
  const swipeEnd = (e) => {
    const d = down.current; down.current = null
    if (!d || !opened || e.pointerType === 'mouse') return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) turn(dx < 0 ? 1 : -1)
  }

  const pad = useMemo(() => (size.h < 520 ? [54, 66] : [66, 142]), [size.h < 520])
  const atStart = !inCategory && (narrow ? pos <= 1 : spread === 0)
  const atEnd = narrow ? pos >= SPREADS * 2 - 1 : spread === SPREADS - 1

  if (!has3D) return <FlatMenu onDish={onDish} onHome={onHome} />

  return (
    <div className="book" inert={active ? undefined : ''}>
      <div className="stagewrap" onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY } }} onPointerUp={swipeEnd} onPointerCancel={() => { down.current = null }}>
        <ErrorBoundary fallback={<FlatMenu onDish={onDish} onHome={onHome} />}>
          <Suspense fallback={null}>
            <motion.div className="bookfade" initial={{ opacity: 0 }} animate={{ opacity: ready ? 1 : 0 }} transition={{ duration: 1.1, ease: 'easeOut' }}>
              <BookScene
                paused={covered} small={narrow} pad={pad} diving={!active} interactive={active && opened}
                open={open} cat={cat} spread={spread} side={side} narrow={narrow} startOpen={startOpen} reduced={reduced}
                onReady={() => setReady(true)} onOpened={() => { setShut(false); setOpened(true) }} onClosed={() => setShut(true)} onOpenTap={() => ready && shut && setOpen(true)}
                onTurn={turn} onDish={onDish} onCategory={showCategory} onLost={() => setHas3D(false)}
              />
            </motion.div>
          </Suspense>
        </ErrorBoundary>
        {!ready && <div className="loading">{BRAND.name} · loading the menu…</div>}
      </div>
      <div className="vignette" aria-hidden="true" />

      <AnimatePresence>
        {opened && active && (
          <motion.div key="ui" className="bookui" {...fade} exit={{ ...fade.exit, pointerEvents: 'none' }}>
            <header className="top">
              <button className="brand home" onClick={onHome} aria-label={`${BRAND.name}, back to the cover`}><span className="mark" aria-hidden="true">{BRAND.mark}</span><span>{BRAND.name}</span></button>
              <button className="ghost" onClick={() => setList(true)}>All items</button>
            </header>
            <div className="bottom">
              <div className="panel">
                <nav className="chips" aria-label="Menu categories" ref={chips}>
                  {['Menu', ...CATEGORIES.map((c) => c.name)].map((name, i) => {
                    const on = current === i - 1
                    return <button key={name} className={'chip' + (on ? ' on' : '')} aria-current={on ? 'page' : undefined} onClick={() => showCategory(i ? i - 1 : null)}>{name}</button>
                  })}
                </nav>
                <div className="row">
                  <button className="round" aria-label="Previous page" disabled={atStart} onClick={() => turn(-1)}><Arrow dir={-1} /></button>
                  {dish
                    ? <button className="cta" onClick={() => onDish(dish.id)}>See it made</button>
                    : <p className="hint grow">{!inCategory ? 'Choose a category.' : CATEGORIES[cat].items.some((it) => it.dish) ? 'Tap a dish in gold to see it made.' : 'Choose another category.'}</p>}
                  <button className="round" aria-label="Next page" disabled={atEnd} onClick={() => turn(1)}><Arrow /></button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* the open page in words, for screen readers */}
      <div className="sr" aria-live="polite">
        {opened && (dish
          ? `${dish.cat}. ${dish.name}, ${price(dish.price)}. ${dish.tagline} Ingredients: ${ingredientsOf(dish).join(', ')}.`
          : inCategory
            ? `${CATEGORIES[cat].name}. ${CATEGORIES[cat].items.map((it) => it.name + (it.price == null ? '' : `, ${price(it.price)}`)).join('. ')}.`
            : `Menu categories: ${CATEGORIES.map((c) => c.name).join(', ')}.`)}
      </div>

      <AnimatePresence>
        {list && (
          <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setList(false)}>
            <motion.div className="sheet list" role="dialog" aria-modal="true" aria-label="All menu items" initial={{ y: '100%' }} animate={{ y: 0, transition: { duration: 0.35, ease: EASE } }} exit={{ y: '100%', transition: { duration: 0.2 } }} onClick={(e) => e.stopPropagation()}>
              <div className="sheethead"><h2>Menu</h2><button className="x" autoFocus aria-label="Close" onClick={() => setList(false)}>×</button></div>
              {CATEGORIES.map((c) => (
                <section key={c.name}>
                  <h3>{c.name}</h3>
                  {c.items.map((it) => {
                    const Row = it.dish ? 'button' : 'div'
                    return (
                      <Row key={it.name} className={'item' + (it.dish ? ' gold' : '')} onClick={it.dish ? () => { setList(false); onDish(it.dish) } : undefined}>
                        <span>{it.name}{it.desc && <em>{it.desc}</em>}{it.dish && <small>See it made</small>}</span>{it.price != null && <b>{price(it.price)}</b>}
                      </Row>
                    )
                  })}
                </section>
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
