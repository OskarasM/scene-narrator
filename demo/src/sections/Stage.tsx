/**
 * 00:00. The scene, the sentence it is writing about itself, and a way to hear
 * it, together on the first screen.
 *
 * The sentence is not written by me. It is the string the library last put into
 * the accessibility tree, verbatim, beside the thing it describes, with the
 * area it is about lit up on the ground so the words can be checked by looking.
 *
 * The canvas itself is in SceneCanvas.tsx and arrives in its own chunk, so the
 * page can be read before the machinery lands.
 */

import { Suspense, lazy, useEffect, useRef } from 'react'
import { SceneButtons, ScenePicker, Settings } from '../controls'
import { useLive } from '../live'
import { WEBGL_AVAILABLE } from '../webgl'
import { SPEECH_SUPPORTED } from '../voice'
import { RECORDED_AREAS } from '../site'
import { Transcript } from './Transcript'

const SceneCanvas = lazy(() => import('./SceneCanvas'))

export function Stage() {
  return (
    <section className="line line-stage" id="scene" aria-labelledby="scene-title">
      <div className="line-shell">
        <div className="stamp">
          <span className="section-number">00:00</span>
        </div>

        <div className="line-body">
          <h1 id="scene-title">A screen reader can hear this scene move</h1>
          <p className="lede">
            A free library that turns a moving 3D scene into plain sentences, for the software that
            reads screens aloud to blind visitors.
          </p>

          <div className="stage-grid">
            <Viewport />
            <Listen />
            {WEBGL_AVAILABLE ? <SceneButtons /> : null}
          </div>

          {WEBGL_AVAILABLE ? (
            <div className="controls">
              <ScenePicker />
              <Settings />
              <Transcript />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}

/**
 * The focused element lives inside the canvas as fallback content and is
 * visually hidden, so it cannot carry a focus ring of its own. The library's
 * onFocusRegion callback is the intended answer: the ring goes on the viewport
 * and the area lights up in the scene.
 */
function Viewport() {
  const { focused, sceneHidden, openItems } = useLive()

  if (!WEBGL_AVAILABLE) {
    return (
      <div className="viewport viewport-refused">
        <h2>This browser cannot draw the 3D scene</h2>
        <p>
          WebGL, the part of a browser that draws 3D, is switched off or missing here. The
          sentences beside this were recorded from the same scene, and the rest of the page does
          not need it.
        </p>
      </div>
    )
  }

  return (
    <div className={focused ? 'viewport viewport-focused' : 'viewport'}>
      <Suspense
        fallback={
          <p className="viewport-pending" role="status">
            Loading the scene.
          </p>
        }
      >
        <SceneCanvas />
      </Suspense>

      {/* Covers the picture and nothing else. The scene goes on running and
          what a screen reader gets does not change, which is the point. */}
      {sceneHidden ? (
        <div className="viewport-cover">
          <p>The scene is hidden, and still running. The words are all you have now.</p>
        </div>
      ) : null}

      {/* What Enter added inside the canvas, where only a screen reader could
          tell that anything had happened. Hidden from one, because it already
          has the real list. */}
      {openItems.length > 0 ? (
        <ul className="viewport-items" aria-hidden="true">
          {openItems.slice(0, 4).map((item, index) => (
            <li key={index}>{item}</li>
          ))}
          {openItems.length > 4 ? (
            <li>and {(openItems.length - 4).toLocaleString('en-GB')} more</li>
          ) : null}
        </ul>
      ) : null}
    </div>
  )
}

/**
 * The sentence, and the button that reads it out.
 *
 * Neither is a live region. A screen reader already gets these strings from
 * inside the canvas, and this panel used to repeat every one of them politely,
 * which is the page talking over the thing it demonstrates.
 */
function Listen() {
  const { attention, hearing, voiceFailed, startVoice, stopVoice } = useLive()
  const panel = useRef<HTMLDivElement>(null)

  // A voice with its stop button off screen is a voice somebody has to hunt
  // for, so it stops when this panel scrolls away.
  useEffect(() => {
    const node = panel.current
    if (!hearing || !node) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry && !entry.isIntersecting) stopVoice()
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [hearing, stopVoice])

  const shown = attention ?? (WEBGL_AVAILABLE ? null : RECORDED_AREAS[0])

  return (
    <div className="listen" ref={panel}>
      <div className="listen-words">
        <p className="listen-label">
          {hearing
            ? 'Reading aloud'
            : WEBGL_AVAILABLE
              ? 'What it is saying now'
              : 'Recorded from the delivery yard'}
        </p>
        <p className="listen-area">{shown?.heading ?? 'Starting up'}</p>
        <p className="spoken-line">{shown?.text ?? 'The first sentence arrives in a moment.'}</p>
      </div>

      <div className="listen-foot">
        {SPEECH_SUPPORTED ? (
          <>
            <button
              className={hearing ? 'button button-quiet hear' : 'button button-accent hear'}
              type="button"
              aria-describedby="hear-note"
              onClick={hearing ? stopVoice : startVoice}
            >
              <SpeakerIcon on={hearing} />
              {hearing ? 'Stop the voice' : 'Hear it'}
            </button>
            <p className="listen-note" id="hear-note">
              This is your browser's built-in voice, not a screen reader. If you use a screen
              reader, leave this off: both would talk at once.
            </p>
          </>
        ) : (
          <p className="listen-note">
            This browser has no built-in voice, so the sentences can only be read here.
          </p>
        )}
        {voiceFailed ? (
          <p className="listen-note listen-failed" role="alert">
            The browser's voice did not start. It may have no English voice installed.
          </p>
        ) : null}
      </div>
    </div>
  )
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18">
      {on ? (
        <path d="M5 5h10v10H5z" fill="currentColor" />
      ) : (
        <path
          d="M3 8v4h3l4 3.5v-11L6 8H3zM13 7.2a4 4 0 0 1 0 5.6M15.2 4.8a7.4 7.4 0 0 1 0 10.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        />
      )}
    </svg>
  )
}
