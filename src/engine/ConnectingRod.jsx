import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { engineState } from '../store'
import { crankPin, pistonPinY, deg2rad } from './kinematics'
import { cylCrank } from './layout'
import { forged, brass, darkSteel } from './materials'
import { useInternals } from './internals'

// Drawn in the cylinder's frame, so the crank-slider maths is the same for all 8.
export default function ConnectingRod({ cyl }) {
  const ref = useRef()
  const n = useInternals()

  useFrame(() => {
    const theta = deg2rad(cylCrank(engineState.angle, cyl))
    const pin = crankPin(theta)
    const dx = -pin.x
    const dy = pistonPinY(theta) - pin.y
    ref.current.position.set(pin.x, pin.y, 0)
    ref.current.rotation.z = Math.atan2(-dx, dy) // point local +Y at the wrist pin
  })

  return (
    <group ref={ref}>
      <mesh geometry={n.rod_body.geometry} material={forged} castShadow />
      <mesh geometry={n.rod_bearing.geometry} material={brass} />
      <mesh geometry={n.rod_bolts.geometry} material={darkSteel} />
    </group>
  )
}
