/**
 * Lights the patch of ground the current sentence is about.
 *
 * "7 vans, mostly moving, in the south-west of the scene" is only convincing
 * to somebody who can see the yard if they can tell where the south-west is.
 * This marks it, so the words can be checked against the picture by counting.
 *
 * The grid is the library's own: boundsOf is the function the narrator calls.
 * It is called here on the same frames the narrator looks, until it finds the
 * objects spread out, which is when the narrator fixes its grid too. So the
 * patch and the grouping agree to within one frame of movement.
 */

import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BufferGeometry, Float32BufferAttribute, Group, Vector3 } from 'three'
import { boundsOf, type Member, type Narrator } from 'scene-narrator'
import { useNarrator } from 'scene-narrator/react'

type Bounds = ReturnType<typeof boundsOf>

export function AreaHighlight({ regionId, target }: { regionId: string | null; target: number }) {
  const narrator = useNarrator()
  const scene = useThree((state) => state.scene)
  const group = useRef<Group>(null)
  const measured = useRef<{ narrator: Narrator; evaluations: number; bounds: Bounds } | null>(null)
  const divisions = Math.ceil(Math.sqrt(target))

  const outline = useMemo(() => {
    const geometry = new BufferGeometry()
    const h = 0.5
    geometry.setAttribute(
      'position',
      new Float32BufferAttribute([-h, 0, -h, h, 0, -h, h, 0, h, -h, 0, h], 3),
    )
    return geometry
  }, [])

  useFrame(() => {
    const node = group.current
    if (!node) return

    const { evaluations } = narrator.stats()
    if (evaluations === 0) return
    const last = measured.current
    const settled = last?.narrator === narrator && last.bounds.max.x > last.bounds.min.x
    if (!settled && (last?.narrator !== narrator || last.evaluations !== evaluations)) {
      const members: Member[] = []
      scene.traverseVisible((object) => {
        const descriptor = object.userData.a11y
        if (!descriptor) return
        const position = object.getWorldPosition(new Vector3())
        members.push({ id: String(object.id), descriptor, position })
      })
      measured.current = { narrator, evaluations, bounds: boundsOf(members) }
    }

    const cell = regionId?.match(/^region-(\d+)-(\d+)$/)
    node.visible = Boolean(cell && measured.current)
    if (!cell || !measured.current) return

    const { min, max } = measured.current.bounds
    const width = (max.x - min.x) / divisions
    const depth = (max.z - min.z) / divisions
    node.scale.set(width, 1, depth)
    node.position.set(min.x + (Number(cell[1]) + 0.5) * width, 0.04, min.z + (Number(cell[2]) + 0.5) * depth)
  })

  return (
    <group ref={group} visible={false}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#a4531c" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <lineLoop geometry={outline}>
        <lineBasicMaterial color="#a4531c" />
      </lineLoop>
    </group>
  )
}
