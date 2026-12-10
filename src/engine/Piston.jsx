import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { engineState } from '../store'
import { PISTON_R, PIN_TO_CROWN, pistonPinY, deg2rad } from './kinematics'
import { cylCrank } from './layout'
import { steel, darkSteel } from './materials'

const BODY_H = 0.55

export default function Piston({ cyl }) {
  const ref = useRef()

  useFrame(() => {
    ref.current.position.y = pistonPinY(deg2rad(cylCrank(engineState.angle, cyl)))
  })

  // Group origin = wrist pin centre.
  return (
    <group ref={ref}>
      <mesh position={[0, PIN_TO_CROWN - BODY_H / 2, 0]} material={steel} castShadow>
        <cylinderGeometry args={[PISTON_R, PISTON_R * 0.98, BODY_H, 48]} />
      </mesh>
      {[0.29, 0.23, 0.17].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2} material={darkSteel}>
          <torusGeometry args={[PISTON_R + 0.002, 0.012, 8, 48]} />
        </mesh>
      ))}
    </group>
  )
}
