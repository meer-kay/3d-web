import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { engineState } from '../store'
import { ROD_L, crankPin, pistonPinY, deg2rad } from './kinematics'
import { cylCrank } from './layout'
import { forged, brass } from './materials'

const HALF_PI = Math.PI / 2

// Drawn in the cylinder's frame, so the crank-slider maths is the same for all 8.
export default function ConnectingRod({ cyl }) {
  const ref = useRef()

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
      <mesh rotation-x={HALF_PI} material={forged} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.24, 32]} />
      </mesh>
      <mesh rotation-x={HALF_PI} material={brass}>
        <cylinderGeometry args={[0.15, 0.15, 0.26, 32]} />
      </mesh>
      <mesh position={[0, ROD_L / 2, 0]} material={forged} castShadow>
        <cylinderGeometry args={[0.07, 0.11, ROD_L - 0.3, 4]} />
      </mesh>
      <mesh position={[0, ROD_L, 0]} rotation-x={HALF_PI} material={forged} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 0.22, 24]} />
      </mesh>
    </group>
  )
}
