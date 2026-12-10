import EngineClock from './EngineClock'
import Crankshaft from './Crankshaft'
import Cylinder from './Cylinder'
import Timing from './Timing'
import Exterior from './Exterior'
import Xray from './Xray'
import CombustionLight from './effects/CombustionLight'
import { CYLINDERS } from './layout'
import Details from './Details'
import ExteriorModel from './ExteriorModel'

// The whole V8, in engine units with the crank axis at y = 1.2.
export default function Engine() {
  return (
    <group>
      <group>
        {/* must stay first: advances the crank angle before the parts read it */}
        <EngineClock />

        <Crankshaft />
        {CYLINDERS.map((cyl) => (
          <Cylinder key={cyl.num} cyl={cyl} />
        ))}
        <Timing />
        <CombustionLight />

        {/* solid outside (cut by the mouse) and the x-ray glass underneath it */}
        <ExteriorModel />
        <Exterior />
        <Details />
        <Xray />
      </group>
    </group>
  )
}
