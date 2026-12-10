import * as THREE from 'three'

// Raw pointer position in 0–1 screen space (y up, like gl_FragCoord).
export const pointer = {
  x: 0.5,
  y: 0.5,
  lastMove: -Infinity, // performance.now() of the last real mouse move
  inside: false,
}

// Shared between the camera rig and the mask: how strongly the mouse
// cuts the casing / turns the engine right now (0–1).
export const rig = { mouse: 1 }

// Smoothed pointer, updated by <PointerMask /> every frame.
export const easedPointer = new THREE.Vector2(0.5, 0.5)

if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return // touch: let the idle wander do the work
    pointer.x = e.clientX / window.innerWidth
    pointer.y = 1 - e.clientY / window.innerHeight
    pointer.lastMove = performance.now()
    pointer.inside = true
  })
  document.documentElement.addEventListener('pointerleave', () => (pointer.inside = false))
}
