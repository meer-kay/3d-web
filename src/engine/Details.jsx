import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { CRANK_Y, DECK_Y } from './kinematics'
import { BANKS, frameProps, SLICE_Z, FRONT_Z, CHAIN_Z } from './layout'
import { castMetal, polishedAlu, blackPlastic, rubberHose, anodized, chrome } from './cutaway'

const HALF_PI = Math.PI / 2
const v = (x, y, z) => new THREE.Vector3(x, y, z)
const ringYellow = new THREE.MeshStandardMaterial({ color: '#ffc21a', roughness: 0.4 })
const tube = (pts, r, seg = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 12, false)

// Fuel rail along each bank with one injector per cylinder, feeding the runners.
function FuelRail({ bank }) {
  return (
    <group {...frameProps(bank, bank.z)}>
      <group position={[0, -CRANK_Y, 0]}>
        <mesh position={[-1.15, DECK_Y + 0.5, -0.15]} rotation-x={HALF_PI} material={polishedAlu} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 4.7, 16]} />
        </mesh>
        {SLICE_Z.map((z) => (
          <group key={z} position={[-1.08, DECK_Y + 0.38, z]} rotation-z={-0.5}>
            <mesh material={blackPlastic} castShadow>
              <cylinderGeometry args={[0.05, 0.045, 0.24, 12]} />
            </mesh>
            <mesh position={[0, 0.1, 0]} material={anodized}>
              <cylinderGeometry args={[0.055, 0.055, 0.05, 12]} />
            </mesh>
          </group>
        ))}
        {/* fuel line in at the back of the rail */}
        <mesh position={[-1.15, DECK_Y + 0.5, -2.55]} material={anodized}>
          <cylinderGeometry args={[0.08, 0.08, 0.12, 12]} />
        </mesh>
      </group>
    </group>
  )
}

// The bits that make it read as a real engine rather than a diagram.
export default function Details() {
  const geo = useMemo(
    () => ({
      // upper radiator hose: thermostat housing at the front of the intake, out toward the radiator
      hose: tube([v(0, 3.75, 2.35), v(0, 3.7, 2.9), v(0.25, 3.3, 3.5), v(0.5, 2.9, 4.1)], 0.13),
      // lower hose from the water pump
      lowerHose: tube([v(-0.35, 2.75, FRONT_Z + 0.05), v(-0.8, 2.3, 3.3), v(-0.9, 1.6, 3.9)], 0.12),
      // oil dipstick tube
      dipstick: tube([v(-1.25, 1.4, 1.2), v(-1.45, 2.6, 1.3), v(-1.75, 3.6, 1.4), v(-1.85, 4.1, 1.45)], 0.025, 30),
    }),
    [],
  )

  return (
    <group>
      <FuelRail bank={BANKS.right} />
      <FuelRail bank={BANKS.left} />

      {/* thermostat housing + hoses */}
      <RoundedBox args={[0.4, 0.3, 0.35]} radius={0.06} smoothness={2} position={[0, 3.75, 2.25]} material={polishedAlu} castShadow />
      <mesh geometry={geo.hose} material={rubberHose} castShadow />
      <mesh geometry={geo.lowerHose} material={rubberHose} castShadow />

      {/* dipstick with its yellow pull ring */}
      <mesh geometry={geo.dipstick} material={chrome} />
      <mesh position={[-1.85, 4.17, 1.45]} rotation-x={HALF_PI} material={ringYellow}>
        <torusGeometry args={[0.09, 0.025, 8, 20]} />
      </mesh>

      {/* oil filter screwed into the side of the block */}
      <group position={[1.42, 0.95, 0.9]} rotation-z={-HALF_PI + 0.35}>
        <mesh material={castMetal}>
          <cylinderGeometry args={[0.2, 0.2, 0.12, 24]} />
        </mesh>
        <mesh position={[0, 0.33, 0]} material={anodized} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 0.55, 32]} />
        </mesh>
      </group>

      {/* starter motor by the bellhousing */}
      <group position={[-1.38, 0.85, CHAIN_Z + 0.35]}>
        <mesh rotation-x={HALF_PI} material={castMetal} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 0.9, 24]} />
        </mesh>
        <mesh position={[0.05, 0.3, 0.1]} rotation-x={HALF_PI} material={polishedAlu}>
          <cylinderGeometry args={[0.11, 0.11, 0.45, 16]} />
        </mesh>
      </group>

    </group>
  )
}
