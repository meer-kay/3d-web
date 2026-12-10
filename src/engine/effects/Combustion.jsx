import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { engineState } from '../../store'
import { DECK_Y, BORE_R, PIN_TO_CROWN, SPARK_ANGLE, pistonPinY, deg2rad } from '../kinematics'
import { SPARK_POS } from '../ports'
import { cylCrank, cylCycle } from '../layout'

const BLUE = new THREE.Color(0.25, 0.6, 1.0)
const WARM = new THREE.Color(1.0, 0.7, 0.35)
const FIRE = new THREE.Color(1.0, 0.45, 0.12)
const SMOKE = new THREE.Color(0.45, 0.45, 0.48)
const tmp = new THREE.Color()

// Gas inside the cylinder: colour and brightness follow the stroke.
// Values above 1 aren't tone-mapped, so the bloom pass makes them glow.
function chargeLook(deg) {
  if (deg < 180) return { color: tmp.copy(BLUE), opacity: 0.1 + 0.2 * (deg / 180) }
  if (deg < SPARK_ANGLE) {
    const t = (deg - 180) / (SPARK_ANGLE - 180)
    return { color: tmp.copy(BLUE).lerp(WARM, t * t), opacity: 0.3 + 0.15 * t }
  }
  if (deg < 540) {
    const f = deg < SPARK_ANGLE + 4 ? 0 : Math.exp(-(deg - SPARK_ANGLE - 4) / 40)
    return { color: tmp.copy(FIRE).multiplyScalar(0.8 + 5 * f), opacity: 0.25 + 0.6 * f }
  }
  return { color: tmp.copy(SMOKE), opacity: 0.05 + 0.3 * (1 - (deg - 540) / 180) }
}

const chargeGeometry = new THREE.CylinderGeometry(BORE_R - 0.02, BORE_R - 0.02, 1, 40)
const sparkGeometry = new THREE.SphereGeometry(0.05, 10, 10)

export default function Combustion({ cyl }) {
  const charge = useRef()
  const spark = useRef()

  useFrame(() => {
    const deg = cylCycle(engineState.angle, cyl)
    const crown = pistonPinY(deg2rad(cylCrank(engineState.angle, cyl))) + PIN_TO_CROWN
    const h = Math.max(DECK_Y - crown, 0.001)
    charge.current.scale.y = h
    charge.current.position.y = crown + h / 2

    const look = chargeLook(deg)
    charge.current.material.color.copy(look.color)
    charge.current.material.opacity = look.opacity

    // Spark: a flickering blue-white flash for a few degrees before ignition.
    const sparking = deg > SPARK_ANGLE - 4 && deg < SPARK_ANGLE + 6
    spark.current.visible = sparking
    if (sparking) spark.current.scale.setScalar(0.6 + Math.random() * 0.8)
  })

  return (
    <group>
      <mesh ref={charge} geometry={chargeGeometry}>
        <meshBasicMaterial transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={spark} geometry={sparkGeometry} position={SPARK_POS}>
        <meshBasicMaterial color={[4, 5, 10]} toneMapped={false} />
      </mesh>
    </group>
  )
}
