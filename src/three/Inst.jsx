import { useLayoutEffect, useRef } from 'react'

// InstancedMesh from a precomputed list of matrices
export default function Inst({ geo, mats, children }) {
  const ref = useRef()
  useLayoutEffect(() => {
    mats.forEach((m, i) => ref.current.setMatrixAt(i, m))
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [mats])
  return (
    <instancedMesh ref={ref} args={[geo, undefined, mats.length]}>
      {children}
    </instancedMesh>
  )
}
