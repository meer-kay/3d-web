import { Environment, Lightformer } from '@react-three/drei'

// Studio lighting: a soft fill, one shadow-casting key light, a cool rim light,
// and a procedural environment (no HDR download) for metal reflections.
export default function Lights() {
  return (
    <>
      <hemisphereLight args={['#dfe8ff', '#1a1410', 0.8]} />

      <directionalLight
        position={[6, 10, 6]}
        intensity={3}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={8}
        shadow-camera-bottom={-5}
        shadow-camera-near={1}
        shadow-camera-far={35}
      />

      <directionalLight position={[-8, 5, -6]} intensity={2} color="#7fb2ff" />
      <directionalLight position={[0, 3, 10]} intensity={0.8} />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={2} position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#ffd9a8" position={[6, 2, 2]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
        <Lightformer form="ring" intensity={1} color="#7fb2ff" position={[0, 3, -8]} scale={4} />
      </Environment>
    </>
  )
}
