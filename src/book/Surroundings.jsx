import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { rand, reseed } from '../three/geo'
import { HC } from './bookModel'

const FLOOR = -HC / 2 - 0.004

function texture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

// An out-of-focus dining room: shelves of bottles and warm lamps, already blurred so no depth-of-field pass is needed.
const room = (ctx, w, h) => {
  reseed(41)
  const s = document.createElement('canvas'); s.width = w / 10; s.height = h / 10
  const x = s.getContext('2d')
  const g = x.createLinearGradient(0, 0, 0, s.height)
  g.addColorStop(0, '#1d120a'); g.addColorStop(0.55, '#24150b'); g.addColorStop(1, '#0d0805')
  x.fillStyle = g; x.fillRect(0, 0, s.width, s.height)
  for (let r = 0; r < 4; r++) {
    const y = s.height * (0.14 + r * 0.14)
    x.fillStyle = 'rgba(255,170,80,.16)'; x.fillRect(0, y - 7, s.width, 8)
    x.fillStyle = 'rgba(10,5,2,.8)'; x.fillRect(0, y + 1, s.width, 2)
    for (let k = 0; k < s.width; k += 3 + rand() * 3) {
      if (rand() < 0.35) continue
      x.fillStyle = `hsla(${18 + rand() * 22},${50 + rand() * 30}%,${14 + rand() * 30}%,.8)`
      x.fillRect(k, y - 3 - rand() * 4, 2, 4 + rand() * 3)
    }
  }
  for (const k of [0.08, 0.34, 0.63, 0.9]) { x.fillStyle = 'rgba(8,5,3,.85)'; x.fillRect(s.width * k, 0, 5, s.height) }
  // shrink, then enlarge: a wide blur that works in every browser
  const tiny = document.createElement('canvas'); tiny.width = 54; tiny.height = 30
  tiny.getContext('2d').drawImage(s, 0, 0, 54, 30)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(s, 0, 0, w, h)
  ctx.globalAlpha = 0.72; ctx.drawImage(tiny, 0, 0, w, h); ctx.globalAlpha = 1
  for (let i = 0; i < 70; i++) {
    const big = i < 14, r = big ? 24 + rand() * 20 : 7 + rand() * 13, px = rand() * w, py = h * (0.06 + rand() * 0.56), a = big ? 0.35 + rand() * 0.4 : 0.25 + rand() * 0.4
    const b = ctx.createRadialGradient(px, py, 0, px, py, r)
    b.addColorStop(0, `rgba(255,${196 + rand() * 30},120,${a})`); b.addColorStop(0.75, `rgba(255,180,95,${a * 0.75})`); b.addColorStop(1, 'rgba(255,170,80,0)')
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill()
  }
}

const wood = (ctx, w, h) => {
  reseed(23)
  ctx.fillStyle = '#5b4028'; ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 900; i++) {
    const y = rand() * h, l = 80 + rand() * 500, x = rand() * w - 60
    ctx.strokeStyle = rand() > 0.5 ? `rgba(20,9,3,${0.08 + rand() * 0.2})` : `rgba(176,126,78,${0.04 + rand() * 0.12})`
    ctx.lineWidth = 0.6 + rand() * 2.4
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + l * 0.3, y + rand() * 8 - 4, x + l * 0.6, y + rand() * 8 - 4, x + l, y); ctx.stroke()
  }
  for (let k = 1; k < 4; k++) { ctx.fillStyle = 'rgba(8,3,1,.75)'; ctx.fillRect(0, (k * h) / 4, w, 2.5) }
}

export default function Surroundings() {
  const t = useMemo(() => {
    const woodT = texture(1024, 1024, wood); woodT.wrapS = woodT.wrapT = THREE.RepeatWrapping; woodT.repeat.set(3, 2.2); woodT.anisotropy = 8
    return { room: texture(1600, 900, room), wood: woodT }
  }, [])
  useEffect(() => () => Object.values(t).forEach((x) => x.dispose()), [t])
  return (
    <group>
      <mesh position={[0, 2.2, -13]}><planeGeometry args={[46, 26]} /><meshBasicMaterial map={t.room} toneMapped={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, FLOOR, 0.5]} receiveShadow>
        <planeGeometry args={[34, 15]} />
        <meshStandardMaterial map={t.wood} roughness={0.42} metalness={0.05} envMapIntensity={0.5} />
      </mesh>
    </group>
  )
}
