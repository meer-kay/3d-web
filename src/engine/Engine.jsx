import EngineClock from './EngineClock'
import Crankshaft from './Crankshaft'
import Cylinder from './Cylinder'
import Timing from './Timing'
import Xray from './Xray'
import CombustionLight from './effects/CombustionLight'
import { CYLINDERS } from './layout'
import Details from './Details'
import ExteriorModel from './ExteriorModel'
import PartLabels from './PartLabels'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { engineState } from '../store'
import { EXPLODE_LIFT } from './explode'
import { HideWhenApart } from './Exploded'
import EngineSound from './EngineSound'

// The whole V8, in engine units with the crank axis at y = 1.2.
export default function Engine() {
  const lift = useRef()
  useFrame(() => {
    lift.current.position.y = engineState.explode * EXPLODE_LIFT
  })
  return (
    <group ref={lift}>
      <group>
        {/* must stay first: advances the crank angle before the parts read it */}
        <EngineClock />
        <EngineSound />

        <Crankshaft />
        {CYLINDERS.map((cyl) => (
          <Cylinder key={cyl.num} cyl={cyl} />
        ))}
        <Timing />
        <HideWhenApart>
          <CombustionLight />
        </HideWhenApart>

        {/* solid outside (cut by the mouse) and the x-ray glass underneath it */}
        <ExteriorModel />
        <Details />
        <Xray />
        <PartLabels />
      </group>
    </group>
  )
}
