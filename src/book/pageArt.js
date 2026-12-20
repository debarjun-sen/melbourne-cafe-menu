import { BRAND, DISHES, ingredientsOf, price } from '../menu/menu'
import { finishedPhoto } from '../menu/finishedPhoto'

// Everything printed on the book, drawn to 2D canvases that become textures.
export const TW = 1024, TH = 1434
const GOLD = '#d8ae63', BRONZE = '#a67a43', IVORY = '#f6ecdc', SOFT = '#cbbba6'
const SERIF = "'Playfair Display SC', 'Playfair Display', Georgia, serif"
const ITALIC = "italic 400 SIZEpx 'Playfair Display', Georgia, serif"
const SANS = "Karla, system-ui, 'Segoe UI', sans-serif"

const canvas = (w = TW, h = TH) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

// Web fonts, or the system fallbacks if they take too long.
export function fontsReady(ms = 1800) {
  const want = ["700 40px 'Playfair Display SC'", "400 40px 'Playfair Display SC'", "italic 400 40px 'Playfair Display'", '400 30px Karla', '700 30px Karla']
  const load = document.fonts ? Promise.all(want.map((f) => document.fonts.load(f))).catch(() => {}) : Promise.resolve()
  return Promise.race([load, new Promise((r) => setTimeout(r, ms))])
}

// ---------- drawing helpers ----------
function spaced(ctx, text, x, y, gap, align = 'center') {
  const w = [...text].reduce((a, ch) => a + ctx.measureText(ch).width + gap, -gap)
  let cx = align === 'center' ? x - w / 2 : x
  ctx.textAlign = 'left'
  for (const ch of text) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + gap }
  return w
}
function fitFont(ctx, text, maxW, size, font) {
  do { ctx.font = font(size); if (ctx.measureText(text).width <= maxW) break; size -= 2 } while (size > 18)
  return size
}
function wrap(ctx, text, x, y, maxW, lh) {
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? line + ' ' + word : word
    if (ctx.measureText(next).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = word } else line = next
  }
  ctx.fillText(line, x, y)
  return y + lh
}
function rule(ctx, cx, y, half, color = GOLD) {
  const g = ctx.createLinearGradient(cx - half, 0, cx + half, 0)
  g.addColorStop(0, 'transparent'); g.addColorStop(0.3, color); g.addColorStop(0.7, color); g.addColorStop(1, 'transparent')
  ctx.fillStyle = g
  ctx.fillRect(cx - half, y - 1, half - 16, 2); ctx.fillRect(cx + 16, y - 1, half - 16, 2)
  ctx.save(); ctx.translate(cx, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = color; ctx.fillRect(-5, -5, 10, 10); ctx.restore()
}
function leaders(ctx, x0, x1, y) {
  ctx.fillStyle = BRONZE
  for (let x = x0; x < x1; x += 13) { ctx.beginPath(); ctx.arc(x, y, 1.7, 0, 7); ctx.fill() }
}

let paper
function paperBase() {
  if (paper) return paper
  const c = canvas(), ctx = c.getContext('2d')
  const g = ctx.createLinearGradient(0, 0, TW, TH)
  g.addColorStop(0, '#2a2420'); g.addColorStop(0.5, '#231e1b'); g.addColorStop(1, '#1b1715')
  ctx.fillStyle = g; ctx.fillRect(0, 0, TW, TH)
  const img = ctx.getImageData(0, 0, TW, TH), d = img.data
  let s = 7
  for (let i = 0; i < d.length; i += 4) { s = (s * 16807) % 2147483647; const n = (s / 2147483647 - 0.5) * 7; d[i] += n; d[i + 1] += n; d[i + 2] += n }
  ctx.putImageData(img, 0, 0)
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.75; ctx.strokeRect(46, 46, TW - 92, TH - 92)
  ctx.lineWidth = 1; ctx.globalAlpha = 0.5; ctx.strokeRect(58, 58, TW - 116, TH - 116)
  return (paper = c)
}
function startPage(c) {
  const ctx = c.getContext('2d')
  ctx.drawImage(paperBase(), 0, 0)
  ctx.textBaseline = 'alphabetic'
  return ctx
}
function folio(ctx, n) {
  ctx.fillStyle = BRONZE; ctx.font = `400 26px ${SERIF}`; ctx.textAlign = 'center'
  ctx.fillText(String(n), TW / 2, TH - 84)
}
function emblem(ctx, x, y, r, color) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = r * 0.045
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke()
  ctx.lineWidth = r * 0.02; ctx.beginPath(); ctx.arc(x, y, r * 0.88, 0, 7); ctx.stroke()
  ctx.font = `700 ${r * 1.05}px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(BRAND.mark, x, y + r * 0.05); ctx.textBaseline = 'alphabetic'
}

// ---------- pages ----------
// Each drawer returns the tappable areas as [{ x, y, w, h, dish }] in canvas pixels.
function drawContents(c) {
  const ctx = startPage(c), cx = TW / 2
  emblem(ctx, cx, 176, 54, GOLD)
  ctx.fillStyle = GOLD; ctx.font = `700 66px ${SERIF}`
  spaced(ctx, 'The Menu', cx, 320, 5)
  rule(ctx, cx, 362, 230)
  const top = 440, block = Math.min(210, (TH - 130 - top) / (DISHES.length || 1))
  const regions = []
  let lastCat
  DISHES.forEach((d, i) => {
    const y = top + i * block
    if (d.cat !== lastCat) { ctx.fillStyle = BRONZE; ctx.font = `700 25px ${SANS}`; spaced(ctx, d.cat.toUpperCase(), 118, y, 5, 'left') }
    lastCat = d.cat
    const p = price(d.price)
    ctx.textAlign = 'right'; ctx.fillStyle = GOLD; ctx.font = `700 40px ${SANS}`
    const pw = ctx.measureText(p).width
    ctx.fillText(p, TW - 118, y + 56)
    ctx.textAlign = 'left'; ctx.fillStyle = IVORY
    fitFont(ctx, d.name, TW - 236 - pw - 70, 46, (s) => `700 ${s}px ${SERIF}`)
    ctx.fillText(d.name, 118, y + 56)
    leaders(ctx, 118 + ctx.measureText(d.name).width + 16, TW - 118 - pw - 14, y + 50)
    ctx.fillStyle = SOFT; ctx.font = `400 28px ${SANS}`
    wrap(ctx, d.tagline ?? '', 118, y + 98, TW - 290, 35)
    regions.push({ x: 90, y: y - 34, w: TW - 180, h: block - 12, dish: d.id })
  })
  folio(ctx, 1)
  return regions
}

function drawPhotoPage(c, dish, n, photo) {
  const ctx = startPage(c), cx = TW / 2, cy = TH * 0.5
  ctx.fillStyle = GOLD; ctx.font = `700 60px ${SERIF}`
  spaced(ctx, dish.cat, cx, 196, 4)
  rule(ctx, cx, 236, 210)
  const glow = ctx.createRadialGradient(cx, cy + 30, 30, cx, cy + 30, 470)
  glow.addColorStop(0, 'rgba(232,165,75,.26)'); glow.addColorStop(0.55, 'rgba(160,100,45,.1)'); glow.addColorStop(1, 'transparent')
  ctx.fillStyle = glow; ctx.fillRect(62, 260, TW - 124, TH - 380)
  if (photo) {
    const k = Math.min(760 / photo.width, 790 / photo.height), w = photo.width * k, h = photo.height * k
    ctx.save(); ctx.translate(cx, cy + 40 + h / 2 - 12); ctx.scale(1, 0.13)
    const sh = ctx.createRadialGradient(0, 0, 10, 0, 0, w * 0.56)
    sh.addColorStop(0, 'rgba(0,0,0,.85)'); sh.addColorStop(1, 'transparent')
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, w * 0.56, 0, 7); ctx.fill(); ctx.restore()
    ctx.drawImage(photo, cx - w / 2, cy + 40 - h / 2, w, h)
  } else emblem(ctx, cx, cy + 30, 120, BRONZE)
  ctx.fillStyle = SOFT; ctx.textAlign = 'center'; ctx.font = ITALIC.replace('SIZE', 40)
  ctx.fillText(`${ingredientsOf(dish).length} ingredients, one dish`, cx, TH - 166)
  folio(ctx, n)
  return [{ x: 120, y: 290, w: TW - 240, h: TH - 560, dish: dish.id }]
}

function drawDetails(c, dish, n) {
  const ctx = startPage(c), cx = TW / 2, x0 = 122, x1 = TW - 122, names = ingredientsOf(dish)
  ctx.textAlign = 'center'; ctx.fillStyle = IVORY
  const size = fitFont(ctx, dish.name, x1 - x0, 74, (s) => `700 ${s}px ${SERIF}`)
  ctx.fillText(dish.name, cx, 200)
  rule(ctx, cx, 246, 230)
  ctx.fillStyle = SOFT; ctx.font = `400 34px ${SANS}`
  let y = wrap(ctx, dish.tagline ?? '', cx, 312, 690, 46) + 44
  ctx.fillStyle = BRONZE; ctx.font = `700 25px ${SANS}`
  spaced(ctx, 'INGREDIENTS', cx, y, 7)
  y += 60
  const row = Math.min(60, (TH - 380 - y) / names.length)
  ctx.textAlign = 'center'; ctx.fillStyle = IVORY; ctx.font = `400 ${Math.min(34, row * 0.6)}px ${SANS}`
  names.forEach((name, i) => ctx.fillText(name, cx, y + i * row))
  // price line and call to action
  const py = TH - 330, p = price(dish.price)
  ctx.font = `700 50px ${SANS}`; ctx.fillStyle = GOLD; ctx.textAlign = 'right'; ctx.fillText(p, x1, py)
  const pw = ctx.measureText(p).width
  ctx.textAlign = 'left'; ctx.fillStyle = IVORY
  fitFont(ctx, dish.name, x1 - x0 - pw - 80, Math.min(size, 44), (s) => `700 ${s}px ${SERIF}`)
  ctx.fillText(dish.name, x0, py)
  leaders(ctx, x0 + ctx.measureText(dish.name).width + 16, x1 - pw - 14, py - 7)
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.fillStyle = 'rgba(216,174,99,.12)'
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - 165, py + 58, 330, 90, 45) : ctx.rect(cx - 165, py + 58, 330, 90); ctx.fill(); ctx.stroke()
  ctx.fillStyle = GOLD; ctx.font = `700 34px ${SANS}`; ctx.textAlign = 'center'
  ctx.fillText('See it made', cx, py + 115)
  folio(ctx, n)
  return [{ x: x0 - 20, y: 130, w: x1 - x0 + 40, h: TH - 290, dish: dish.id }]
}

// Gold foil artwork for the front cover: white is foil, black is bare leather.
export function drawFoil() {
  const c = canvas(), ctx = c.getContext('2d'), cx = TW / 2 + 44
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, TW, TH)
  const on = '#fff'
  ctx.strokeStyle = on; ctx.lineWidth = 7; ctx.strokeRect(128, 52, TW - 184, TH - 104)
  ctx.lineWidth = 2.5; ctx.strokeRect(146, 70, TW - 220, TH - 140)
  emblem(ctx, cx, 500, 94, on)
  ctx.fillStyle = on
  ctx.font = ITALIC.replace('SIZE', 46); ctx.textAlign = 'center'; ctx.fillText('The', cx, 672)
  ctx.font = `700 92px ${SERIF}`; spaced(ctx, BRAND.lines[0], cx, 768, 8)
  ctx.font = `400 56px ${SERIF}`; const w = spaced(ctx, BRAND.lines[1], cx, 852, 14)
  ctx.fillRect(cx - w / 2 - 110, 834, 84, 3); ctx.fillRect(cx + w / 2 + 26, 834, 84, 3)
  rule(ctx, cx, 912, 190, on)
  ctx.font = `400 34px ${SERIF}`; spaced(ctx, 'Menu', cx, 978, 12)
  return c
}

// Inside of the front cover: fine gold lattice on deep bronze-black.
export function drawEndpaper() {
  const c = canvas(), ctx = startPage(c)
  ctx.save(); ctx.beginPath(); ctx.rect(62, 62, TW - 124, TH - 124); ctx.clip()
  ctx.strokeStyle = BRONZE; ctx.globalAlpha = 0.28; ctx.lineWidth = 1.5
  for (let k = -TH; k < TW + TH; k += 64) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + TH, TH); ctx.moveTo(k, 0); ctx.lineTo(k - TH, TH); ctx.stroke() }
  ctx.restore()
  ctx.fillStyle = '#211c19'; ctx.beginPath(); ctx.arc(TW / 2, TH / 2, 190, 0, 7); ctx.fill()
  emblem(ctx, TW / 2, TH / 2, 150, BRONZE)
  return c
}

// The printed faces in reading order: contents, then photo + details per dish.
// Text is drawn at once; photos are filled in by loadPhotos. `onDraw(i)` fires whenever page i changes.
export function createPages() {
  const pages = [{ canvas: canvas(), regions: [], draw() { this.regions = drawContents(this.canvas) } }]
  DISHES.forEach((dish, i) => {
    pages.push({ canvas: canvas(), dish, photo: null, regions: [], draw() { this.regions = drawPhotoPage(this.canvas, dish, 2 + i * 2, this.photo) } })
    pages.push({ canvas: canvas(), regions: [], draw() { this.regions = drawDetails(this.canvas, dish, 3 + i * 2) } })
  })
  pages.forEach((p) => p.draw())
  return pages
}
export async function loadPhotos(pages, firstSpread, onDraw, cancelled) {
  const order = pages.map((p, i) => i).filter((i) => pages[i].dish)
  const spreadOf = (i) => (i + 1) / 2
  order.sort((a, b) => Math.abs(spreadOf(a) - firstSpread) - Math.abs(spreadOf(b) - firstSpread))
  for (const i of order) {
    const photo = await finishedPhoto(pages[i].dish)
    if (cancelled()) return
    if (photo) { pages[i].photo = photo; pages[i].draw(); onDraw(i) }
  }
}
