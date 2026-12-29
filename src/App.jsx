import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { DISHES } from './menu/menu'
import BookExperience from './book/BookExperience'
import { ErrorBoundary, useReduced } from './ui'

const FoodExperience = lazy(() => import('./food/FoodExperience'))

const fromHash = () => DISHES.find((d) => d.id === location.hash.slice(1))?.id
const setHash = (h) => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search) } catch { location.hash = h } }

// Two separate experiences: the menu book, and the food stage that opens on top of it.
// food = { id, start, run } while a dish is open. A dish link such as #pizza (QR codes) goes straight to its ingredients.
export default function App() {
  const reduced = useReduced()
  const [food, setFood] = useState(() => (fromHash() ? { id: fromHash(), start: 'explode', run: 0 } : null))
  const [linked, setLinked] = useState(!!food)   // arrived through a dish link: the cover animation is skipped later
  const [home, setHome] = useState(0)            // counts logo clicks; each one takes the book back to its cover
  const [bookOn, setBookOn] = useState(!food)    // the 3D book is only created when first needed
  const [covered, setCovered] = useState(false)  // food fully hides the book, so the book can stop rendering
  const [lastDish, setLastDish] = useState(food?.id)

  const show = useCallback((id, start) => { setHash(id); setLastDish(id); setFood((f) => ({ id, start, run: (f?.run ?? 0) + 1 })) }, [])
  const openDish = useCallback((id) => show(id, 'assemble'), [show])
  // the logo: leave any dish and return the book to its closed cover, which then opens again as on arrival
  const restart = useCallback(() => { setHash(''); setLinked(false); setLastDish(undefined); setHome((h) => h + 1); setBookOn(true); setCovered(false); setFood(null) }, [])
  const back = useCallback(() => { setHash(''); setBookOn(true); setCovered(false); setFood(null) }, [])
  useEffect(() => {
    const h = () => { const id = fromHash(); if (id) show(id, 'explode'); else back() }
    addEventListener('hashchange', h); return () => removeEventListener('hashchange', h)
  }, [show, back])

  const i = DISHES.findIndex((d) => d.id === food?.id)
  return (
    <MotionConfig reducedMotion="user">
      <div className="app">
        {bookOn && <BookExperience active={!food} covered={covered} dishId={lastDish} startOpen={linked} home={home} reduced={reduced} onDish={openDish} onHome={restart} />}
        <AnimatePresence>
          {food && (
            <motion.div
              key="food" className={'food' + (DISHES[i]?.look ? ' ' + DISHES[i].look : '')}
              initial={bookOn ? { opacity: 0 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.45 } }}
              transition={{ duration: 0.7, ease: 'easeInOut' }}
              onAnimationComplete={(a) => { if (a?.opacity === 1) setCovered(true) }}
            >
              <ErrorBoundary key={food.run} fallback={<div className="loading"><span>This dish could not be loaded.<br /><button className="ghost" onClick={() => location.reload()}>Reload</button></span></div>}>
                <Suspense fallback={<div className="loading">Warming the oven…</div>}>
                  <FoodExperience dish={DISHES[i]} start={food.start} reduced={reduced} onBack={back} onHome={restart} onNext={() => show(DISHES[(i + 1) % DISHES.length].id, 'assemble')} />
                </Suspense>
              </ErrorBoundary>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}