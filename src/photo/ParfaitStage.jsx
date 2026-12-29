import { useEffect, useMemo, useRef } from 'react'
import { motion } from 'framer-motion'
import Column, { revealBand, revealCentre, useGlide, useSize } from './Column'
import granolaV from '../assets/parfait/1-granola.mp4'
import yogurtV from '../assets/parfait/2-yogurt.mp4'
import compoteV from '../assets/parfait/3-compote.mp4'
import honeyV from '../assets/parfait/4-honey.mp4'
import cloudV from '../assets/parfait/5-cloud.mp4'
import berriesV from '../assets/parfait/6-berries.mp4'
import crunchV from '../assets/parfait/7-crunch.mp4'
import startP from '../assets/parfait/start.webp'
import finishP from '../assets/parfait/finish.webp'
import setP from '../assets/parfait/set.webp'
import glassP from '../assets/parfait/glass.webp'
import granolaP from '../assets/parfait/granola.webp'
import yogurtP from '../assets/parfait/yogurt.webp'
import compoteP from '../assets/parfait/compote.webp'
import honeyP from '../assets/parfait/honey.webp'
import cloudP from '../assets/parfait/cloud.webp'
import berriesP from '../assets/parfait/berries.webp'
import crunchP from '../assets/parfait/crunch.webp'

// Parfait: seven filmed clips, one per layer after the jar, played one after the other. Each clip starts on the last
// picture of the one before it. start.webp and finish.webp are the first and last pictures of the film.
const CLIPS = [granolaV, yogurtV, compoteV, honeyV, cloudV, berriesV, crunchV] // CLIPS[i] adds dish.layers[i + 1]
const RATE = 1.6                         // playback speed
const START_PAUSE = 700, STEP_PAUSE = 500 // ms on the empty jar, and after each layer
const CLIP_END = 4                       // seconds used of each clip
const FADE = 320, SLOW_FADE = 900        // ms from one clip to the next; when a clip cannot play

// the 16:9 picture: where the jar's centre is, the top of the garnish, the bottom of the board, and the dark border kept off screen
const CX = 0.4945, TOP = 0.14, BOTTOM = 0.925, EDGE_X = 6 / 1920, EDGE_Y = 4 / 1080
// set.webp: the empty set, then more floor below it and more wall for above it; its height in pictures
const SET_H = 1836 / 536

const COLUMN = [
  { src: glassP, w: 0.55, ar: 1160 / 600, labels: [[0, 0.55]] },
  { src: granolaP, w: 0.8, ar: 0.633, labels: [[1, 0.5]] },
  { src: yogurtP, w: 0.75, ar: 0.677, labels: [[2, 0.5]] },
  { src: compoteP, w: 0.8, ar: 0.648, labels: [[3, 0.5]] },
  { src: honeyP, w: 0.42, ar: 1.544, labels: [[4, 0.6]] },
  { src: cloudP, w: 0.5, ar: 1.253, labels: [[5, 0.5]] },
  { src: berriesP, w: 0.7, ar: 0.833, labels: [[6, 0.5]] },
  { src: crunchP, w: 0.6, ar: 1.029, labels: [[7, 0.55]] },
]

// size and place of the picture. While building, its top edge stays at the top of the screen (the ingredients come in
// there) and the board stands just above the progress bar.
function layout(view, { w: vw, h: vh }, textTop) {
  const floor = vh < 520 ? vh - 106 : vh - 128
  const build = Math.min(floor / BOTTOM, (vw * 0.94) / (0.31 * (16 / 9)))
  let H = build, y = -EDGE_Y * H
  if (view === 'reveal') {
    const [t, b] = revealBand(vh, textTop)
    H = Math.min(build, ((b - t) * vh) / (BOTTOM - TOP))
    y = revealCentre([t, b], vh, (BOTTOM - TOP) * H) - ((TOP + BOTTOM) / 2) * H
  }
  const W = (H * 16) / 9
  return { W, H, x: vw / 2 - CX * W, y }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const preload = (v) => { if (v && v.preload !== 'auto') { v.preload = 'auto'; if (v.readyState < 2) v.load() } }
// resolves on one of the events, or after ms
const once = (v, events, ms) => new Promise((done) => {
  const end = () => { clearTimeout(t); events.forEach((e) => v.removeEventListener(e, end)); done() }
  const t = setTimeout(end, ms)
  events.forEach((e) => v.addEventListener(e, end))
})
const ready = (v) => { preload(v); return v.readyState >= 2 || v.error ? Promise.resolve() : once(v, ['loadeddata', 'error'], 8000) }
const seek = (v, t) => { if (v.readyState < 1 || Math.abs(v.currentTime - t) < 0.001) return Promise.resolve(); const p = once(v, ['seeked'], 1500); v.currentTime = t; return p }

// Plays the film. onStep(i) when clip i starts, onDone at the end. Returns a function that stops it.
function play(vids, onStep, onDone) {
  let off = false, shown = null
  const cleanup = []
  const show = async (v, ms) => {
    if (off || v === shown) return
    const old = shown; shown = v
    v.style.transition = old ? `opacity ${ms}ms linear` : ''
    v.classList.add('top'); void v.offsetWidth; v.classList.add('on')
    if (!old) return
    await wait(ms + 40)
    if (!off) { old.classList.remove('on'); v.classList.remove('top') }
  }
  const ended = (v) => new Promise((done) => {
    let over = false
    const end = () => { if (over) return; over = true; ['ended', 'error'].forEach((e) => v.removeEventListener(e, end)); v.removeEventListener('timeupdate', check); v.pause(); done() }
    const check = () => { if (v.currentTime >= CLIP_END - 0.03) end() }
    const watch = () => { check(); if (!over) v.requestVideoFrameCallback(watch) }
    ;['ended', 'error'].forEach((e) => v.addEventListener(e, end)); v.addEventListener('timeupdate', check)
    cleanup.push(end)
    if (v.requestVideoFrameCallback) watch()
    if (v.error) end()
  })
  const clip = async (i) => {
    const v = vids[i]
    await ready(v)
    if (off) return
    onStep(i)
    if (v.error) return wait(600) // a clip that will not load: carry on, the next one shows its layer
    await seek(v, 0)
    if (off) return
    v.playbackRate = RATE
    try {
      await v.play()
      if (off) return v.pause()
      preload(vids[i + 1])
      const end = ended(v)
      await show(v, FADE); await end
    } catch { // the phone does not allow playing (low power mode): show the layer finished instead
      if (off) return
      preload(vids[i + 1])
      await seek(v, CLIP_END - 0.01); await show(v, SLOW_FADE); await wait(900)
    }
  }
  ;(async () => {
    vids.forEach((v) => { v.classList.remove('on', 'top'); v.style.transition = '' })
    await ready(vids[0])
    await wait(START_PAUSE)
    for (let i = 0; i < vids.length && !off; i++) { await clip(i); if (!off) await wait(STEP_PAUSE) }
    if (!off) onDone()
  })()
  return () => { off = true; cleanup.forEach((f) => f()); vids.forEach((v) => v.pause()) }
}

export default function ParfaitStage({ dish, view, selected, hovered, onHover, onSelect, onStep, onDone, reduced, textTop }) {
  const size = useSize()
  const below = view === 'reveal' ? textTop : 0
  const L = useMemo(() => layout(view, size, below), [view, size, below])
  const glide = useGlide({ cx: size.w / 2, cy: L.y + L.H / 2, w: L.W }, view, reduced)
  const film = useRef(null)
  const cb = useRef({}); cb.current = { onStep, onDone }

  // the first two clips load while the ingredients are looked at, the others one ahead of the build
  useEffect(() => {
    if (reduced) return
    const [a, b] = film.current.querySelectorAll('video')
    a.addEventListener('canplaythrough', () => preload(b), { once: true })
    preload(a)
  }, [reduced])

  useEffect(() => {
    if (view !== 'assemble') return
    cb.current.onStep(0)
    if (reduced) { const t = setTimeout(() => cb.current.onDone(), 200); return () => clearTimeout(t) }
    return play([...film.current.querySelectorAll('video')], (i) => cb.current.onStep(i + 1), () => cb.current.onDone())
  }, [view, reduced])

  const { W, H, x, y } = L
  // the set without the jar carries the scene on beyond the edges of the film
  const pad = { x: size.w * 0.35, y: size.h * 0.4 }
  return (
    <div className="pstage" role="img" aria-label={`Film of ${dish.name} being made`}>
      <motion.div className="mscene" style={glide}>
        <div className="filmset" style={{ inset: `${-pad.y}px ${-pad.x}px`, backgroundImage: `url(${setP})`, backgroundSize: `${W * (1 - 2 * EDGE_X)}px ${SET_H * H * (1 - 2 * EDGE_Y)}px`, backgroundPosition: `${pad.x + x + EDGE_X * W}px ${pad.y + y + EDGE_Y * H}px` }} />
        <div ref={film} className={'film' + (view === 'reveal' ? ' risen' : W < size.w * 1.02 ? ' sides' : '')} style={{ left: x, top: y, width: W, height: H, opacity: view === 'explode' ? 0 : 1, transitionDuration: reduced ? '0s' : undefined }}>
          <img src={startP} alt="" draggable={false} />
          {CLIPS.map((src) => <video key={src} src={src} muted playsInline preload="none" disablePictureInPicture tabIndex={-1} />)}
          <img src={finishP} alt="" draggable={false} className="last" style={{ opacity: view === 'reveal' ? 1 : 0, transitionDuration: reduced ? '0s' : undefined }} />
        </div>
      </motion.div>
      <Column dish={dish} items={COLUMN} show={view === 'explode'} selected={selected} hovered={hovered} onHover={onHover} onSelect={onSelect} reduced={reduced} size={size} />
    </div>
  )
}
