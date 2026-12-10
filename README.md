# How an Engine Works: an interactive V8

A scroll-driven 3D website that explains how a V8 engine works. Hover to cut
through the casing, scroll to turn the crankshaft through the four strokes,
take the engine apart, and turn on the sound to hear it fire in order
(1-8-7-2-6-5-4-3).

## Stack
- Vite + React
- Three.js via @react-three/fiber + @react-three/drei
- @react-three/postprocessing (ambient occlusion, bloom, tone mapping)
- Lenis (smooth scroll), Zustand (state)
- Blender (scripted) for the engine's outside, Web Audio for the sound

## Run locally
```bash
npm install
npm run dev
```

## How it's put together
- **Moving parts** are driven by the kinematics in `src/engine/kinematics.js`
  and `layout.js`. Pistons, rods and crank webs are modelled by
  `blender/build_internals.py`; valves, cams and the chain are built in code.
- **The outside** (block, heads, covers, intake, exhaust, belt drive, rear
  cover, flywheel) is modelled by `blender/build_exterior.py` and loaded from
  `public/models/engine-exterior.glb`. Parts are tagged with their
  exploded-view layer; crevice shading and dust are baked into vertex colours.
- **Sound** is synthesised in `src/audio/engineSound.js`: one pulse per
  firing, triggered by the real firing events.

### Rebuild the engine models
Needs Blender 4.2+ (`brew install --cask blender`). The outside (with the
stand) takes about 30 seconds, the moving parts a few:
```bash
blender --background --factory-startup --python blender/build_exterior.py -- \
  public/models/engine-exterior.glb [preview.png]
blender --background --factory-startup --python blender/build_internals.py -- \
  public/models/engine-internals.glb [preview.png]
```
The engine dimensions in the script must match `src/engine/kinematics.js`
and `layout.js`, and the exploded-view directions must match
`src/engine/explode.js`.

## Deploy
It's a static site, so any static host works. Vercel picks up the Vite build
automatically: import the GitHub repo at vercel.com/new and deploy. Every push
to `main` then redeploys. After the first deploy, put the full site URL into
the `og:image` / `twitter:image` tags in `index.html` so link previews show
the image.

## Credits
- Studio HDRI: [Poly Haven](https://polyhaven.com) (CC0)
- Draco decoder: from three.js (`node_modules/three/examples/jsm/libs/draco`)
