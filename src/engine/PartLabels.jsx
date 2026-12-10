import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { engineState } from '../store'
import { layerOffset } from './explode'
import { PART_LABELS } from './labels'
import './PartLabels.css'

// Name tags that fade in once the engine is taken apart; hover one to read what
// the part does. They ride along with their part's layer and are drawn in
// #labels-layer (above the page text, so they can be hovered). Updated
// straight on the DOM each frame, no re-renders.
export default function PartLabels() {
  const groups = useRef([])
  const tags = useRef([])
  const offsets = useMemo(() => PART_LABELS.map((l) => layerOffset(l.layer, l.bank)), [])
  const pos = useMemo(() => new THREE.Vector3(), [])
  const portal = useMemo(() => ({ current: document.getElementById('labels-layer') }), [])

  useFrame(() => {
    const e = engineState.explode
    const show = THREE.MathUtils.smoothstep(e, 0.6, 0.9) * THREE.MathUtils.smoothstep(engineState.labels, 0.5, 0.9)
    const narrow = window.innerWidth < 700
    PART_LABELS.forEach((l, i) => {
      groups.current[i]?.position.copy(pos.fromArray(l.pos)).addScaledVector(offsets[i], e)
      const el = tags.current[i]
      if (el) {
        const shown = narrow && !l.key ? 0 : show
        el.style.opacity = shown.toFixed(3)
        el.style.visibility = shown > 0.01 ? 'visible' : 'hidden'
        el.style.pointerEvents = shown > 0.5 ? 'auto' : 'none'
      }
    })
  })

  return PART_LABELS.map((l, i) => (
    <group key={l.name} ref={(el) => (groups.current[i] = el)}>
      <Html portal={portal} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div className="part-label" ref={(el) => (tags.current[i] = el)}>
          <span className="part-label__dot" />
          <span className="part-label__line" />
          <span className="part-label__text">
            <b>{l.name}</b>
            <span>{l.text}</span>
          </span>
        </div>
      </Html>
    </group>
  ))
}
