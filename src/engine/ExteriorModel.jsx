import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { engineState } from '../store'
import { deg2rad } from './kinematics'
import { cutaway, casting } from './cutaway'
import { layerOffset } from './explode'

const URL = '/models/engine-exterior.glb'
const DRACO = '/draco/' // three's Draco decoder, copied from node_modules/three/examples/jsm/libs/draco/gltf
const CRANK_PULLEY_R = 0.55 // harmonic balancer (Crankshaft.jsx)
const Z_AXIS = new THREE.Vector3(0, 0, 1)
const spin = new THREE.Quaternion()

// Everything outside the moving parts: block, heads, valve covers, intake,
// exhaust manifolds, oil pan, timing cover and the belt drive. Modelled in
// Blender (blender/build_exterior.py) in the same coordinates as the moving
// parts. Every material gets the mouse x-ray cut; cast parts also get the
// sand-cast surface texture. Baked shading (crevice shadows + dust) comes in
// as vertex colours. Each top-level part is tagged with its exploded-view layer.
export default function ExteriorModel() {
  const { scene } = useGLTF(URL, DRACO)

  useEffect(() => {
    const done = new Map()
    scene.traverse((o) => {
      if (!o.isMesh) return
      o.castShadow = true
      o.receiveShadow = true
      const m = o.material
      if (!done.has(m)) {
        // The stand isn't part of the engine: no x-ray cut, no casting texture
        if (m.name === 'stand') {
          done.set(m, m.clone())
          o.material = done.get(m)
          return
        }
        const next = cutaway(m.clone())
        next.vertexColors = Boolean(o.geometry.attributes.color)
        if (/cast_/.test(m.name)) {
          next.roughnessMap = casting
          next.bumpMap = casting
          next.bumpScale = 0.5
        }
        done.set(m, next)
      }
      o.material = done.get(m)
    })
  }, [scene])

  // Pulleys turn with the belt: smaller pulleys faster, the tensioner (driven
  // by the back of the belt) the other way.
  const pulleys = useMemo(() => {
    const list = []
    scene.traverse((o) => {
      if (o.userData.radius) list.push({ o, rest: o.quaternion.clone(), ratio: (CRANK_PULLEY_R / o.userData.radius) * (o.userData.wrap ?? 1) })
    })
    return list
  }, [scene])

  // Exploded view: each tagged part slides along its layer's offset.
  const layers = useMemo(
    () =>
      scene.children
        .filter((o) => o.userData.layer)
        .map((o) => ({ o, rest: o.position.clone(), offset: layerOffset(o.userData.layer, o.userData.bank) })),
    [scene],
  )

  useFrame(() => {
    const e = engineState.explode
    for (const l of layers) l.o.position.copy(l.rest).addScaledVector(l.offset, e)

    const crank = deg2rad(engineState.angle)
    for (const p of pulleys) {
      spin.setFromAxisAngle(Z_AXIS, -crank * p.ratio) // crank turns clockwise from the front
      p.o.quaternion.multiplyQuaternions(spin, p.rest)
    }
  })

  return <primitive object={scene} />
}

useGLTF.preload(URL, DRACO)
