import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import Lights from './Lights'
import Effects from './Effects'
import CameraRig from './CameraRig'
import PointerMask from './PointerMask'
import Engine from '../engine/Engine'

// Fixed full-screen canvas behind the page. No orbit controls: the camera is
// driven by scroll, the engine by the mouse.
export default function Experience() {
  return (
    <div className="canvas-wrap">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [9, 5, 14], fov: 35, near: 0.1, far: 120 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#0c0e11']} />

        <PointerMask />
        <CameraRig />

        <Suspense fallback={null}>
          <Lights />
          <Engine />
          <ContactShadows position={[0, 0.001, 0]} scale={18} blur={2.8} far={5} opacity={0.8} resolution={512} color="#000000" />
          <Effects />
        </Suspense>
      </Canvas>
    </div>
  )
}
