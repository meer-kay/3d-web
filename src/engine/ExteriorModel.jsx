import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { engineState } from '../store'
import { deg2rad } from './kinematics'
import { cutaway, casting } from './cutaway'

const URL = '/models/engine-exterior.glb'
const CRANK_PULLEY_R = 0.55 // harmonic balancer (Crankshaft.jsx)
const Z_AXIS = new THREE.Vector3(0, 0, 1)
const spin = new THREE.Quaternion()

// Everything outside the moving parts: block, heads, valve covers, intake,
// exhaust manifolds, oil pan, timing cover and the belt drive. Modelled in
// Blender (blender/build_exterior.py) in the same coordinates as the moving
// parts. Every material gets the mouse x-ray cut; cast parts also get the
// sand-cast surface texture.
export default function ExteriorModel() {
  const { scene } = useGLTF(URL)

  useEffect(() => {
    const done = new Map()
    scene.traverse((o) => {
      if (!o.isMesh) return
      o.castShadow = true
      o.receiveShadow = true
      const m = o.material
      if (!done.has(m)) {
        const next = cutaway(m.clone())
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

  useFrame(() => {
    const crank = deg2rad(engineState.angle)
    for (const p of pulleys) {
      spin.setFromAxisAngle(Z_AXIS, -crank * p.ratio) // crank turns clockwise from the front
      p.o.quaternion.multiplyQuaternions(spin, p.rest)
    }
  })

  return <primitive object={scene} />
}

useGLTF.preload(URL)
