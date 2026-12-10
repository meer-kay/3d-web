import * as THREE from 'three'
import { BANKS } from './layout'
import { deg2rad } from './kinematics'

// Exploded view: how far each layer of the engine moves when fully taken
// apart (engineState.explode = 1). Layer names match the tags written by
// blender/build_exterior.py.
//   world: offset in engine space
//   frame: offset in a bank's cylinder frame (x = outward, y = up the bore)
const LAYERS = {
  intake: { world: [0, 3.6, 0] },
  covers: { frame: [0, 3.2] },
  heads: { frame: [0, 1.6] },
  exhaust: { frame: [1.9, 1.6] },
  pan: { world: [0, -1.7, 0] },
  front: { world: [0, 0, 2.6] },
  rear: { world: [0, 0, -2.0] },
  flywheel: { world: [0, 0, -3.6] },
}

// The whole engine rises off its stand while it comes apart so the oil pan
// clears the stand.
export const EXPLODE_LIFT = 1.5
// ...and the stand cancels the lift, so it stays on the floor.
LAYERS.stand = { world: [0, -EXPLODE_LIFT, 0] }

// Offset for one layer at full explode. frameSpace = the caller sits inside a
// bank's cylinder frame (rotated and mirrored), so return it in that space.
export function layerOffset(layer, bankKey, frameSpace = false, out = new THREE.Vector3()) {
  const def = LAYERS[layer]
  if (!def) return out.set(0, 0, 0)
  const bank = BANKS[bankKey] ?? BANKS.right
  const b = deg2rad(bank.beta)
  if (def.frame) {
    const [fx, fy] = def.frame
    if (frameSpace) return out.set(fx, fy, 0)
    const x = fx * bank.mirror
    return out.set(x * Math.cos(b) - fy * Math.sin(b), x * Math.sin(b) + fy * Math.cos(b), 0)
  }
  const [wx, wy, wz] = def.world
  if (!frameSpace) return out.set(wx, wy, wz)
  const lx = wx * Math.cos(-b) - wy * Math.sin(-b)
  const ly = wx * Math.sin(-b) + wy * Math.cos(-b)
  return out.set(lx * bank.mirror, ly, wz)
}
