import * as THREE from 'three'

// Raw pointer position in 0–1 screen space (y up, like gl_FragCoord).
export const pointer = {
  x: 0.5,
  y: 0.5,
  lastMove: -Infinity, // performance.now() of the last real mouse move
  inside: false,
}

// Drag-to-spin: pixels dragged since last frame, consumed by <Stage />.
export const drag = { active: false, dx: 0, dy: 0 }

// Values the camera rig writes each frame and the scene reads.
export const rig = {
  mouse: 1, // how strongly the mouse cuts / turns things (0–1)
  spin: 1, // whether drag-to-spin is allowed right now (0–1)
}

// Smoothed pointer, updated by <PointerMask /> every frame.
export const easedPointer = new THREE.Vector2(0.5, 0.5)

const isUI = (el) => el instanceof Element && el.closest('a, button, input, label, .hud, .part-label')

if (typeof window !== 'undefined') {
  let lastX = 0
  let lastY = 0
  window.addEventListener('pointermove', (e) => {
    if (drag.active) {
      drag.dx += e.clientX - lastX
      drag.dy += e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY
    }
    // Touch: the finger steers the cut only while it's down; otherwise the idle wander does
    if (e.pointerType === 'touch' && !drag.active) return
    pointer.x = e.clientX / window.innerWidth
    pointer.y = 1 - e.clientY / window.innerHeight
    pointer.lastMove = performance.now()
    pointer.inside = true
  })
  window.addEventListener('pointerdown', (e) => {
    if (isUI(e.target) || e.button !== 0) return
    drag.active = true
    if (e.pointerType === 'touch') {
      pointer.x = e.clientX / window.innerWidth
      pointer.y = 1 - e.clientY / window.innerHeight
      pointer.lastMove = performance.now()
    }
    lastX = e.clientX
    lastY = e.clientY
    document.documentElement.classList.add('is-dragging')
  })
  const end = () => {
    drag.active = false
    document.documentElement.classList.remove('is-dragging')
  }
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
  document.documentElement.addEventListener('pointerleave', () => (pointer.inside = false))
}
