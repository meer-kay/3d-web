// Labels shown in the exploded view: what each part is and what it does.
// pos is where the label points on the assembled engine; layer/bank say which
// exploded-view layer it travels with (see explode.js). key: still shown on
// narrow screens, where there's only room for a few.
export const PART_LABELS = [
  { key: true, name: 'Intake manifold', text: 'Shares the incoming air between all 8 cylinders.', pos: [0, 4.75, -1.0], layer: 'intake' },
  { name: 'Throttle body', text: 'Opens with the gas pedal to let more air in.', pos: [0.3, 4.2, 2.5], layer: 'intake' },
  { name: 'Ignition coils', text: 'Turn 12 volts into ~40,000 to fire the spark plugs.', pos: [2.93, 4.13, 0.9], layer: 'covers', bank: 'right' },
  { key: true, name: 'Valve cover', text: 'Seals the oil in around the camshafts.', pos: [-2.79, 3.99, -1.0], layer: 'covers', bank: 'left' },
  { name: 'Cylinder head', text: 'Holds the valves, camshafts and spark plugs.', pos: [2.58, 2.51, -1.6], layer: 'heads', bank: 'right' },
  { name: 'Exhaust manifold', text: 'Collects the hot gases from four cylinders.', pos: [-2.96, 1.73, 0.6], layer: 'exhaust', bank: 'left' },
  { key: true, name: 'Engine block', text: 'The cast-iron core: cylinders, pistons and crankshaft.', pos: [1.62, 1.5, -0.8] },
  { key: true, name: 'Oil pan', text: 'Holds the oil that is pumped round to every moving part.', pos: [0.9, 0.25, -1.2], layer: 'pan' },
  { name: 'Alternator', text: 'Makes electricity and charges the battery.', pos: [1.75, 3.3, 3.25], layer: 'front' },
  { key: true, name: 'Water pump', text: 'Pushes coolant round so the engine does not overheat.', pos: [0, 3.35, 3.3], layer: 'front' },
  { name: 'Flywheel', text: 'A heavy disc that smooths the power pulses. The gearbox bolts on here.', pos: [0, 2.3, -3.6], layer: 'flywheel' },
  { name: 'Starter motor', text: 'Spins the flywheel to get the engine going.', pos: [-1.7, 1.05, -2.6] },
]
