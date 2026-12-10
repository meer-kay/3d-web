import { Edges } from '@react-three/drei'
import { CRANK_Y, DECK_Y } from './kinematics'
import { BANKS, frameProps } from './layout'
import { shell } from './materials'
import Exploded from './Exploded'

const EDGE = '#4f7397'
const LENGTH = 5.0

// Glass outlines of the block, banks and heads: only seen where the solid
// exterior has been cut away.
function GlassBox({ size, position }) {
  return (
    <mesh position={position} material={shell}>
      <boxGeometry args={size} />
      <Edges color={EDGE} />
    </mesh>
  )
}

export default function Xray() {
  return (
    <group>
      <GlassBox size={[2.3, 1.4, LENGTH]} position={[0, CRANK_Y + 0.05, 0]} />
      {Object.values(BANKS).map((bank) => (
        <group key={bank.key} {...frameProps(bank, 0)}>
          <Exploded layer="heads" bank={bank.key} frame>
            <group position={[0, -CRANK_Y, 0]}>
              <GlassBox size={[1.75, 0.48, LENGTH]} position={[0, DECK_Y + 0.3, 0]} />
            </group>
          </Exploded>
        </group>
      ))}
    </group>
  )
}
