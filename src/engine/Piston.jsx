import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { engineState } from '../store'
import { pistonPinY, deg2rad } from './kinematics'
import { cylCrank } from './layout'
import { steel, darkSteel } from './materials'
import { useInternals } from './internals'

export default function Piston({ cyl }) {
  const ref = useRef()
  const n = useInternals()

  useFrame(() => {
    ref.current.position.y = pistonPinY(deg2rad(cylCrank(engineState.angle, cyl)))
  })

  // Group origin = wrist pin centre.
  return (
    <group ref={ref}>
      <mesh geometry={n.piston_body.geometry} material={steel} castShadow />
      <mesh geometry={n.piston_pin.geometry} material={steel} />
      <mesh geometry={n.piston_rings.geometry} material={darkSteel} />
    </group>
  )
}
