import { useEffect, useRef } from 'react'
import { BRAND, CATEGORIES, DISHES, price } from '../menu/menu'
import { finishedPhoto } from '../menu/finishedPhoto'

function Photo({ dish }) {
  const box = useRef(null)
  useEffect(() => {
    let dead = false
    finishedPhoto(dish).then((c) => { if (c && !dead) box.current?.replaceChildren(c) })
    return () => { dead = true }
  }, [dish])
  return <span className="flatphoto" ref={box} aria-hidden="true" />
}

// The same menu as a plain scrolling page, for devices where the 3D book cannot run.
export default function FlatMenu({ onDish, onHome }) {
  return (
    <main className="flat">
      <header>
        <h1>
          <button className="home" onClick={(e) => { e.currentTarget.closest('.flat')?.scrollTo({ top: 0, behavior: 'smooth' }); onHome?.() }} aria-label={`${BRAND.name}, back to the top`}>
            <span className="mark" aria-hidden="true">{BRAND.mark}</span>
            <span>{BRAND.name}</span>
          </button>
        </h1>
      </header>
      {CATEGORIES.map((c) => (
        <section key={c.name}>
          <h2>{c.name}</h2>
          {DISHES.filter((d) => d.cat === c.name).map((d) => (
            <button key={d.id} className="flatitem" onClick={() => onDish(d.id)}>
              <Photo dish={d} />
              <span className="flatline"><b>{d.name}</b><i /><b>{price(d.price)}</b></span>
              <span className="flattag">{d.tagline}</span>
            </button>
          ))}
        </section>
      ))}
    </main>
  )
}
