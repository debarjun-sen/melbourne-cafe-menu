import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { HC } from './bookModel'

const FLOOR = -HC / 2 - 0.004
// [x, z, radius, height]
export const CANDLES = [[3.95, -0.9, 0.36, 1.25], [4.75, -1.7, 0.32, 0.85], [-0.95, -1.2, 0.36, 0.95], [-4.5, -1.1, 0.36, 1.2], [-5.3, -2, 0.32, 0.8]]

// ---------- flame ----------
// A camera-facing quad whose shape is computed per pixel: a teardrop that is pushed sideways by the draught,
// stretched and squeezed by the flicker, and torn by rising noise, so no two moments look the same.
const flameShader = {
  uniforms: { uTime: { value: 0 }, uSeed: { value: 0 }, uSway: { value: 0 }, uFlicker: { value: 1 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform float uTime, uSeed, uSway, uFlicker;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    float fbm(vec2 p) { return 0.55 * noise(p) + 0.3 * noise(p * 2.1 + 3.1) + 0.15 * noise(p * 4.3 + 7.7); }
    void main() {
      float t = uTime + uSeed * 17.0;
      // height inside the flame, 0 at the wick; the flicker stretches the flame up and down
      float y = (vUv.y - 0.12) / (0.82 * uFlicker);
      vec2 q = vec2(vUv.x - 0.5, y);
      float turb = fbm(vec2(q.x * 3.0, y * 2.2 - t * 2.3)) - 0.5;
      q.x -= uSway * pow(max(y, 0.0), 1.7) + turb * 0.16 * y * y;
      float body = sqrt(clamp(y / 0.34, 0.0, 1.0)) * pow(clamp(1.0 - y, 0.0, 1.0), 1.25); // round belly, long soft tip
      float r = 0.36 * body * (1.0 + turb * 0.35) + 0.0001;
      float d = abs(q.x) / r;
      float edge = 1.0 - smoothstep(0.45, 1.0, d);
      edge *= smoothstep(-0.04, 0.05, y) * (1.0 - smoothstep(0.82, 1.0, y + turb * 0.12));
      // hot white-yellow core, orange skin, faint blue where it meets the wick
      vec3 skin = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.72, 0.28), smoothstep(0.95, 0.4, d));
      vec3 col = mix(skin, vec3(1.0, 0.96, 0.82), smoothstep(0.62, 0.1, d) * smoothstep(0.92, 0.25, y));
      float blue = smoothstep(0.24, 0.02, y) * smoothstep(0.25, 0.85, d);
      col = mix(col, vec3(0.25, 0.42, 1.0), blue * 0.75);
      float a = edge * (0.75 + 0.25 * smoothstep(1.0, 0.3, d)) * (1.0 - blue * 0.45);
      gl_FragColor = vec4(col * (1.2 + 0.3 * uFlicker), a);
    }`,
}

// ---------- textures ----------
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
const glowTex = (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
  g.addColorStop(0, 'rgba(255,222,165,.95)'); g.addColorStop(0.08, 'rgba(255,190,110,.55)'); g.addColorStop(0.3, 'rgba(255,150,60,.16)'); g.addColorStop(0.6, 'rgba(255,130,40,.04)'); g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
}
// wax: faint mottling and pour lines, so the surface is not flat plastic
const waxTex = (ctx, w, h) => {
  ctx.fillStyle = '#efe2cb'; ctx.fillRect(0, 0, w, h)
  let s = 11
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  for (let i = 0; i < 260; i++) {
    const x = r() * w, y = r() * h, rad = 4 + r() * 22
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0, r() > 0.5 ? 'rgba(255,248,232,.22)' : 'rgba(205,180,140,.14)'); g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  for (let i = 0; i < 14; i++) { ctx.fillStyle = `rgba(180,150,110,${0.04 + r() * 0.05})`; ctx.fillRect(0, r() * h, w, 1 + r() * 2) }
}
// light from the flame seen through the wax: strongest just under the rim, fading down the side
const insideGlowTex = (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, h, 0, 0) // lathe uv: v runs from the base (0) up and over the rim (1)
  g.addColorStop(0, '#000'); g.addColorStop(0.55, '#000'); g.addColorStop(0.8, '#5a2a08'); g.addColorStop(0.9, '#c86a1c'); g.addColorStop(1, '#ffb45a')
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
}

// a pillar with a softened, slightly raised rim and a melted pool around the wick
function candleGeometry(r, h) {
  const p = [[0, 0], [r * 0.96, 0], [r, 0.02], [r, h - 0.08], [r * 1.012, h - 0.03], [r * 0.985, h], [r * 0.93, h - 0.012], [r * 0.7, h - 0.05], [r * 0.35, h - 0.07], [0, h - 0.074]]
  return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 48)
}

// Smoothed random values: a new target now and then, approached gradually, so the motion never repeats.
function drift(speed, every) {
  return { v: 0, target: 0, next: 0, speed, every }
}
function stepDrift(d, t, dt, spread = 1) {
  if (t > d.next) { d.target = (Math.random() * 2 - 1) * spread; d.next = t + d.every * (0.4 + Math.random()) }
  d.v += (d.target - d.v) * (1 - Math.exp(-d.speed * dt))
  return d.v
}

export default function Candles({ reduced, small }) {
  const { invalidate, gl } = useThree()
  const tex = useMemo(() => {
    const wax = canvasTexture(256, 256, waxTex); wax.wrapS = THREE.RepeatWrapping
    return { glow: canvasTexture(128, 128, glowTex), wax, inside: canvasTexture(4, 128, insideGlowTex) }
  }, [])
  const geos = useMemo(() => CANDLES.map(([, , r, h]) => candleGeometry(r, h)), [])
  const mats = useMemo(() => ({
    wax: new THREE.MeshPhysicalMaterial({ map: tex.wax, color: '#fff3df', roughness: 0.48, sheen: 0.6, sheenColor: new THREE.Color('#ffd9a8'), emissive: '#ffffff', emissiveMap: tex.inside, emissiveIntensity: 1 }),
    wick: new THREE.MeshStandardMaterial({ color: '#1a120c', roughness: 0.9 }),
    ember: new THREE.MeshBasicMaterial({ color: '#ff7a2a', toneMapped: false }),
    flames: CANDLES.map((_, i) => new THREE.ShaderMaterial({ ...flameShader, uniforms: THREE.UniformsUtils.clone(flameShader.uniforms), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })),
  }), [tex])
  useEffect(() => { mats.flames.forEach((m, i) => (m.uniforms.uSeed.value = i * 1.37)) }, [mats])
  useEffect(() => () => { Object.values(tex).forEach((t) => t.dispose()); geos.forEach((g) => g.dispose()); [mats.wax, mats.wick, mats.ember, ...mats.flames].forEach((m) => m.dispose()) }, [tex, geos, mats])

  const s = useRef(null)
  if (!s.current) s.current = { draught: drift(1.6, 1.4), c: CANDLES.map(() => ({ f: drift(14, 0.09), slow: drift(2.2, 0.7), sway: drift(5, 0.35) })) }
  const flames = useRef([]), glows = useRef([]), pools = useRef([]), lights = useRef([])
  const amp = reduced ? 0.4 : 1

  useFrame(({ clock, camera }, dt) => {
    dt = Math.min(dt, 0.05)
    const t = clock.elapsedTime, st = s.current
    const draught = stepDrift(st.draught, t, dt, 0.6)
    const sides = [0, 0], counts = [0, 0]
    CANDLES.forEach(([x], i) => {
      const c = st.c[i]
      // quick flutter on top of a slower breathing, plus the room's shared draught
      const flick = 1 + amp * (0.07 * stepDrift(c.f, t, dt) + 0.09 * stepDrift(c.slow, t, dt))
      const sway = amp * (0.05 * stepDrift(c.sway, t, dt) + 0.07 * draught)
      const m = mats.flames[i]
      m.uniforms.uTime.value = t * (reduced ? 0.45 : 1); m.uniforms.uFlicker.value = flick; m.uniforms.uSway.value = sway
      const fl = flames.current[i]
      if (fl) { fl.quaternion.copy(camera.quaternion); fl.scale.set(0.3 * (1.9 - flick * 0.9), 0.5 * flick, 1) }
      const k = flick * flick
      if (glows.current[i]) { glows.current[i].material.opacity = 0.62 * k; glows.current[i].scale.setScalar(2.2 * (0.92 + 0.08 * k)) }
      if (pools.current[i]) pools.current[i].material.opacity = 0.42 * k
      const side = x > 0 ? 0 : 1; sides[side] += k; counts[side]++
    })
    // the two lights that stand for the candle groups follow their flames, and lean with the draught
    lights.current.forEach((l, j) => {
      if (!l) return
      l.intensity = (j ? 6.5 : 8) * (sides[j] / counts[j])
      l.position.x = l.userData.x + draught * 0.05
    })
    if (lights.current[0]?.castShadow) gl.shadowMap.needsUpdate = true
    invalidate() // flames never stop moving
  })

  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }
  return (
    <group>
      {/* warm light from the right-hand and left-hand candles; the right one casts moving shadows on desktop */}
      <pointLight ref={(r) => { lights.current[0] = r; if (r) r.userData.x = 4.1 }} position={[4.1, 0.05, -0.55]} distance={9} decay={1.6} color="#ffb76a" castShadow={!small} shadow-mapSize={[512, 512]} shadow-bias={-0.002} shadow-radius={8} />
      <pointLight ref={(r) => { lights.current[1] = r; if (r) r.userData.x = -4.6 }} position={[-4.6, 0.05, -0.8]} distance={9} decay={1.6} color="#ffb76a" />
      {CANDLES.map(([x, z, r, h], i) => (
        <group key={i} position={[x, FLOOR, z]}>
          <mesh geometry={geos[i]} material={mats.wax} castShadow receiveShadow />
          {/* wick, gently bent, with a glowing tip */}
          <mesh position={[0, h - 0.035, 0]} rotation-z={0.12} material={mats.wick}><cylinderGeometry args={[0.009, 0.011, 0.1, 6]} /></mesh>
          <mesh position={[0.006, h + 0.012, 0]} material={mats.ember}><sphereGeometry args={[0.012, 8, 6]} /></mesh>
          <mesh ref={(el) => (flames.current[i] = el)} position={[0.004, h + 0.17, 0]} material={mats.flames[i]}><planeGeometry args={[1, 1]} /></mesh>
          <sprite ref={(el) => (glows.current[i] = el)} position={[0, h + 0.17, 0.05]} scale={2.5}><spriteMaterial map={tex.glow} opacity={0.5} {...add} /></sprite>
          {/* light pooled on the polished table, stretched towards the viewer like a reflection */}
          <mesh ref={(el) => (pools.current[i] = el)} rotation-x={-Math.PI / 2} position={[0, 0.006, 1.45]}><planeGeometry args={[1.15, 4]} /><meshBasicMaterial map={tex.glow} opacity={0.42} {...add} /></mesh>
        </group>
      ))}
    </group>
  )
}
