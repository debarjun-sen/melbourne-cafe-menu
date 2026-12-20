// Draws a dish's finished photo from the same images the assembly animation uses, so the page and the animation match.
const cache = new Map()
const loadImage = (src) => new Promise((done) => {
  const im = new Image()
  im.onload = () => done(im)
  im.onerror = () => { console.warn('Menu photo missing:', src.slice(0, 120)); done(null) }
  im.src = src
})

// Resolves to a canvas cropped to the dish, or null if none of its images loaded.
export function finishedPhoto(dish, width = 760) {
  if (!cache.has(dish.id)) cache.set(dish.id, compose(dish, width).catch(() => null))
  return cache.get(dish.id)
}

async function compose(dish, width) {
  const cv = document.createElement('canvas')
  const ctx = cv.getContext('2d')
  if (dish.finished) {
    const { ar, stack } = dish.finished
    const imgs = await Promise.all(stack.map((s) => loadImage(s.src)))
    if (!imgs.some(Boolean)) return null
    const w = ar > 1.4 ? width * 0.62 : width
    cv.width = w; cv.height = w * ar
    stack.forEach(({ box: [x, y, bw, bh] }, i) => imgs[i] && ctx.drawImage(imgs[i], x * cv.width, y * cv.height, bw * cv.width, bh * cv.height))
    return cv
  }
  const L = dish.photo?.layers
  if (!L) return null
  const imgs = await Promise.all(L.map((l) => loadImage(l.src)))
  if (!imgs.some(Boolean)) return null
  const maxW = Math.max(...L.map((l) => l.w)), maxH = Math.max(...L.map((l) => l.ya + l.w * l.ar))
  const U = width / maxW
  cv.width = width; cv.height = maxH * U
  L.forEach((l, i) => {
    if (!imgs[i]) return
    const w = l.w * U, h = w * l.ar
    ctx.save()
    ctx.translate(width / 2, cv.height - l.ya * U - h)
    if (l.flip) ctx.scale(-1, 1)
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 8
    ctx.drawImage(imgs[i], -w / 2, 0, w, h)
    ctx.restore()
  })
  return cv
}
