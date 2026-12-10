import { useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { engineState, useEngineStore } from '../store'
import { SPARK_ANGLE } from './kinematics'
import { CYLINDERS, cylCycle } from './layout'
import { firePulse, setEngineSpeed, soundOn, soundOff } from '../audio/engineSound'

// Listens for each cylinder passing its spark point and plays a pulse.
export default function EngineSound() {
  const sound = useEngineStore((s) => s.sound)

  useEffect(() => {
    if (sound) soundOn()
    else soundOff()
  }, [sound])

  useFrame((_, dt) => {
    if (!useEngineStore.getState().sound) return
    const d = engineState.delta
    // Crank speed right now in rpm (works for auto and scroll-driven).
    const rpm = Math.abs(d) / Math.max(dt, 1e-3) / 6
    setEngineSpeed(rpm)
    if (d <= 0) return // only forward rotation fires
    const prev = engineState.angle - d
    for (const cyl of CYLINDERS) {
      const c0 = cylCycle(prev, cyl)
      const c1 = c0 + d
      if ((c0 < SPARK_ANGLE && c1 >= SPARK_ANGLE) || (c0 < SPARK_ANGLE + 720 && c1 >= SPARK_ANGLE + 720)) {
        firePulse(cyl.bank.key === 'left' ? -1 : 1, rpm)
      }
    }
  })
  return null
}
