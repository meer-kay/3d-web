import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { cutawayUniforms, TRAIL } from '../engine/cutaway'
import { pointer, rig, easedPointer as eased } from './pointer'
import { isTouch } from '../device'

const prev = new THREE.Vector2(0.5, 0.5)
const size = new THREE.Vector2()
let pace = 0
let radius = 0

// Feeds the cutaway shader: an eased mouse position, a size that grows with
// mouse speed, and a short trail. With no mouse (touch, or idle) the reveal
// wanders slowly over the engine by itself.
export default function PointerMask() {
  useFrame((state, dt) => {
    dt = Math.min(dt, 0.05)
    const t = state.clock.elapsedTime
    const u = cutawayUniforms

    state.gl.getDrawingBufferSize(size)
    u.uRes.value.copy(size)
    u.uTime.value = t

    const idle = !pointer.inside || performance.now() - pointer.lastMove > 3500
    const tx = idle ? 0.5 + Math.sin(t * 0.45) * 0.12 + Math.sin(t * 1.1) * 0.03 : pointer.x
    const ty = idle ? 0.55 + Math.sin(t * 0.6 + 1) * 0.16 : pointer.y

    prev.copy(eased)
    eased.lerp({ x: tx, y: ty }, 1 - Math.exp(-dt * 9))
    const speed = eased.distanceTo(prev) / dt
    pace += (Math.min(speed, 2) - pace) * (1 - Math.exp(-dt * 5))

    // Smaller on touch screens: on a narrow phone the blob would swallow the engine.
    const target = (0.1 + pace * 0.1) * rig.mouse * (isTouch ? 0.55 : 1)
    radius += (target - radius) * (1 - Math.exp(-dt * 6))

    const trail = u.uTrail.value
    for (let i = TRAIL - 1; i > 0; i--) {
      trail[i].copy(trail[i - 1])
      trail[i].z *= 0.9
    }
    trail[0].set(eased.x, eased.y, radius)
  })
  return null
}
