import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { engineState } from '../store'
import { DECK_Y, VALVE_LIFT, VALVE_DURATION_HALF, liftProfile, valveLift, deg2rad } from './kinematics'
import { CAM_DIST } from './belt'
import { cylCycle } from './layout'
import { steel, forged, springSteel } from './materials'

const CAM_BASE_R = 0.13
const STEM_TOP = 0.95
const BUCKET_H = CAM_DIST - CAM_BASE_R - STEM_TOP // bucket fills the gap to the cam
const SPRING_BASE = 0.6

// Cam lobe outline built from the same profile as valveLift(), so the bump you
// see on the cam is exactly what pushes the valve. Nose points along local -Y.
const lobeGeometry = (() => {
  const halfCam = deg2rad(VALVE_DURATION_HALF / 2) // cam turns at half crank speed
  const shape = new THREE.Shape()
  const N = 72
  for (let i = 0; i <= N; i++) {
    let a = (i / N) * Math.PI * 2
    if (a > Math.PI) a -= Math.PI * 2
    const r = CAM_BASE_R + VALVE_LIFT * liftProfile(a, halfCam)
    if (i === 0) shape.moveTo(Math.sin(a) * r, -Math.cos(a) * r)
    else shape.lineTo(Math.sin(a) * r, -Math.cos(a) * r)
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false })
})()

// Unit-height coil, scaled in Y as the spring compresses.
const springGeometry = (() => {
  const turns = 6
  const pts = []
  for (let i = 0; i <= turns * 20; i++) {
    const t = i / (turns * 20)
    const a = t * turns * Math.PI * 2
    pts.push(new THREE.Vector3(Math.cos(a) * 0.08, t, Math.sin(a) * 0.08))
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.013, 6, false)
})()

const headGeometry = new THREE.CylinderGeometry(0.06, 0.17, 0.06, 32)
const stemGeometry = new THREE.CylinderGeometry(0.03, 0.03, STEM_TOP - 0.06, 12)
const bucketGeometry = new THREE.CylinderGeometry(0.1, 0.1, BUCKET_H, 24)

// One valve with its spring, bucket tappet and cam lobe, in the cylinder frame.
export default function Valve({ cyl, x, tilt, peak, metal }) {
  const valve = useRef()
  const bucket = useRef()
  const coil = useRef()
  const cam = useRef()

  useFrame(() => {
    const cycle = cylCycle(engineState.angle, cyl)
    const lift = valveLift(cycle, peak)
    valve.current.position.y = -lift
    bucket.current.position.y = STEM_TOP + BUCKET_H / 2 - lift
    coil.current.scale.y = STEM_TOP - lift - SPRING_BASE
    // Nose faces the valve (local -Y) at peak lift. Mirrored banks spin the
    // other way in their frame so every cam turns the same way in the world.
    cam.current.rotation.z = (-cyl.bank.mirror * deg2rad(cycle - peak)) / 2
  })

  // Group origin = valve seat; local +Y runs up the stem.
  return (
    <group position={[x, DECK_Y, 0]} rotation-z={tilt}>
      <group ref={valve}>
        <mesh geometry={headGeometry} position={[0, 0.03, 0]} material={metal} castShadow />
        <mesh geometry={stemGeometry} position={[0, (0.06 + STEM_TOP) / 2, 0]} material={metal} />
      </group>
      <mesh ref={coil} geometry={springGeometry} position={[0, SPRING_BASE, 0]} material={springSteel} />
      <mesh ref={bucket} geometry={bucketGeometry} material={steel} />
      <group position={[0, CAM_DIST, 0]}>
        <mesh ref={cam} geometry={lobeGeometry} position={[0, 0, -0.07]} material={forged} castShadow />
      </group>
    </group>
  )
}
