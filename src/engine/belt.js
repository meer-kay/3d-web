import * as THREE from 'three'
import { DECK_Y, deg2rad } from './kinematics'

// Valvetrain geometry inside one cylinder's frame. The valves lean outward by
// VALVE_TILT so the two cams above them have room.
export const VALVE_TILT = deg2rad(15)
export const VALVE_X = 0.25 // seat offset from the bore centre
export const CAM_DIST = 1.2 // seat → cam axis, along the valve stem
export const CRANK_PULLEY_R = 0.22
export const CAM_PULLEY_R = CRANK_PULLEY_R * 2 // cams turn at half crank speed

// Cam axis position in the cylinder frame (exhaust side = +x, intake side = -x)
export const CAM_X = VALVE_X + CAM_DIST * Math.sin(VALVE_TILT)
export const CAM_Y = DECK_Y + CAM_DIST * Math.cos(VALVE_TILT)

// Path around the outside of several circles (a belt or chain wrapped round
// pulleys), circles listed counter-clockwise. Returns THREE.Vector3s at depth z.
export function beltPath(circles, offset = 0, z = 0, arcSteps = 24) {
  const n = circles.length
  const leave = []
  for (let i = 0; i < n; i++) {
    const a = circles[i]
    const b = circles[(i + 1) % n]
    const ra = a.r + offset
    const rb = b.r + offset
    const L = Math.hypot(b.x - a.x, b.y - a.y)
    leave.push(Math.atan2(b.y - a.y, b.x - a.x) - Math.acos((ra - rb) / L)) // outward normal, right side
  }

  const pts = []
  for (let i = 0; i < n; i++) {
    const c = circles[i]
    const r = c.r + offset
    const start = leave[(i - 1 + n) % n]
    let end = leave[i]
    while (end < start) end += Math.PI * 2
    for (let k = 0; k <= arcSteps; k++) {
      const a = start + ((end - start) * k) / arcSteps
      pts.push(new THREE.Vector3(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, z))
    }
  }
  return pts
}

// Sort circles counter-clockwise around their centroid (what beltPath expects).
export function sortCCW(circles) {
  const cx = circles.reduce((s, c) => s + c.x, 0) / circles.length
  const cy = circles.reduce((s, c) => s + c.y, 0) / circles.length
  return [...circles].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx))
}
