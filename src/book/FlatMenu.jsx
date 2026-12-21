import { useEffect, useRef, useState } from 'react'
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
  const [open, setOpen] = useState(null) // name of the category whose items are shown
  return (
    <main className="flat">
      <header>
        <h1>
          <button className="home" onClick={(e) => { e.currentTarget.closest('.flat')?.scrollTo({ top: 0, behavior: 'smooth' }); setOpen(null); onHome?.() }} aria-label={`${BRAND.name}, back to the top`}>
            <span className="mark" aria-hidden="true">{BRAND.mark}</span>
            <span>{BRAND.name}</span>
          </button>
        </h1>
      </header>
      {CATEGORIES.map((c) => (
        <section key={c.name}>
          <h2><button className="flatcat" aria-expanded={open === c.name} onClick={() => setOpen(open === c.name ? null : c.name)}>{c.name}<i aria-hidden="true" /></button></h2>
          {open === c.name && c.items.map((it) => {
            const Row = it.dish ? 'button' : 'div'
            return (
              <Row key={it.name} className={'flatitem' + (it.dish ? ' gold' : '')} onClick={it.dish ? () => onDish(it.dish) : undefined}>
                {it.dish && <Photo dish={DISHES.find((d) => d.id === it.dish)} />}
                <span className="flatline"><b>{it.name}</b>{it.price != null && <><i /><b>{price(it.price)}</b></>}</span>
                {it.desc && <span className="flattag">{it.desc}</span>}
                {it.dish && <span className="flatsee">See it made</span>}
              </Row>
            )
          })}
        </section>
      ))}
    </main>
  )
}
