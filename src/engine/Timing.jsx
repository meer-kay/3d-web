import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { engineState } from '../store'
import { CRANK_Y, deg2rad } from './kinematics'
import { CAM_X, CAM_Y, CAM_PULLEY_R, CRANK_PULLEY_R, beltPath } from './belt'
import { BANKS, frameProps, CHAIN_SPROCKETS, CHAIN_Z, FRONT_Z } from './layout'
import { steel, darkSteel, timingRed } from './materials'
import Exploded from './Exploded'

const HALF_PI = Math.PI / 2
const SHAFT_FRONT = FRONT_Z - 0.35
const chainMaterial = new THREE.MeshStandardMaterial({ color: '#3a3d42', metalness: 0.9, roughness: 0.4 })

// Two camshafts per bank (intake + exhaust), each a long shaft with a sprocket at the back.
function BankCams({ bank }) {
  const sprockets = useRef([])

  useFrame(() => {
    const a = (-bank.mirror * deg2rad(engineState.angle)) / 2 // half crank speed
    sprockets.current.forEach((s) => s && (s.rotation.z = a))
  })

  return (
    <group {...frameProps(bank, bank.z)}>
      <Exploded layer="heads" bank={bank.key} frame>
      <group position={[0, -CRANK_Y, 0]}>
        {[-CAM_X, CAM_X].map((x, i) => (
          <group key={x} position={[x, CAM_Y, 0]}>
            <mesh position={[0, 0, (SHAFT_FRONT + CHAIN_Z) / 2 - bank.z]} rotation-x={HALF_PI} material={steel}>
              <cylinderGeometry args={[0.06, 0.06, SHAFT_FRONT - CHAIN_Z, 12]} />
            </mesh>
            <group ref={(el) => (sprockets.current[i] = el)} position={[0, 0, CHAIN_Z - bank.z]}>
              <mesh rotation-x={HALF_PI} material={darkSteel}>
                <cylinderGeometry args={[CAM_PULLEY_R, CAM_PULLEY_R, 0.12, 40]} />
              </mesh>
              {[0, 1, 2, 3].map((k) => (
                <mesh key={k} position={[0, 0, 0.065]} rotation-z={(k * Math.PI) / 4} material={steel}>
                  <boxGeometry args={[CAM_PULLEY_R * 1.6, 0.04, 0.01]} />
                </mesh>
              ))}
              <mesh position={[0, -(CAM_PULLEY_R - 0.05), 0.07]} material={timingRed}>
                <boxGeometry args={[0.03, 0.08, 0.01]} />
              </mesh>
            </group>
          </group>
        ))}
      </group>
      </Exploded>
    </group>
  )
}

// Timing chain wrapped round the crank sprocket and the four cam sprockets.
function Chain() {
  const links = useRef()
  const { tube, linkPoints } = useMemo(() => {
    const path = beltPath(CHAIN_SPROCKETS, 0.03, 0)
    return {
      tube: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path, true, 'centripetal'), 500, 0.03, 6, true),
      linkPoints: beltPath(CHAIN_SPROCKETS, 0.062, CHAIN_Z).map((p) => [p.x, p.y, p.z]),
    }
  }, [])

  const group = useRef()
  useFrame(() => {
    links.current.material.dashOffset += deg2rad(engineState.delta) * CRANK_PULLEY_R
    group.current.visible = engineState.explode < 0.02 // taken off in the exploded view
  })

  return (
    <group ref={group}>
      <mesh geometry={tube} material={chainMaterial} scale={[1, 1, 2.2]} position={[0, 0, CHAIN_Z]} />
      <Line ref={links} points={linkPoints} color="#c9ccd1" lineWidth={2} dashed dashSize={0.05} gapSize={0.05} />
    </group>
  )
}

export default function Timing() {
  return (
    <group>
      <BankCams bank={BANKS.right} />
      <BankCams bank={BANKS.left} />
      <Chain />
    </group>
  )
}
