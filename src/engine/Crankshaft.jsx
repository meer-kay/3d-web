import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { engineState } from '../store'
import { CRANK_Y, CRANK_R, deg2rad } from './kinematics'
import { CRANK_PULLEY_R } from './belt'
import { SLICE_Z, THROWS, FRONT_Z, CHAIN_Z } from './layout'
import { steel, forged, darkSteel, timingRed } from './materials'
import { useInternals } from './internals'

const HALF_PI = Math.PI / 2
const WEB_GAP = 0.32 // half-distance between the two webs of a throw

function Journal({ from, to }) {
  return (
    <mesh position={[0, 0, (from + to) / 2]} rotation-x={HALF_PI} material={steel} castShadow>
      <cylinderGeometry args={[0.13, 0.13, Math.abs(to - from), 24]} />
    </mesh>
  )
}

// Cross-plane V8 crank: four throws at 0°, 90°, 270°, 180°, each carrying two rods.
export default function Crankshaft() {
  const ref = useRef()
  const web = useInternals().crank_web.geometry

  useFrame(() => {
    ref.current.rotation.z = -deg2rad(engineState.angle) // clockwise seen from the front
  })

  // Main journals run between the throws.
  const journals = [[FRONT_Z + 0.15, SLICE_Z[0] + WEB_GAP]]
  for (let i = 0; i < SLICE_Z.length - 1; i++) journals.push([SLICE_Z[i] - WEB_GAP, SLICE_Z[i + 1] + WEB_GAP])
  journals.push([SLICE_Z[3] - WEB_GAP, CHAIN_Z - 0.5])

  return (
    <group position={[0, CRANK_Y, 0]}>
      <group ref={ref}>
        {journals.map(([a, b]) => (
          <Journal key={a} from={a} to={b} />
        ))}

        {SLICE_Z.map((z, i) => (
          <group key={z} position={[0, 0, z]} rotation-z={-deg2rad(THROWS[i])}>
            <mesh geometry={web} position={[0, 0, WEB_GAP - 0.08]} material={forged} castShadow />
            <mesh geometry={web} position={[0, 0, -WEB_GAP]} material={forged} castShadow />
            <mesh position={[0, CRANK_R, 0]} rotation-x={HALF_PI} material={steel} castShadow>
              <cylinderGeometry args={[0.12, 0.12, WEB_GAP * 2, 24]} />
            </mesh>
          </group>
        ))}

        {/* timing chain sprocket (back) */}
        <group position={[0, 0, CHAIN_Z]}>
          <mesh rotation-x={HALF_PI} material={darkSteel}>
            <cylinderGeometry args={[CRANK_PULLEY_R, CRANK_PULLEY_R, 0.14, 24]} />
          </mesh>
        </group>

        {/* harmonic balancer / main pulley (front) */}
        <group position={[0, 0, FRONT_Z + 0.25]}>
          <mesh rotation-x={HALF_PI} material={darkSteel} castShadow>
            <cylinderGeometry args={[0.55, 0.55, 0.22, 48]} />
          </mesh>
          <mesh position={[0, 0, 0.115]} rotation-x={HALF_PI} material={steel}>
            <cylinderGeometry args={[0.32, 0.32, 0.02, 40]} />
          </mesh>
          <mesh position={[0, 0.45, 0.12]} material={timingRed}>
            <boxGeometry args={[0.04, 0.1, 0.01]} />
          </mesh>
        </group>

        {/* the flywheel is part of the Blender model (ExteriorModel.jsx) */}
      </group>
    </group>
  )
}
