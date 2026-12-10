import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { engineState } from '../store'
import { CRANK_Y, deg2rad } from './kinematics'
import { beltPath, sortCCW } from './belt'
import { FRONT_Z } from './layout'
import { steel, darkSteel, rubber } from './materials'

const HALF_PI = Math.PI / 2
const BELT_Z = FRONT_Z + 0.3
const BALANCER_R = 0.55

// Front accessory drive: one belt from the crank turns the water pump,
// alternator and an idler. Smaller pulleys spin faster.
const PULLEYS = [
  { name: 'crank', x: 0, y: CRANK_Y, r: BALANCER_R, drawn: false },
  { name: 'pump', x: 0, y: 2.95, r: 0.36 },
  { name: 'alternator', x: 1.6, y: 3.5, r: 0.17 },
  { name: 'idler', x: -1.35, y: 2.75, r: 0.17 },
]

const alternatorBody = new THREE.MeshStandardMaterial({ color: '#a7adb4', metalness: 0.9, roughness: 0.35 })

export default function Accessories() {
  const refs = useRef([])
  const belt = useMemo(() => {
    const path = beltPath(sortCCW(PULLEYS), 0.02, 0)
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path, true, 'centripetal'), 300, 0.03, 6, true)
  }, [])

  useFrame(() => {
    const crank = deg2rad(engineState.angle)
    PULLEYS.forEach((p, i) => {
      const el = refs.current[i]
      if (el) el.rotation.z = (-crank * BALANCER_R) / p.r
    })
  })

  return (
    <group>
      <mesh geometry={belt} material={rubber} scale={[1, 1, 2.6]} position={[0, 0, BELT_Z]} />
      {PULLEYS.map((p, i) =>
        p.drawn === false ? null : (
          <group key={p.name} position={[p.x, p.y, BELT_Z]}>
            <group ref={(el) => (refs.current[i] = el)}>
              <mesh rotation-x={HALF_PI} material={darkSteel} castShadow>
                <cylinderGeometry args={[p.r, p.r, 0.16, 32]} />
              </mesh>
              <mesh position={[0, 0, 0.085]} material={steel}>
                <boxGeometry args={[p.r * 1.5, 0.04, 0.01]} />
              </mesh>
              <mesh position={[0, 0, 0.085]} rotation-z={HALF_PI} material={steel}>
                <boxGeometry args={[p.r * 1.5, 0.04, 0.01]} />
              </mesh>
            </group>
          </group>
        ),
      )}
      {/* alternator body and water pump housing behind their pulleys */}
      <mesh position={[1.6, 3.5, BELT_Z - 0.32]} rotation-x={HALF_PI} material={alternatorBody} castShadow>
        <cylinderGeometry args={[0.36, 0.36, 0.42, 32]} />
      </mesh>
      <mesh position={[0, 2.95, BELT_Z - 0.2]} rotation-x={HALF_PI} material={alternatorBody} castShadow>
        <cylinderGeometry args={[0.28, 0.34, 0.25, 32]} />
      </mesh>
    </group>
  )
}
