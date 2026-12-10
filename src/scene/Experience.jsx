import { cutawayUniforms } from '../engine/cutaway'
import { engineState } from '../store'
import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import Lights from './Lights'
import Effects from './Effects'
import CameraRig from './CameraRig'
import PointerMask from './PointerMask'
import Stage from './Stage'
import { isTouch } from '../device'

// Fixed full-screen canvas behind the page. No orbit controls: the camera is
// driven by scroll, the engine by the mouse.
export default function Experience() {
  return (
    <div className="canvas-wrap">
      <Canvas
        shadows
        dpr={isTouch ? [1, 1.5] : [1, 2]}
        camera={{ position: [9, 5, 14], fov: 35, near: 0.1, far: 150 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        onCreated={({ scene, camera, raycaster }) => {
          if (import.meta.env.DEV) Object.assign(window, { __scene: scene, __camera: camera, __raycaster: raycaster, __cutaway: cutawayUniforms, __engine: engineState }) // handy for debugging in the console
        }}
      >
        <color attach="background" args={['#0c0e11']} />

        <PointerMask />
        <CameraRig />

        <Suspense fallback={null}>
          <Lights />
          <Stage />
          <Effects />
        </Suspense>
      </Canvas>
    </div>
  )
}
