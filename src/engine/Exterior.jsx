import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { CRANK_Y, DECK_Y } from './kinematics'
import { beltPath } from './belt'
import { BANKS, frameProps, frameToWorld, SLICE_Z, CHAIN_SPROCKETS, CHAIN_Z, FRONT_Z } from './layout'
import { exhaustCurve } from './ports'
import { castMetal, polishedAlu, chrome, blackPlastic, paint } from './cutaway'

const HALF_PI = Math.PI / 2
const BANK_LEN = 5.4

// One bank's solid casing: cylinder block wall, head, painted valve cover, coil packs.
function BankCasing({ bank }) {
  const barrelBottom = CRANK_Y + 0.4
  return (
    <group {...frameProps(bank, bank.z)}>
      <group position={[0, -CRANK_Y, 0]}>
        <RoundedBox args={[1.5, DECK_Y - barrelBottom, BANK_LEN]} radius={0.1} smoothness={3} position={[0, (DECK_Y + barrelBottom) / 2, 0]} material={castMetal} castShadow />
        <RoundedBox args={[2.0, 0.6, BANK_LEN + 0.15]} radius={0.08} smoothness={3} position={[0, DECK_Y + 0.3, 0]} material={castMetal} castShadow />
        <RoundedBox args={[1.9, 0.86, BANK_LEN - 0.1]} radius={0.22} smoothness={4} position={[0, DECK_Y + 0.6 + 0.43, 0]} material={paint} castShadow />
        {[-0.35, 0, 0.35].map((x) => (
          <RoundedBox key={x} args={[0.07, 0.06, BANK_LEN - 0.9]} radius={0.025} smoothness={2} position={[x - 0.2, DECK_Y + 1.48, 0]} material={paint} />
        ))}
        {SLICE_Z.map((z) => (
          <group key={z} position={[0.5, DECK_Y + 1.55, z]}>
            <RoundedBox args={[0.3, 0.26, 0.36]} radius={0.05} smoothness={2} material={blackPlastic} castShadow />
            <mesh position={[0, 0.15, 0]} material={polishedAlu}>
              <cylinderGeometry args={[0.05, 0.05, 0.05, 6]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

// The solid outside of the V8: what you see before you look "inside".
// Every material here is a cutaway material, so the mouse can cut holes in it.
export default function Exterior() {
  const geo = useMemo(() => {
    const coverPts = beltPath(CHAIN_SPROCKETS, 0.16, 0, 16).map((p) => new THREE.Vector2(p.x, p.y))
    return {
      chainCover: new THREE.ExtrudeGeometry(new THREE.Shape(coverPts), {
        depth: 0.3,
        bevelEnabled: true,
        bevelSize: 0.04,
        bevelThickness: 0.04,
        bevelSegments: 3,
      }),
    }
  }, [])

  // Exhaust collectors run front-to-back where the headers end.
  const end = exhaustCurve.points[exhaustCurve.points.length - 1]
  const collectors = Object.values(BANKS).map((bank) => frameToWorld(end.x, end.y, bank))

  return (
    <group>
      {/* lower block + oil pan */}
      <RoundedBox args={[2.6, 1.8, BANK_LEN]} radius={0.2} smoothness={4} position={[0, CRANK_Y + 0.15, -0.05]} material={castMetal} castShadow />
      <RoundedBox args={[2.3, 0.6, BANK_LEN - 0.5]} radius={0.15} smoothness={3} position={[0, 0.35, -0.1]} material={polishedAlu} castShadow />

      <BankCasing bank={BANKS.right} />
      <BankCasing bank={BANKS.left} />

      {/* front timing cover */}
      <RoundedBox args={[2.2, 2.4, 0.2]} radius={0.08} smoothness={3} position={[0, CRANK_Y + 1.0, FRONT_Z - 0.02]} material={castMetal} castShadow />

      {/* rear chain cover + bellhousing */}
      <mesh geometry={geo.chainCover} position={[0, 0, CHAIN_Z - 0.15]} material={castMetal} castShadow />
      <mesh position={[0, CRANK_Y, CHAIN_Z - 0.7]} rotation-x={HALF_PI} material={polishedAlu} castShadow>
        <cylinderGeometry args={[1.12, 1.25, 0.36, 64]} />
      </mesh>

      {/* intake plenum, throttle body, classic round air cleaner */}
      <RoundedBox args={[1.7, 0.9, BANK_LEN - 0.6]} radius={0.22} smoothness={4} position={[0, 4.0, 0]} material={polishedAlu} castShadow />
      <mesh position={[0, 4.05, 2.55]} rotation-x={HALF_PI} material={polishedAlu} castShadow>
        <cylinderGeometry args={[0.32, 0.32, 0.4, 32]} />
      </mesh>
      <mesh position={[0, 4.62, 0.2]} material={blackPlastic} castShadow>
        <cylinderGeometry args={[1.05, 1.05, 0.32, 64]} />
      </mesh>
      <mesh position={[0, 4.81, 0.2]} material={chrome} castShadow>
        <cylinderGeometry args={[0.95, 1.06, 0.07, 64]} />
      </mesh>
      <mesh position={[0, 4.88, 0.2]} material={chrome}>
        <cylinderGeometry args={[0.09, 0.09, 0.08, 6]} />
      </mesh>

      {/* exhaust collectors */}
      {collectors.map(([x, y]) => (
        <mesh key={x} position={[x, y, -0.8]} rotation-x={HALF_PI} material={chrome} castShadow>
          <cylinderGeometry args={[0.2, 0.2, SLICE_Z[0] - SLICE_Z[3] + 3.4, 32]} />
        </mesh>
      ))}
    </group>
  )
}
