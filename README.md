# How an Engine Works — Interactive 3D

An interactive 3D website that explains how a 4-stroke internal combustion engine works:
Intake → Compression → Power → Exhaust.

## Stack
- Vite + React
- Three.js via @react-three/fiber + @react-three/drei
- @react-three/postprocessing (bloom)
- GSAP ScrollTrigger (scroll-driven camera)
- Zustand (state)

## Run locally
```bash
npm install
npm run dev
```

## Roadmap
- [x] Scaffold Vite + React, install packages
- [x] Base scene (canvas, lights, controls)
- [x] Engine parts + crank/piston kinematics
- [x] Valves + camshaft timing
- [x] Effects: spark, combustion, intake/exhaust particles
- [ ] Scroll story + camera moves
- [ ] UI controls: RPM, pause, cutaway, explode, part info
- [ ] Polish + deploy
