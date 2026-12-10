import { useGLTF } from '@react-three/drei'

// Piston, connecting rod and crank web, modelled in Blender
// (blender/build_internals.py) in the same local frames the code moves them in.
export const INTERNALS_URL = '/models/engine-internals.glb'
const DRACO = '/draco/'

export function useInternals() {
  return useGLTF(INTERNALS_URL, DRACO).nodes
}

useGLTF.preload(INTERNALS_URL, DRACO)
