import { Fold } from '../ui/Fold'
import { Line } from '../ui/Line'
import { CodeCard, InstallCommand } from '../chrome'
import { INSTALL_COMMAND, SOURCE } from '../site'

/**
 * 00:26. Adding it to a scene.
 *
 * The React binding is what most people reach for, so it is the one shown. The
 * plain call is what it is built on, and is one click away.
 */

const R3F = `import { useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { SceneNarrator, useDescribe } from 'scene-narrator/react'

function Van({ van }) {
  const ref = useRef(null)
  useDescribe(ref, {
    label: van.name,
    role: 'van',
    state: () => (van.moving ? 'moving' : 'parked'),
  })
  return <mesh ref={ref} position={van.position} />
}

export default function App() {
  return (
    <Canvas>
      <SceneNarrator label="Delivery yard" />
      {vans.map((van) => <Van key={van.id} van={van} />)}
    </Canvas>
  )
}`

const PLAIN = `import { createNarrator, describe } from 'scene-narrator'

describe(van, {
  label: 'Van 7',
  role: 'van',
  state: () => (van.moving ? 'moving' : 'parked'),
})

const narrator = createNarrator(scene, {
  camera,
  mount: renderer.domElement,
  label: 'Delivery yard',
})

function frame() {
  narrator.update()
  renderer.render(scene, camera)
  requestAnimationFrame(frame)
}`

export function Use() {
  return (
    <Line
      id="use"
      stamp="00:26"
      title="Add it to your own scene"
      lede="For developers using Three.js or React Three Fiber. Say what each object is, mount the narrator, and it writes the sentences. It is MIT licensed and adds no runtime dependencies."
    >
      <InstallCommand command={INSTALL_COMMAND} />

      <div className="cards">
        <CodeCard filename="App.tsx" status="React Three Fiber">
          {R3F}
        </CodeCard>
      </div>

      <Fold summary="The same thing in plain Three.js">
        <CodeCard filename="main.ts" status="Plain Three.js">
          {PLAIN}
        </CodeCard>
      </Fold>

      <p className="source-line">
        Name your own areas where you can: "Loading bay" tells a listener more than "The north-west
        of the scene". Options and the reasons behind them are in{' '}
        <a href={SOURCE('API.md')}>API.md</a>, and the full write-up is in{' '}
        <a href={SOURCE('GUIDE.md')}>GUIDE.md</a>. If your scene is a few clickable objects,{' '}
        <a href={SOURCE('README.md#relationship-to-react-threea11y')}>@react-three/a11y</a> is the
        better fit.
      </p>
    </Line>
  )
}
