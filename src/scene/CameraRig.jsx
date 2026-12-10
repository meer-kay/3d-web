import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { engineState, useEngineStore } from '../store'
import { cutawayUniforms } from '../engine/cutaway'
import { crankForCyl1 } from '../engine/layout'
import { EXPLODE_LIFT } from '../engine/explode'
import { readScroll } from './scroll'
import { rig } from './pointer'
import { SHOTS, FIRST_STROKE_SHOT } from './shots'

const lerp = THREE.MathUtils.lerp
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b)
const v = (arr) => new THREE.Vector3(...arr)

const tgtA = new THREE.Vector3()
const tgtB = new THREE.Vector3()
const wantTarget = new THREE.Vector3()
const wantPos = new THREE.Vector3()
const right = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)
// Radius of a circle round the engine (on its stand) that must fit the screen
// width on portrait screens, assembled and taken apart.
const FIT_RADIUS = 5.4
const FIT_RADIUS_APART = 7.6

// Scroll position → camera move, casing reveal, and (in the stroke sections) crank angle.
export default function CameraRig() {
  const look = useRef(null)
  const reveal = useRef(0)

  useFrame(({ camera, size }, dt) => {
    dt = Math.min(dt, 0.05)
    const { index, frac } = readScroll()
    const a = SHOTS[index]
    const b = SHOTS[Math.min(index + 1, SHOTS.length - 1)]
    // Hold the shot for most of the section, then move to the next one.
    const f = smooth(0.6, 1, frac)

    tgtA.fromArray(a.target)
    tgtB.fromArray(b.target)
    wantTarget.lerpVectors(tgtA, tgtB, f)
    // Exploded view: scroll shot or the explore toggle. Pull back and look a little higher while apart.
    const { exploded } = useEngineStore.getState()
    const shotExplode = lerp(a.explode ?? 0, b.explode ?? 0, f)
    engineState.explodeTarget = Math.max(shotExplode, exploded || engineState.introHold ? 1 : 0)
    engineState.labels = shotExplode // labels belong to the scroll section, not the explore toggle
    const apart = engineState.explode
    wantTarget.y += apart * EXPLODE_LIFT * 0.6
    const dist = lerp(a.dist, b.dist, f) * (1 + 0.5 * apart * (1 - Math.max(a.explode ?? 0, b.explode ?? 0)))
    const az = lerp(a.az, b.az, f)
    const el = lerp(a.el, b.el, f)
    const aspect = size.width / size.height
    const shift = lerp(a.shift, b.shift, f) * THREE.MathUtils.clamp((aspect - 0.9) / 0.6, 0, 1)
    // Portrait screens (phones, tablets held upright): the desktop shots zoom
    // in on one side of the engine, which pushes the rest off a narrow screen.
    // Centre on the engine and back off until its whole width fits.
    const portrait = THREE.MathUtils.clamp((1.1 - aspect) / 0.2, 0, 1)
    const halfFovX = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect)
    const phoneFit = lerp(a.phoneFit ?? 1, b.phoneFit ?? 1, f)
    const fitDist = (lerp(FIT_RADIUS, FIT_RADIUS_APART, apart) * phoneFit) / Math.sin(halfFovX)
    const camDist = lerp(dist, Math.max(dist, fitDist), portrait)
    wantTarget.x *= 1 - portrait
    wantTarget.z *= 1 - portrait

    const offset = v([Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]).multiplyScalar(camDist)
    // ...and lift it into the top of the screen, clear of the text below (phoneY:
    // fraction of half the screen height).
    const phoneY = lerp(a.phoneY ?? 0.2, b.phoneY ?? 0.2, f)
    wantTarget.y -= portrait * phoneY * camDist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    // Look at a point to the left of the engine so the engine sits right of centre.
    right.crossVectors(UP, offset).normalize()
    wantTarget.addScaledVector(right, -shift)
    wantPos.copy(wantTarget).add(offset)

    const k = 1 - Math.exp(-dt * 4)
    if (!look.current) {
      look.current = wantTarget.clone()
      camera.position.copy(wantPos)
    }
    look.current.lerp(wantTarget, k)
    camera.position.lerp(wantPos, k)
    camera.lookAt(look.current)

    rig.spin = lerp(a.spin, b.spin, f)

    // Casing reveal: scroll shot, or forced by the X-ray toggle / "see inside" hover.
    const { xray, peek, scene, setScene } = useEngineStore.getState()
    const want = Math.max(lerp(a.reveal, b.reveal, smooth(0.35, 1, frac)), xray || peek ? 1 : 0)
    reveal.current += (want - reveal.current) * (1 - Math.exp(-dt * 2.5))
    cutawayUniforms.uReveal.value = reveal.current < 0.002 ? 0 : reveal.current
    // The mouse cut fades out as soon as you start scrolling away from a section,
    // and only fades in once the next section's shot takes over.
    const mouseF = b.mouse > a.mouse ? f : smooth(0.04, 0.3, frac)
    rig.mouse = lerp(a.mouse, b.mouse, mouseF) * (1 - reveal.current)

    // Stroke sections: the scrollbar *is* the crankshaft.
    const strokeShot = index - FIRST_STROKE_SHOT
    if (strokeShot >= 0 && strokeShot < 4) {
      engineState.drive = 'scroll'
      engineState.scrollTarget = crankForCyl1((strokeShot + frac) * 180)
    } else {
      engineState.drive = 'auto'
    }

    const current = frac > 0.6 ? Math.min(index + 1, SHOTS.length - 1) : index
    if (current !== scene) setScene(current)
  })

  return null
}
