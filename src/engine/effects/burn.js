import { SPARK_ANGLE } from '../kinematics'

// How bright the burn is right now (0–1), used to place the shared light.
export function burnAmount(cycle) {
  if (cycle > SPARK_ANGLE - 4 && cycle < SPARK_ANGLE + 6) return 0.15
  return cycle >= SPARK_ANGLE + 4 && cycle < 540 ? Math.exp(-(cycle - SPARK_ANGLE - 4) / 40) : 0
}

