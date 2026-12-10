import { useFrame } from '@react-three/fiber'
import { engineState, useEngineStore } from '../store'
import { mod, strokeIndex } from './kinematics'
import { CYL1, cylCycle } from './layout'

// Advances the crank angle each frame. Rendered first so every part reads the
// updated angle in the same frame.
//  - auto:   runs at the chosen rpm
//  - scroll: eases toward the angle the scroll position asks for
export default function EngineClock() {
  useFrame((_, dt) => {
    const { playing, rpm, stroke, setStroke } = useEngineStore.getState()
    dt = Math.min(dt, 0.05)

    let d = 0
    if (engineState.drive === 'scroll') {
      const diff = mod(engineState.scrollTarget - engineState.angle + 360, 720) - 360
      d = diff * (1 - Math.exp(-dt * 10))
    } else if (playing) {
      d = rpm * 6 * dt // rpm → degrees/second
    }
    engineState.delta = d

    // Exploded view eases apart / back together
    engineState.explode += (engineState.explodeTarget - engineState.explode) * (1 - Math.exp(-dt * 2.2))
    if (Math.abs(engineState.explodeTarget - engineState.explode) < 1e-4) engineState.explode = engineState.explodeTarget
    engineState.angle = mod(engineState.angle + d, 720)

    const s = strokeIndex(cylCycle(engineState.angle, CYL1)) // the story follows cylinder 1
    if (s !== stroke) setStroke(s)
  })
  return null
}
