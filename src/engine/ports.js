import * as THREE from 'three'
import { DECK_Y } from './kinematics'
import { VALVE_X } from './belt'
import { BANKS, worldToFrame } from './layout'

// Port curves in a cylinder's frame (right-bank orientation; the left bank is
// a mirror image). Intake comes from the plenum in the valley, exhaust goes
// into the log manifold on the outside of each head. Keep in sync with
// blender/build_exterior.py, which models the pipes around these curves.
const v = (x, y) => new THREE.Vector3(x, y, 0)
const fromWorld = (x, y) => v(...worldToFrame(x, y, BANKS.right))

export const intakeCurve = new THREE.CatmullRomCurve3([
  fromWorld(0.85, 3.95), // inside the intake plenum
  v(-0.8, DECK_Y + 0.32),
  v(-VALVE_X - 0.1, DECK_Y + 0.18),
  v(-VALVE_X, DECK_Y + 0.02),
])

export const exhaustCurve = new THREE.CatmullRomCurve3([
  v(VALVE_X, DECK_Y + 0.02),
  v(VALVE_X + 0.08, DECK_Y + 0.18),
  v(0.75, DECK_Y + 0.38),
  v(1.3, DECK_Y + 0.36),
  v(1.62, DECK_Y + 0.16),
  v(1.72, DECK_Y + 0.02), // centre of the exhaust log
])

export const SPARK_POS = [0, DECK_Y - 0.06, -0.3]
