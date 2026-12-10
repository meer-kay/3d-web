import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import Engine from '../engine/Engine'
import { ENGINE_CENTER, FLOOR_Y } from '../constants'
import { easedPointer, rig, drag } from './pointer'

const PIVOT = new THREE.Vector3(...ENGINE_CENTER)

// The engine on its stand. Turns toward the cursor, and can be dragged
// round 360° with momentum.
export default function Stage() {
  const outer = useRef()
  const inner = useRef()
  const spin = useRef({ y: 0, x: 0, vy: 0, vx: 0 })

  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05)
    const s = spin.current

    if (drag.active && rig.spin > 0.5) {
      s.vy = drag.dx * 0.006 // radians per pixel dragged this frame
      s.vx = drag.dy * 0.003
    }
    drag.dx = 0
    drag.dy = 0

    s.y += s.vy
    s.x = THREE.MathUtils.clamp(s.x + s.vx, -0.35, 0.5)
    const friction = drag.active ? 0.6 : 0.94
    s.vy *= friction
    s.vx *= friction
    // Outside the drag sections, ease back to the shot's own angle.
    if (rig.spin < 0.5) {
      const k = 1 - Math.exp(-dt * 3)
      s.y -= (Math.atan2(Math.sin(s.y), Math.cos(s.y))) * k
      s.x -= s.x * k
    }

    outer.current.position.copy(PIVOT)
    inner.current.position.copy(PIVOT).negate()

    const k = 1 - Math.exp(-dt * 3)
    const followY = (easedPointer.x - 0.5) * 0.6 * rig.mouse
    const followX = -(easedPointer.y - 0.5) * 0.2 * rig.mouse
    outer.current.rotation.y += (s.y + followY - outer.current.rotation.y) * k
    outer.current.rotation.x += (s.x + followX - outer.current.rotation.x) * k
  })

  return (
    <group ref={outer}>
      <group ref={inner}>
        <Engine />
        <ContactShadows position={[0, FLOOR_Y + 0.001, 0]} scale={18} blur={2.8} far={5} opacity={0.8} resolution={512} color="#000000" />
      </group>
    </group>
  )
}
