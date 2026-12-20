import { Component, useEffect, useState } from 'react'

// Small pieces shared by the book and the food experience.
export const EASE = [0.22, 1, 0.36, 1]
export const fade = { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } }, exit: { opacity: 0, y: 8, transition: { duration: 0.18 } } }

export const Arrow = ({ dir = 1 }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: dir < 0 ? 'scaleX(-1)' : undefined }}>
    <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export function useReduced() {
  const q = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null
  const [r, setR] = useState(!!q?.matches)
  useEffect(() => { if (!q) return; const h = () => setR(q.matches); q.addEventListener('change', h); return () => q.removeEventListener('change', h) }, [])
  return r
}

export class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e) { console.error(e) }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}
