import { useMemo } from 'react'
import * as THREE from 'three'
import { CRANK_Y } from './kinematics'
import { beltPath } from './belt'
import { CHAIN_SPROCKETS, CHAIN_Z } from './layout'
import { castMetal, polishedAlu } from './cutaway'

const HALF_PI = Math.PI / 2

// The rear of the engine, still built in code: a cover shaped round the
// timing chain, and the bellhousing. Everything else outside comes from the
// Blender model (ExteriorModel.jsx). Cut by the mouse like the rest.
export default function Exterior() {
  const chainCover = useMemo(() => {
    const pts = beltPath(CHAIN_SPROCKETS, 0.16, 0, 16).map((p) => new THREE.Vector2(p.x, p.y))
    return new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
      depth: 0.3,
      bevelEnabled: true,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      bevelSegments: 3,
    })
  }, [])

  return (
    <group>
      <mesh geometry={chainCover} position={[0, 0, CHAIN_Z - 0.15]} material={castMetal} castShadow />
      <mesh position={[0, CRANK_Y, CHAIN_Z - 0.7]} rotation-x={HALF_PI} material={polishedAlu} castShadow>
        <cylinderGeometry args={[1.12, 1.25, 0.36, 64]} />
      </mesh>
    </group>
  )
}
