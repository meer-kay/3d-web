import { DECK_Y } from './kinematics'
import { SPARK_POS } from './ports'
import { steel, darkSteel, ceramic } from './materials'

// Static spark plug threaded into the head, tip just inside the chamber.
export default function SparkPlug() {
  const [x, , z] = SPARK_POS
  const seg = (y0, y1) => ({ position: [0, (y0 + y1) / 2, 0], h: y1 - y0 })
  const thread = seg(0, 0.4)
  const hex = seg(0.4, 0.52)
  const insulator = seg(0.52, 0.85)
  const terminal = seg(0.85, 0.93)

  return (
    <group position={[x, DECK_Y, z]}>
      <mesh position={[0, -0.03, 0]} material={steel}>
        <cylinderGeometry args={[0.012, 0.012, 0.08, 8]} />
      </mesh>
      <mesh position={thread.position} material={darkSteel}>
        <cylinderGeometry args={[0.07, 0.07, thread.h, 24]} />
      </mesh>
      <mesh position={hex.position} material={steel} castShadow>
        <cylinderGeometry args={[0.1, 0.1, hex.h, 6]} />
      </mesh>
      <mesh position={insulator.position} material={ceramic} castShadow>
        <cylinderGeometry args={[0.045, 0.06, insulator.h, 24]} />
      </mesh>
      <mesh position={terminal.position} material={steel}>
        <cylinderGeometry args={[0.03, 0.03, terminal.h, 12]} />
      </mesh>
    </group>
  )
}
