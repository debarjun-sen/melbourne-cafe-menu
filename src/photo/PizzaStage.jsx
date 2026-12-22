import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { buildBand, maxDish, partsBand, partsX, revealBand, revealCentre, useSize } from './Column'
import { AR, END, LANDS, LAST, PIECES, buildPose, ease, explodePose, loadSprites, mixPose, paint, project, restPose } from './pizzaScene'

// Wood-fired pizza: every slice, dollop and leaf hangs in the air above the crust, then the whole cloud sinks and the pieces
// settle one by one, the front ones first, while the camera rises and moves in. The ingredients view is the same tower, spread
// out for its labels. One canvas, painted from a clock; changing the view blends from whatever is on the screen.
const LOW = 0.5 // camera angle while the pieces hang; it rises to the photos' own angle (AR)

function cameras({ w: vw, h: vh }, textTop, n) {
  const narrow = vw < 700
  // ingredients: a slim tower beside its labels
  const [top, bot] = partsBand(vh).map((f) => f * vh), up = Math.sqrt(1 - LOW * LOW)
  const Wx = Math.min(vw * (narrow ? 0.44 : 0.3), 260, (bot - top) / 2.6)
  const gap = Math.min(0.62, (bot - top - Wx * 0.62) / ((n - 1) * Wx * up))
  const tall = ((n - 1) * gap * up + 0.62) * Wx
  const explode = { cx: partsX(vw, vh, Wx), cy: (top + bot) / 2 + tall / 2 - Wx * 0.3, W: Wx, tilt: LOW }
  // build: the tower starts centred between title and progress bar, and so does the finished pizza
  const [a, b] = vh < 520 ? [0.03, 0.67] : [narrow ? 0.17 : 0.06, 0.8]
  const W0 = Math.min(((b - a) * vh) / 1.98, vw * 0.74, 420), [ba, bb] = buildBand(vh)
  const W1 = Math.min(((bb - ba) * vh) / AR, vw * 0.88, maxDish(vw, vh) * 0.92)
  const from = { cx: vw / 2, cy: b * vh - W0 * 0.3, W: W0, tilt: LOW }, to = { cx: vw / 2, cy: ((ba + bb) / 2) * vh, W: W1, tilt: AR }
  // finished: just above the details
  const band = revealBand(vh, textTop), W = Math.min(((band[1] - band[0]) * vh) / AR, vw * 0.86, maxDish(vw, vh))
  return { gap, explode, from, to, reveal: { cx: vw / 2, cy: revealCentre(band, vh, W * AR), W, tilt: AR } }
}
const mixCam = (a, b, t) => ({ cx: a.cx + (b.cx - a.cx) * t, cy: a.cy + (b.cy - a.cy) * t, W: a.W + (b.W - a.W) * t, tilt: a.tilt + (b.tilt - a.tilt) * t })

export default function PizzaStage({ dish, view, selected, hovered, onHover, onSelect, onStep, onDone, reduced, textTop }) {
  const size = useSize(), n = dish.layers.length
  const C = useMemo(() => cameras(size, textTop, n), [size, textTop, n])
  const canvas = useRef(null), sprites = useRef(null), last = useRef(null)
  const live = useRef({}); live.current = { C, size, selected, onStep, onDone }
  const redraw = useRef(() => {})

  useLayoutEffect(() => {
    let raf, dead = false, prev = 0, t = 0, step = 0, blend = last.current ? 0 : 1, shown = last.current ? 1 : 0, finished = false
    const from = last.current, now0 = from?.now ?? 0
    let now = now0
    const over = view === 'assemble' ? 0.95 : view === 'reveal' ? 1 : 0.9
    const draw = () => {
      const { C, size, selected } = live.current, el = canvas.current
      if (!sprites.current || !el) return
      const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(size.w * d), h = Math.round(size.h * d)
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h }
      let cam = view === 'explode' ? C.explode : view === 'reveal' ? C.reveal : mixCam(C.from, C.to, ease((t - 1.1) / (LAST - 0.7)))
      let poses = PIECES.map((p) => (view === 'explode' ? explodePose(p, reduced ? 0 : now, C.gap) : view === 'reveal' ? restPose(p) : reduced ? restPose(p) : buildPose(p, t, now)))
      let dust = view === 'assemble' && !reduced ? 1 - ease((t - LAST + 1.2) / 1.2) : 0
      if (blend < 1) { const k = ease(blend); cam = mixCam(from.cam, cam, k); poses = poses.map((q, i) => mixPose(from.poses[i], q, k)); dust = from.dust + (dust - from.dust) * k }
      last.current = { cam, poses, dust, now }
      const ctx = el.getContext('2d')
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, size.w, size.h)
      ctx.imageSmoothingQuality = 'high'
      paint(ctx, sprites.current, cam, poses, { t: view === 'assemble' && !reduced ? t : 0, now, dust, alpha: ease(shown), focus: view === 'explode' ? selected : null })
    }
    redraw.current = draw
    const tick = (ms) => {
      const dt = Math.min(0.05, prev ? (ms - prev) / 1000 : 0); prev = ms
      now += dt; blend = Math.min(1, blend + dt / over); shown = Math.min(1, shown + dt / 0.5)
      if (view === 'assemble') {
        t += dt
        while (step < n && t >= Math.max(0.1, LANDS[step])) live.current.onStep(step++)
      }
      draw()
      if (view === 'assemble' && t >= END && !finished) { finished = true; live.current.onDone() }
      // the finished pizza lies still, so nothing needs painting any more
      if (view !== 'reveal' || blend < 1 || shown < 1) raf = requestAnimationFrame(tick)
    }
    const begin = () => {
      if (dead) return
      if (reduced) { blend = shown = 1; draw() } else raf = requestAnimationFrame(tick)
    }
    let tm
    if (sprites.current) begin(); else loadSprites().then((s) => { sprites.current = s; begin() }, () => { if (!dead && view === 'assemble') live.current.onDone() })
    if (reduced && view === 'assemble') tm = setTimeout(() => live.current.onDone(), 200)
    return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(tm) }
  }, [view, reduced])
  useEffect(() => { if (view === 'reveal' || reduced) redraw.current() }, [C, selected])

  // the layer under the pointer: the topmost piece near it
  const layerAt = (e) => {
    const s = last.current; if (!s || view !== 'explode') return null
    const r = canvas.current.getBoundingClientRect(), x = ((e.clientX - r.left) * size.w) / r.width, y = ((e.clientY - r.top) * size.h) / r.height
    for (let i = PIECES.length - 1; i >= 0; i--) {
      const p = PIECES[i], q = s.poses[i], [px, py] = project(s.cam, q), a = (p.w * s.cam.W) / 2 + 5, b = a * p.ar * (p.flat ? s.cam.tilt / AR : 1) + 5
      if (((x - px) / a) ** 2 + ((y - py) / b) ** 2 < 1) return p.layer
    }
    return null
  }
  const on = view === 'explode', x = C.explode.cx + C.explode.W * 0.58
  return (
    <div className="pstage" role="img" aria-label={`Photo of ${dish.name}`}>
      <canvas ref={canvas} className="pizzacanvas" style={{ cursor: on && hovered != null ? 'pointer' : 'default' }}
        onClick={(e) => { const i = layerAt(e); if (i != null) onSelect(i) }}
        onPointerMove={(e) => { const i = layerAt(e); if (on && i !== hovered) onHover(i) }} onPointerLeave={() => onHover(null)} />
      {dish.layers.map((l, i) => {
        const y = project(C.explode, { x: 0, z: 0, h: i * C.gap })[1]
        return (
          <div key={l.id} className="pl-anchor" style={{ transform: `translate(${x}px, ${y}px)`, '--room': `${size.w - x}px` }}>
            <button type="button" className={'lbl' + (on ? ' on' : '') + (selected === i ? ' sel' : '') + (hovered === i ? ' hov' : '')}
              style={{ '--d': on ? `${0.5 + (n - 1 - i) * 0.09}s` : '0s' }} onClick={() => onSelect(i)} tabIndex={on ? 0 : -1} aria-label={`${l.name}: ${l.desc}`}>
              <i /><span>{l.name}</span>
            </button>
          </div>
        )
      })}
    </div>
  )
}
