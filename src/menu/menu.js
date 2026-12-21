import burger from '../dishes/burger'
import pizza from '../dishes/pizza'
import parfait from '../dishes/parfait'
import cake from '../dishes/cake'
import cappuccino from '../dishes/cappuccino'
import SECTIONS from './items'

export const BRAND = { name: 'The Melbourne Roastery', lines: ['Melbourne', 'Roastery'], mark: 'M' }
// Indian rupees with Indian digit grouping, whole rupees only, e.g. ₹350 or ₹1,25,000
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 0 })
export const price = (p) => money.format(p)

// A dish with broken data is left out of the menu rather than crashing it.
const valid = (d) => {
  const ok = d && d.id && d.name && Number.isFinite(d.price) && Array.isArray(d.layers) && d.layers.length > 0 && d.layers.every((l) => l?.id && l?.name)
  if (!ok) console.warn('Menu item skipped, missing id, name, price or layers:', d?.id ?? d)
  return ok
}
const dishes = [burger, pizza, parfait, cake, cappuccino].filter(valid)

// One entry per category: { name, items }. Animated dishes come first and carry their id in `dish`; the rest are plain items.
// A dish whose `cat` is not in items.js gets a category of its own at the end.
const sections = [...SECTIONS, ...[...new Set(dishes.map((d) => d.cat))].filter((c) => !SECTIONS.some((s) => s.name === c)).map((name) => ({ name, items: [] }))]
export const CATEGORIES = sections
  .map(({ name, items }) => ({ name, items: [...dishes.filter((d) => d.cat === name).map((d) => ({ name: d.name, desc: d.tagline, price: d.price, dish: d.id })), ...items] }))
  .filter((c) => c.items.length)

// Page order in the book: the dishes in category order.
export const DISHES = CATEGORIES.flatMap((c) => c.items.filter((it) => it.dish).map((it) => dishes.find((d) => d.id === it.dish)))

// What is in the dish: each name once, leaving out layers marked `vessel` (the jar it is served in).
export const ingredientsOf = (dish) => [...new Set(dish.layers.filter((l) => !l.vessel).map((l) => l.name))]

// The book: spread 0 is endpaper + contents, spread n is dish n-1 (photo on the left, details on the right).
export const SPREADS = DISHES.length + 1

const KEY = 'melbourne-roastery:last-page'
export function loadSpread() {
  try {
    const i = DISHES.findIndex((d) => d.id === localStorage.getItem(KEY))
    return i + 1 // unknown or missing id gives 0, the contents page
  } catch { return 0 }
}
export function saveSpread(spread) {
  try { localStorage.setItem(KEY, DISHES[spread - 1]?.id ?? 'contents') } catch { /* private mode: just don't remember */ }
}
