// One camera "shot" per page section (same order as the <section data-shot> elements).
//   target: point the camera looks at
//   dist / az / el: camera distance, angle around (radians, 0 = front) and height angle
//   shift: slide the engine sideways on screen to make room for text (+ = engine moves right)
//   reveal: 0 = solid casing, 1 = casing fully burned away (x-ray)
//   mouse: how much the mouse cuts through and turns the engine
//   spin: whether you can drag it round
//   explode: 0 = assembled, 1 = exploded view (optional)
//   phoneY: on portrait screens, how far up to frame the engine, as a fraction
//           of half the screen height (default 0.2), to clear the text below
//   phoneFit: on portrait screens, extra room round the engine (default 1)
// The stroke shots look at cylinder 1 (front of the right bank, around x 1.5, y 2.8, z 2).
export const SHOTS = [
  { name: 'hero', target: [0, 2.35, 0], dist: 17, az: 0.62, el: 0.2, shift: 0, reveal: 0, mouse: 1, spin: 1 },
  { name: 'intro', phoneY: 0.6, phoneFit: 1.5, target: [0, 2.6, 0], dist: 15, az: -0.5, el: 0.28, shift: 2.4, reveal: 1, mouse: 0, spin: 0 },
  { name: 'intake', phoneY: 0.36, target: [0.9, 3.0, 1.2], dist: 9.5, az: 0.12, el: 0.18, shift: 1.8, reveal: 1, mouse: 0, spin: 0 },
  { name: 'compression', phoneY: 0.36, target: [1.1, 2.8, 1.2], dist: 9, az: 0.2, el: 0.12, shift: 1.8, reveal: 1, mouse: 0, spin: 0 },
  { name: 'power', phoneY: 0.36, target: [1.3, 3.0, 1.4], dist: 7.5, az: 0.3, el: 0.2, shift: 1.6, reveal: 1, mouse: 0, spin: 0 },
  { name: 'exhaust', phoneY: 0.36, target: [1.5, 2.6, 1.2], dist: 9, az: 0.45, el: 0.14, shift: 1.8, reveal: 1, mouse: 0, spin: 0 },
  { name: 'apart', phoneY: 0.4, target: [0, 3.4, 0], dist: 21, az: 0.75, el: 0.3, shift: 3.2, reveal: 0, mouse: 0, spin: 1, explode: 1 },
  { name: 'explore', phoneY: 0.3, target: [0, 2.6, 0], dist: 19, az: 0.62, el: 0.24, shift: 0, reveal: 0, mouse: 1, spin: 1 },
]

// Sections whose scroll position drives the crank (one stroke each)
export const FIRST_STROKE_SHOT = 2
