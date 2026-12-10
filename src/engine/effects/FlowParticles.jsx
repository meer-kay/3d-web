import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { engineState } from '../../store'
import { VALVE_LIFT, valveLift } from '../kinematics'
import { cylCycle } from '../layout'

const dummy = new THREE.Object3D()
const point = new THREE.Vector3()

const makeParticles = (count) =>
  Array.from({ length: count }, () => ({
    t: Math.random(),
    offset: new THREE.Vector3().randomDirection().multiplyScalar(Math.random() * 0.1),
    scale: 0.6 + Math.random() * 0.8,
  }))

// Gas puffs travelling along a port. They only move while the valve is open,
// and faster the more it's open, so they stop dead when it shuts.
// hideWhenClosed: exhaust puffs vanish once the valve shuts instead of hanging in the pipe.
export default function FlowParticles({ cyl, curve, peak, color, count = 24, speed = 0.01, size = 0.035, hideWhenClosed = false }) {
  const mesh = useRef()
  const particles = useRef(null) // created on the first frame, then mutated in place

  useFrame(() => {
    if (!particles.current || particles.current.length !== count) particles.current = makeParticles(count)
    const open = valveLift(cylCycle(engineState.angle, cyl), peak) / VALVE_LIFT // 0..1
    const vis = hideWhenClosed ? Math.min(1, open * 4) : 1
    const step = engineState.delta * speed * open

    particles.current.forEach((p, i) => {
      p.t += step
      p.t -= Math.floor(p.t) // wrap into 0–1 (also handles big jumps and scrolling backwards)
      curve.getPointAt(p.t, point).add(p.offset)
      const fade = Math.min(1, p.t * 8, (1 - p.t) * 8) // shrink at both ends
      dummy.position.copy(point)
      dummy.scale.setScalar(p.scale * fade * vis)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[size, 8, 8]} />
      <meshBasicMaterial color={color} transparent opacity={0.75} depthWrite={false} />
    </instancedMesh>
  )
}
