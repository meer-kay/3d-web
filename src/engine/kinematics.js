// All engine geometry and motion is derived from one number: the crank angle.

export const deg2rad = (d) => (d * Math.PI) / 180
export const mod = (a, n) => ((a % n) + n) % n

// ---- Geometry (scene units) ----
export const CRANK_Y = 1.2 // height of the crankshaft axis
export const CRANK_R = 0.45 // crank throw (half the stroke)
export const ROD_L = 1.5 // connecting rod length, centre to centre
export const PIN_TO_CROWN = 0.35 // wrist pin to top of piston
export const CLEARANCE = 0.15 // gap between piston crown at TDC and the head
export const BORE_R = 0.55
export const PISTON_R = 0.53
export const DECK_Y = CRANK_Y + CRANK_R + ROD_L + PIN_TO_CROWN + CLEARANCE // underside of head

// ---- Valve timing (crank degrees in the 0–720 cycle) ----
// 0 = TDC at start of intake. Intake 0–180, compression 180–360, power 360–540, exhaust 540–720.
export const INTAKE_PEAK = 110
export const EXHAUST_PEAK = 610
export const VALVE_DURATION_HALF = 120 // valve is open for 240 crank degrees
export const VALVE_LIFT = 0.14
export const SPARK_ANGLE = 350 // fires just before TDC

// Crank-slider: height of the wrist pin above the floor.
export function pistonPinY(theta) {
  const s = CRANK_R * Math.sin(theta)
  return CRANK_Y + CRANK_R * Math.cos(theta) + Math.sqrt(ROD_L * ROD_L - s * s)
}

export function crankPin(theta) {
  return { x: CRANK_R * Math.sin(theta), y: CRANK_Y + CRANK_R * Math.cos(theta) }
}

// Smooth bump: 1 at the centre, 0 at ±half. Shared by cam profile and valve lift
// so the cam you see always matches the valve motion.
export function liftProfile(d, half) {
  if (Math.abs(d) >= half) return 0
  const c = Math.cos((Math.PI / 2) * (d / half))
  return c * c
}

export function valveLift(deg, peak) {
  const d = mod(deg - peak + 360, 720) - 360
  return VALVE_LIFT * liftProfile(d, VALVE_DURATION_HALF)
}

export const strokeIndex = (deg) => Math.floor(mod(deg, 720) / 180)

export const STROKES = [
  {
    name: 'Intake',
    color: '#4aa8ff',
    desc: 'The piston moves down and the intake valve opens. Fresh air–fuel mixture is drawn into the cylinder.',
    facts: [['Intake valve', 'Open'], ['Exhaust valve', 'Closed'], ['Piston', 'Moving down']],
  },
  {
    name: 'Compression',
    color: '#ffc24a',
    desc: 'Both valves close. The piston moves up and squeezes the mixture into a tiny space, making it far more explosive.',
    facts: [['Intake valve', 'Closed'], ['Exhaust valve', 'Closed'], ['Piston', 'Moving up']],
  },
  {
    name: 'Power',
    color: '#ff6a2a',
    desc: 'The spark plug fires. The burning mixture expands and forces the piston down. This is the only stroke that makes power.',
    facts: [['Spark plug', 'Fires'], ['Valves', 'Both closed'], ['Piston', 'Forced down']],
  },
  {
    name: 'Exhaust',
    color: '#9aa3ad',
    desc: 'The exhaust valve opens. The piston moves up and pushes the burnt gases out of the cylinder.',
    facts: [['Intake valve', 'Closed'], ['Exhaust valve', 'Open'], ['Piston', 'Moving up']],
  },
]
