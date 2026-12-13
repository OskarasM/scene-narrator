import { useEffect, useRef } from 'react'
import { useLive } from '../live'

/**
 * Every line the scene has written, kept under the scene that wrote it.
 *
 * Each row is a string the library put into the accessibility tree, stamped
 * with the second it wrote it and the area it wrote it about, newest at the
 * bottom. The strings come from narrator.snapshot(), which reads what the DOM
 * was given.
 */
export function Transcript() {
  const { transcript, running } = useLive()
  const list = useRef<HTMLDivElement>(null)

  // Follow the newest line, but only while the scene is running. A visitor who
  // paused it is reading, and yanking the scroll position out from under
  // somebody who is reading is the rudest thing an auto-scroll can do.
  useEffect(() => {
    if (!running) return
    const node = list.current
    if (node) node.scrollTop = node.scrollHeight
  }, [transcript, running])

  return (
    <div className="transcript" id="transcript">
      <div className="transcript-head">
        <h2>Every sentence so far</h2>
        <p>A new line appears only when something worth saying has changed.</p>
      </div>

      {/* Focusable, because it scrolls, and a scrollable region a keyboard
          cannot reach is a WCAG 2.1.1 failure. The region is a wrapper rather
          than the list itself, because role="region" on the <ol> would replace
          its list role and orphan its items. */}
      <div
        className="transcript-body"
        ref={list}
        tabIndex={0}
        role="region"
        aria-label="Every sentence so far, scrollable"
      >
        <ol>
          {transcript.map((entry) => (
            <li key={entry.id} className={entry.kind === 'announcement' ? 'is-announcement' : ''}>
              <span className="transcript-at">{stamp(entry.at)}</span>
              <span className="transcript-heading">{entry.heading}</span>
              <span className="transcript-text">{entry.text}</span>
            </li>
          ))}
          {transcript.length === 0 ? (
            <li>
              <span className="transcript-at">--:--</span>
              <span className="transcript-text">Nothing written yet.</span>
            </li>
          ) : null}
        </ol>
      </div>
    </div>
  )
}

const stamp = (seconds: number) =>
  String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
