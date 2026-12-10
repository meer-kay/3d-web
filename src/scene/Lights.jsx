import { Environment } from '@react-three/drei'
import { isTouch } from '../device'

// Real studio HDRI (Poly Haven, CC0) for reflections on paint, chrome and metal,
// plus a shadow-casting key light and a cool rim light.
export default function Lights() {
  return (
    <>
      <Environment files="/hdri/studio.hdr" environmentIntensity={0.9} />
      <hemisphereLight args={['#dfe8ff', '#1a1410', 0.35]} />

      <directionalLight
        position={[6, 10, 6]}
        intensity={2.4}
        castShadow
        shadow-mapSize={isTouch ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={8}
        shadow-camera-bottom={-5}
        shadow-camera-near={1}
        shadow-camera-far={35}
      />
      <directionalLight position={[-8, 5, -6]} intensity={1.6} color="#7fb2ff" />
    </>
  )
}
