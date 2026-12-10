import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { engineState } from '../store'
import { layerOffset } from './explode'

// Moves its children with one layer of the exploded view.
// Use frame when placed inside a bank's cylinder frame.
export default function Exploded({ layer, bank, frame = false, children }) {
  const ref = useRef()
  const offset = useMemo(() => layerOffset(layer, bank, frame), [layer, bank, frame])
  useFrame(() => {
    ref.current.position.copy(offset).multiplyScalar(engineState.explode)
  })
  return <group ref={ref}>{children}</group>
}

// Hides its children while the engine is apart (e.g. the combustion flash,
// which only makes sense sealed under the cylinder head).
export function HideWhenApart({ children }) {
  const ref = useRef()
  useFrame(() => {
    ref.current.visible = engineState.explode < 0.02
  })
  return <group ref={ref}>{children}</group>
}
