import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { animate, motion, useMotionValue } from 'framer-motion'

const FEATHER = 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 62%, transparent 100%)'

// top and bottom of the space for the finished dish in the reveal view, as fractions of the screen height.
// textTop: where the details below it start, in px (measured by FoodExperience)
export const revealBand = (vh, textTop) => (vh < 520 ? [0.04, (textTop - 12) / vh] : [0.1, (textTop - 28) / vh])
// centre of a dish of height h in that space: when it does not fill it, nearly all the spare room goes above, not between dish and text
export const revealCentre = ([t, b], vh, h) => b * vh - ((b - t) * vh - h) * 0.08 - h / 2

// the same while the dish is being built: centred on the screen (a little higher on short ones), clear of the title and the progress bar
export const buildBand = (vh) => (vh < 520 ? [0.15, 0.67] : [Math.max(0.21, 130 / vh), Math.min(0.79, 1 - 130 / vh)])

// the ingredients view: between the title (beside it on short, wide screens) and the hint above the button
export const partsBand = (vh) => (vh < 520 ? [54 / vh, 1 - 66 / vh] : [Math.max(0.19, 130 / vh), Math.min(0.83, 1 - 116 / vh)])
// centre of the column there: further left on small phones, to leave the labels enough room
export const partsX = (vw, vh, w) => (vw < 700 && vh >= 520 ? Math.min(vw * 0.33, w / 2 + 16) : vw * 0.42)

// widest a dish may get: more on large tablets, so it does not look lost
export const maxDish = (vw, vh) => Math.max(520, Math.min(vw, vh) * 0.66)

// the finished dish rises from the build position to its place above the details
export const LIFT = { duration: 1, ease: [0.4, 0, 0.2, 1] }

// Glides a whole scene when a view change gives it a new layout. box = { cx, cy, w } is the dish's centre and width.
// The scene is laid out at the new place at once and moved back to where it was seen, then released.
export function useGlide(box, view, reduced) {
  const x = useMotionValue(0), y = useMotionValue(0), scale = useMotionValue(1)
  const last = useRef(null)
  useLayoutEffect(() => {
    const p = last.current
    last.current = { ...box, view }
    if (!p || p.view === view || p.view === 'explode' || reduced) { x.set(0); y.set(0); scale.set(1); return }
    x.set(p.cx + x.get() - box.cx); y.set(p.cy + y.get() - box.cy); scale.set((p.w * scale.get()) / box.w)
    const runs = [animate(x, 0, LIFT), animate(y, 0, LIFT), animate(scale, 1, LIFT)]
    return () => runs.forEach((r) => r.stop())
  }, [view, box.cx, box.cy, box.w, reduced])
  return { x, y, scale, transformOrigin: `${box.cx}px ${box.cy}px` }
}

export function useSize() {
  const [s, setS] = useState({ w: innerWidth, h: innerHeight })
  useEffect(() => { const f = () => setS({ w: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  return s
}

// The "ingredients" view shared by the scene-based dishes: a floating column of photos with a label per menu layer.
// items (bottom to top): { src, w, ar, flip?, labels: [[layerIndex, at]] } where at is 0 (top of photo) .. 1 (bottom)
export default function Column({ dish, items, show, selected, hovered, onHover, onSelect, reduced, size }) {
  const { w: vw, h: vh } = size
  const narrow = vw < 700
  const gap = 0.1
  const H = items.reduce((a, it) => a + it.w * it.ar, 0) + gap * (items.length - 1)
  const maxW = Math.max(...items.map((it) => it.w))
  const [top, bot] = partsBand(vh).map((f) => f * vh)
  const U = Math.min((bot - top) / H, (vw * (narrow ? 0.44 : 0.3)) / maxW, 260)
  const cx = partsX(vw, vh, maxW * U)
  let y = (top + bot) / 2 + (H * U) / 2
  const placed = items.map((it) => { const h = it.w * it.ar * U; y -= h; const r = { ...it, x: cx - (it.w * U) / 2, y, wpx: it.w * U, h }; y -= gap * U; return r })
  // labels, pushed apart so they never overlap
  const labels = []
  placed.forEach((p, k) => p.labels.forEach(([li, at]) => labels.push({ li, k, y: p.y + p.h * at, x: cx + (maxW * U) / 2 + 8 })))
  labels.sort((a, b) => a.y - b.y)
  const step = Math.min(34, (bot - top) / labels.length)
  for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < step) labels[i].y = labels[i - 1].y + step
  // ...and kept above the buttons
  for (let i = labels.length - 1, max = bot - 8; i >= 0; i--, max -= step) if (labels[i].y > max) labels[i].y = max
  const n = items.length
  const owner = (li) => placed.findIndex((p) => p.labels.some(([l]) => l === li))
  const t = (o) => (reduced ? { duration: 0 } : o)
  return (
    <div className="pcol" style={{ pointerEvents: show ? 'auto' : 'none' }}>
      {placed.map((p, k) => {
        const on = selected != null && owner(selected) === k
        const hv = hovered != null && owner(hovered) === k
        return (
          <motion.div
            key={k}
            className={'pcolimg' + (on ? ' sel' : '') + (hv ? ' hov' : '')}
            style={{ position: 'absolute', left: 0, top: 0, width: p.wpx, cursor: show ? 'pointer' : 'default' }}
            initial={{ x: p.x, y: p.y + 40, opacity: 0, scale: 0.9 }}
            animate={{ x: p.x, y: p.y + (show ? 0 : 40), opacity: show ? 1 : 0, scale: show ? (on ? 1.06 : 1) : 0.9 }}
            transition={t({ type: 'spring', stiffness: 90, damping: 15, delay: show ? 0.15 + (n - 1 - k) * 0.06 : 0, opacity: { duration: show ? 0.4 : 0.2, delay: show ? 0.15 + (n - 1 - k) * 0.06 : 0 } })}
            onClick={() => show && onSelect(p.labels[0][0])}
            onPointerEnter={() => show && onHover(p.labels[0][0])}
            onPointerLeave={() => onHover(null)}
          >
            <img
              src={p.src}
              alt=""
              draggable={false}
              className={'pimg' + (show && !reduced ? ' bob' : '')}
              style={{ position: 'relative', display: 'block', width: '100%', '--fx': p.flip ? -1 : 1, animationDelay: `${-k * 0.7}s`, ...(p.feather ? { WebkitMaskImage: FEATHER, maskImage: FEATHER } : {}) }}
            />
          </motion.div>
        )
      })}
      {labels.map((l, j) => {
        const L = dish.layers[l.li]
        return (
          <div key={l.li} className="pl-anchor" style={{ transform: `translate(${l.x}px, ${l.y}px)`, '--room': `${vw - l.x}px` }}>
            <button
              type="button"
              className={'lbl' + (show ? ' on' : '') + (selected === l.li ? ' sel' : '') + (hovered === l.li ? ' hov' : '')}
              style={{ '--d': show ? `${0.5 + j * 0.08}s` : '0s' }}
              onClick={() => onSelect(l.li)}
              tabIndex={show ? 0 : -1}
              aria-label={`${L.name}: ${L.desc}`}
            >
              <i />
              <span>{L.name}</span>
            </button>
          </div>
        )
      })}
    </div>
  )
}
