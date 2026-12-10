import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Environment } from '@react-three/drei'

function TestPiston() {
  const ref = useRef()
  useFrame((state) => {
    ref.current.position.y = Math.sin(state.clock.elapsedTime * 3) * 0.5
  })
  return (
    <mesh ref={ref}>
      <cylinderGeometry args={[1, 1, 1.2, 48]} />
      <meshStandardMaterial color="#c0c4c8" metalness={1} roughness={0.25} />
    </mesh>
  )
}

export default function App() {
  return (
    <Canvas camera={{ position: [3, 2, 4], fov: 45 }}>
      <Environment preset="warehouse" />
      <TestPiston />
      <OrbitControls />
    </Canvas>
  )
}
