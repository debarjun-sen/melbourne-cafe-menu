import burger from '../dishes/burger'
import pizza from '../dishes/pizza'
import parfait from '../dishes/parfait'
import cake from '../dishes/cake'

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
// Order here is the page order in the book. Keep dishes of one category next to each other.
export const DISHES = [burger, pizza, parfait, cake].filter(valid)

// What is in the dish: each name once, leaving out layers marked `vessel` (the jar it is served in).
export const ingredientsOf = (dish) => [...new Set(dish.layers.filter((l) => !l.vessel).map((l) => l.name))]

// One entry per category, pointing at its first dish.
export const CATEGORIES = DISHES.reduce((list, d, i) => (list.some((c) => c.name === d.cat) ? list : [...list, { name: d.cat, first: i }]), [])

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
