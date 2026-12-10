import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { engineState } from '../../store'
import { DECK_Y } from '../kinematics'
import { CYLINDERS, cylCycle, frameToWorld } from '../layout'
import { burnAmount } from './burn'

// Eight point lights would be slow, so one light jumps to whichever cylinder is
// burning hardest right now. With a V8 there's a new flash every 90° of crank.
const CHAMBERS = CYLINDERS.map((cyl) => [...frameToWorld(0, DECK_Y - 0.25, cyl.bank), cyl.z])

export default function CombustionLight() {
  const light = useRef()

  useFrame(() => {
    let best = 0
    let bestI = 0
    CYLINDERS.forEach((cyl, i) => {
      const b = burnAmount(cylCycle(engineState.angle, cyl))
      if (b > best) {
        best = b
        bestI = i
      }
    })
    light.current.position.fromArray(CHAMBERS[bestI])
    light.current.intensity = best * 30
  })

  return <pointLight ref={light} color="#ff8a3d" distance={6} decay={2} intensity={0} />
}
