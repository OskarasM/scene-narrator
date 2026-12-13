/**
 * The delivery yard: 24 vans, most of them moving.
 *
 * The original demo scene, and the shape the library was designed against.
 * Objects move all the time, so a static twin of the scene graph would be
 * wrong within a second, and there is real semantic structure to group by. It
 * is also small enough that a person can hold the whole thing in their head
 * while listening to it, which matters for a demo meant to be heard.
 */

import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, BufferAttribute, Color, InstancedMesh, Object3D } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { describe, type Descriptor } from 'scene-narrator'
import { useDescribe, useNarrator } from 'scene-narrator/react'
import { VAN_COUNT, YARD_EXTENT as YARD } from './meta'

interface VanState {
  id: number
  name: string
  x: number
  z: number
  vx: number
  vz: number
  parked: boolean
}

function makeVans(): VanState[] {
  // Fixed arithmetic rather than Math.random, so the demo looks the same every
  // load and a screen reader transcript taken from it can be reproduced.
  return Array.from({ length: VAN_COUNT }, (_, i) => ({
    id: i,
    name: `Van ${i + 1}`,
    x: ((i * 37) % (YARD * 2)) - YARD,
    z: ((i * 53) % (YARD * 2)) - YARD,
    vx: (((i * 13) % 7) - 3) * 0.6,
    vz: (((i * 29) % 7) - 3) * 0.6,
    parked: i % 5 === 0,
  }))
}

/**
 * A van that reads as a van at forty pixels wide: a load box, a lower cab, a
 * windscreen and wheels, merged into one geometry so the yard stays one draw
 * call. It faces +z, which is the axis the heading below rotates.
 *
 * The bodywork is white and takes its colour per instance; the glass and the
 * tyres are near black, so multiplying by any body colour leaves them alone.
 */
function makeVanGeometry() {
  const box = (
    size: [number, number, number],
    at: [number, number, number],
    shade: number,
  ) => {
    const geometry = new BoxGeometry(...size)
    geometry.translate(...at)
    const count = geometry.getAttribute('position').count
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(count * 3).fill(shade), 3))
    return geometry
  }
  return mergeGeometries([
    box([1.9, 1.75, 2.9], [0, 1.2, -0.55], 1),
    box([1.8, 1.15, 1.2], [0, 0.9, 1.45], 0.86),
    box([1.6, 0.55, 0.08], [0, 1.15, 2.06], 0.06),
    box([0.3, 0.6, 0.65], [-0.9, 0.3, 1.2], 0.05),
    box([0.3, 0.6, 0.65], [0.9, 0.3, 1.2], 0.05),
    box([0.3, 0.6, 0.65], [-0.9, 0.3, -1.3], 0.05),
    box([0.3, 0.6, 0.65], [0.9, 0.3, -1.3], 0.05),
  ])
}

const MOVING = new Color('#b8602a')
const PARKED = new Color('#d9c6a5')

/** One van. Each has its own Object3D so the narrator can read a real world
 *  position, and the visible geometry is a shared InstancedMesh, so 24 vans
 *  are one draw call. */
function Van({ van, carrier }: { van: VanState; carrier: Object3D }) {
  const ref = useRef<Object3D>(carrier)
  const descriptor: Descriptor = {
    label: van.name,
    role: 'van',
    state: () => (van.parked ? 'parked' : 'moving'),
    importance: van.id === 0 ? 'landmark' : 'normal',
  }
  useDescribe(ref, descriptor)

  // Described and placed once more, before the first frame can be drawn.
  //
  // useDescribe attaches its descriptor in an ordinary effect, which can run
  // after that frame. The narrator fixes its grid the first time it looks, so on
  // those loads it measured a scene with nothing in it, and the yard collapsed
  // into its four corners for as long as the page was open.
  useLayoutEffect(() => {
    carrier.position.set(van.x, 0, van.z)
    describe(carrier, descriptor)
  }, [])
  return null
}

/** Announces things the library cannot infer, which is the author's job by
 *  design. Nothing in the scene graph says a van has been dispatched. */
function Dispatches({ vans, running }: { vans: VanState[]; running: boolean }) {
  const narrator = useNarrator()
  const nextAt = useRef(12)

  useFrame((state) => {
    if (!running) return
    const t = state.clock.elapsedTime
    if (t < nextAt.current) return
    nextAt.current = t + 12
    const van = vans[Math.floor(t / 12) % vans.length]
    narrator.announce(`${van.name} has been dispatched`)
  })

  return null
}

export function Yard({ running }: { running: boolean }) {
  const vans = useMemo(makeVans, [])
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])

  // The Object3Ds the narrator reads. They are children of a group in the
  // scene, carry the descriptors, and are never rendered themselves.
  const carriers = useMemo(() => vans.map(() => new Object3D()), [vans])

  const geometry = useMemo(makeVanGeometry, [])

  // Parked and moving are told apart on screen as well as in the sentence, so a
  // sighted visitor can check "mostly parked" against what they see.
  useLayoutEffect(() => {
    const node = mesh.current
    if (!node) return
    vans.forEach((van, i) => node.setColorAt(i, van.parked ? PARKED : MOVING))
    if (node.instanceColor) node.instanceColor.needsUpdate = true
    return () => geometry.dispose()
  }, [vans, geometry])

  useFrame((_, delta) => {
    const step = running ? Math.min(delta, 1 / 30) : 0
    for (let i = 0; i < vans.length; i++) {
      const van = vans[i]
      if (!van.parked && step > 0) {
        van.x += van.vx * step
        van.z += van.vz * step
        if (van.x > YARD || van.x < -YARD) van.vx = -van.vx
        if (van.z > YARD || van.z < -YARD) van.vz = -van.vz
      }
      carriers[i].position.set(van.x, 0, van.z)
      dummy.position.set(van.x, 0, van.z)
      dummy.rotation.y = Math.atan2(van.vx, van.vz)
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(i, dummy.matrix)
    }
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <group>
        {carriers.map((carrier, i) => (
          <primitive key={vans[i].id} object={carrier}>
            <Van van={vans[i]} carrier={carrier} />
          </primitive>
        ))}
      </group>
      <instancedMesh ref={mesh} args={[geometry, undefined, VAN_COUNT]}>
        <meshLambertMaterial vertexColors />
      </instancedMesh>
      {/* Longer towards the camera, so the ground runs off the bottom of the frame. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 8]}>
        <planeGeometry args={[YARD * 2 + 8, YARD * 2 + 24]} />
        <meshLambertMaterial color="#e9ddc4" />
      </mesh>
      <Dispatches vans={vans} running={running} />
    </>
  )
}
