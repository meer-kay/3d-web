import * as THREE from 'three'
import { CRANK_Y, DECK_Y, BORE_R, INTAKE_PEAK, EXHAUST_PEAK } from './kinematics'
import { VALVE_TILT, VALVE_X } from './belt'
import { frameProps } from './layout'
import { intakeCurve, exhaustCurve } from './ports'
import ConnectingRod from './ConnectingRod'
import Piston from './Piston'
import Valve from './Valve'
import SparkPlug from './SparkPlug'
import Combustion from './effects/Combustion'
import FlowParticles from './effects/FlowParticles'
import { glass, intakeTint, exhaustTint } from './materials'
import { chrome, polishedAlu } from './cutaway'

const intakeMetal = new THREE.MeshStandardMaterial({ color: '#9cc8f5', metalness: 1, roughness: 0.28 })
const exhaustMetal = new THREE.MeshStandardMaterial({ color: '#d9a58a', metalness: 1, roughness: 0.32 })

const CRANK_TOP = CRANK_Y + 0.6
const linerGeometry = new THREE.CylinderGeometry(BORE_R + 0.01, BORE_R + 0.01, DECK_Y - CRANK_TOP, 40, 1, true)
const portGeometry = {
  intake: new THREE.TubeGeometry(intakeCurve, 40, 0.13, 14, false),
  exhaust: new THREE.TubeGeometry(exhaustCurve, 80, 0.13, 14, false),
}
const pipeGeometry = {
  runner: new THREE.TubeGeometry(intakeCurve, 40, 0.15, 18, false),
  header: new THREE.TubeGeometry(exhaustCurve, 100, 0.14, 18, false),
}

// One cylinder: the single-cylinder engine from before, placed in its bank's
// frame (rotated 45° about the crank, mirrored for the left bank).
export default function Cylinder({ cyl }) {
  return (
    <group {...frameProps(cyl.bank, cyl.z)}>
      <group position={[0, -CRANK_Y, 0]}>
        <ConnectingRod cyl={cyl} />
        <Piston cyl={cyl} />
        <Valve cyl={cyl} x={-VALVE_X} tilt={VALVE_TILT} peak={INTAKE_PEAK} metal={intakeMetal} />
        <Valve cyl={cyl} x={VALVE_X} tilt={-VALVE_TILT} peak={EXHAUST_PEAK} metal={exhaustMetal} />
        <SparkPlug />
        <Combustion cyl={cyl} />
        <FlowParticles cyl={cyl} curve={intakeCurve} peak={INTAKE_PEAK} color="#7cc4ff" />
        <FlowParticles cyl={cyl} curve={exhaustCurve} peak={EXHAUST_PEAK} color="#8a8f96" count={30} size={0.045} hideWhenClosed />

        {/* x-ray layer: glass liner + tinted ports */}
        <mesh geometry={linerGeometry} position={[0, (DECK_Y + CRANK_TOP) / 2, 0]} material={glass} />
        <mesh geometry={portGeometry.intake} material={intakeTint} />
        <mesh geometry={portGeometry.exhaust} material={exhaustTint} />

        {/* exterior: intake runner + chrome exhaust header (cut by the mouse) */}
        <mesh geometry={pipeGeometry.runner} material={polishedAlu} castShadow />
        <mesh geometry={pipeGeometry.header} material={chrome} castShadow />
      </group>
    </group>
  )
}
