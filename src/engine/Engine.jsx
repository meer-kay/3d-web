import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import EngineClock from './EngineClock'
import Crankshaft from './Crankshaft'
import Cylinder from './Cylinder'
import Timing from './Timing'
import Accessories from './Accessories'
import Exterior from './Exterior'
import Xray from './Xray'
import CombustionLight from './effects/CombustionLight'
import { CYLINDERS } from './layout'
import { easedPointer, rig } from '../scene/pointer'
import { ENGINE_CENTER } from '../constants'

const [cx, cy, cz] = ENGINE_CENTER

export default function Engine() {
  const pivot = useRef()

  // Like the helmet: the engine turns a little toward the cursor.
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 3)
    const ry = (easedPointer.x - 0.5) * 0.7 * rig.mouse
    const rx = -(easedPointer.y - 0.5) * 0.25 * rig.mouse
    pivot.current.rotation.y += (ry - pivot.current.rotation.y) * k
    pivot.current.rotation.x += (rx - pivot.current.rotation.x) * k
  })

  return (
    <group ref={pivot} position={ENGINE_CENTER}>
      <group position={[-cx, -cy, -cz]}>
        {/* must stay first: advances the crank angle before the parts read it */}
        <EngineClock />

        <Crankshaft />
        {CYLINDERS.map((cyl) => (
          <Cylinder key={cyl.num} cyl={cyl} />
        ))}
        <Timing />
        <Accessories />
        <CombustionLight />

        {/* solid outside (cut by the mouse) and the x-ray glass underneath it */}
        <Exterior />
        <Xray />
      </group>
    </group>
  )
}
