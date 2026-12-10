import * as THREE from 'three'

// Shared materials, created once and reused by every part.
export const steel = new THREE.MeshStandardMaterial({ color: '#c9cdd3', metalness: 1, roughness: 0.22 })
export const darkSteel = new THREE.MeshStandardMaterial({ color: '#6b7178', metalness: 1, roughness: 0.35 })
export const forged = new THREE.MeshStandardMaterial({ color: '#8d939b', metalness: 0.9, roughness: 0.4 })
export const brass = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 1, roughness: 0.3 })
export const ceramic = new THREE.MeshStandardMaterial({ color: '#eeeeea', metalness: 0, roughness: 0.35 })
export const rubber = new THREE.MeshStandardMaterial({ color: '#1c1e21', metalness: 0, roughness: 0.8 })
export const springSteel = new THREE.MeshStandardMaterial({ color: '#9aa7b5', metalness: 0.8, roughness: 0.3 })
export const timingRed = new THREE.MeshStandardMaterial({ color: '#ff4a2a', emissive: '#ff4a2a', emissiveIntensity: 0.6 })

// Transparent "blueprint glass" for the outer casing so the internals stay visible.
export const shell = new THREE.MeshPhysicalMaterial({
  color: '#9db4cc',
  metalness: 0,
  roughness: 0.2,
  transparent: true,
  opacity: 0.07,
  depthWrite: false,
  side: THREE.DoubleSide,
})

export const glass = new THREE.MeshPhysicalMaterial({
  color: '#b8d4ff',
  metalness: 0,
  roughness: 0.05,
  transparent: true,
  opacity: 0.12,
  depthWrite: false,
  side: THREE.DoubleSide,
})

export const intakeTint = new THREE.MeshStandardMaterial({
  color: '#4aa8ff',
  transparent: true,
  opacity: 0.14,
  depthWrite: false,
  side: THREE.DoubleSide,
})

export const exhaustTint = new THREE.MeshStandardMaterial({
  color: '#ff7a4a',
  transparent: true,
  opacity: 0.14,
  depthWrite: false,
  side: THREE.DoubleSide,
})
