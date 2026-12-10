import { CRANK_Y, deg2rad, mod } from './kinematics'
import { CAM_X, CAM_Y, CRANK_PULLEY_R, CAM_PULLEY_R, sortCCW } from './belt'

// ---------------------------------------------------------------------------
// V8 layout: two banks of four cylinders at 90°, cross-plane crankshaft,
// firing order 1-8-7-2-6-5-4-3 (Chevy LS). Odd cylinders on the right bank,
// even on the left, cylinder 1 at the front.
//
// Every cylinder is drawn in its own "frame": the single-cylinder parts we
// already have, rotated 45° about the crank axis (and mirrored for the left
// bank so intake ports face the valley on both sides).
// ---------------------------------------------------------------------------

export const BANK_ANGLE = 45
export const SLICE_Z = [1.875, 0.625, -0.625, -1.875] // front → back
export const THROWS = [0, 90, 270, 180] // crank pin angle for each slice
export const BANK_OFFSET = 0.15 // the two rods on a pin sit side by side
export const FIRING_ORDER = [1, 8, 7, 2, 6, 5, 4, 3]
export const FRONT_Z = 2.75
export const CHAIN_Z = -2.75

export const BANKS = {
  right: { key: 'right', beta: -BANK_ANGLE, mirror: 1, z: BANK_OFFSET },
  left: { key: 'left', beta: BANK_ANGLE, mirror: -1, z: -BANK_OFFSET },
}

// Props for the outer <group> of a bank/cylinder frame (pivot is the crank axis).
export const frameProps = (bank, z = 0) => ({
  position: [0, CRANK_Y, z],
  rotation: [0, 0, deg2rad(bank.beta)],
  scale: [bank.mirror, 1, 1],
})

export const CYLINDERS = SLICE_Z.flatMap((z, slice) =>
  ['right', 'left'].map((key) => {
    const bank = BANKS[key]
    const num = slice * 2 + (key === 'right' ? 1 : 2)
    return {
      num,
      slice,
      bank,
      z: z + bank.z,
      throw: THROWS[slice],
      fire: 45 + 90 * FIRING_ORDER.indexOf(num), // crank angle of this cylinder's power TDC
    }
  }),
)
export const CYL1 = CYLINDERS[0]

// Crank angle as seen inside a cylinder's frame: 0 = piston at top dead centre.
export const cylCrank = (theta, cyl) => cyl.bank.mirror * (theta + cyl.throw + cyl.bank.beta)

// Where this cylinder is in its own 4-stroke cycle (0–720, 360 = firing TDC).
export const cylCycle = (theta, cyl) => mod(theta - cyl.fire + 360, 720)

// Crank angle that puts cylinder 1 at a given point of its cycle.
export const crankForCyl1 = (cycle) => mod(cycle + CYL1.fire - 360, 720)

// Frame <-> world (x, y only; frames only rotate about z)
export function frameToWorld(x, y, bank) {
  const a = deg2rad(bank.beta)
  const lx = x * bank.mirror
  const ly = y - CRANK_Y
  return [lx * Math.cos(a) - ly * Math.sin(a), lx * Math.sin(a) + ly * Math.cos(a) + CRANK_Y]
}

export function worldToFrame(x, y, bank) {
  const a = -deg2rad(bank.beta)
  const wy = y - CRANK_Y
  const lx = x * Math.cos(a) - wy * Math.sin(a)
  const ly = x * Math.sin(a) + wy * Math.cos(a)
  return [lx * bank.mirror, ly + CRANK_Y]
}

// Timing chain: crank sprocket + the four cam sprockets, in world space.
const cams = Object.values(BANKS).flatMap((bank) =>
  [-CAM_X, CAM_X].map((x) => {
    const [wx, wy] = frameToWorld(x, CAM_Y, bank)
    return { x: wx, y: wy, r: CAM_PULLEY_R }
  }),
)
export const CHAIN_SPROCKETS = sortCCW([{ x: 0, y: CRANK_Y, r: CRANK_PULLEY_R }, ...cams])
