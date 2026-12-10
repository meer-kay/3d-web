import { EffectComposer, Bloom, ToneMapping, N8AO, SMAA } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { isTouch } from '../device'

// Ambient occlusion darkens creases and contact points (what makes it look
// solid). Bloom only picks up colours brighter than 1 (spark, flash, cut edges).
export default function Effects() {
  return (
    <EffectComposer multisampling={0}>
      <N8AO aoRadius={0.8} distanceFalloff={1} intensity={2.2} quality={isTouch ? 'performance' : 'medium'} halfRes />
      <Bloom mipmapBlur luminanceThreshold={2} luminanceSmoothing={0.3} intensity={1.1} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  )
}
