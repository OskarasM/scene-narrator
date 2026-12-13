/**
 * "Hear it": the browser's own voice, reading what the library wrote.
 *
 * This is a demonstration for people who do not use a screen reader. It is not
 * one, and the page says so beside the button. A page cannot detect a real
 * screen reader, so the rules here are the ones that keep this from talking
 * over it:
 *
 * - It never starts by itself. Only a press on the button starts it.
 * - One utterance at a time. The next sentence is chosen when the last one has
 *   finished, so nothing queues up and nothing overlaps.
 * - It stops when focus moves into the scene, which is where a real screen
 *   reader starts reading. Escape, hiding the tab, leaving the page and
 *   scrolling the scene out of view stop it too.
 *
 * Nothing spoken here goes through a live region.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

export interface Line {
  /** The area the sentence is about, or null for an announcement. */
  regionId: string | null
  heading: string
  text: string
}

/** The gap between two sentences, long enough to tell them apart. */
const PAUSE_MS = 450
/** How long to wait for a voice that says it exists before giving up on it. */
const START_TIMEOUT_MS = 5000
/** Some engines lose the end event. No sentence here takes this long. */
const END_TIMEOUT_MS = 20_000

export const SPEECH_SUPPORTED =
  typeof window !== 'undefined' &&
  'speechSynthesis' in window &&
  typeof SpeechSynthesisUtterance === 'function'

/** A British voice installed on this machine, then any English one, then the
 *  browser's default. Local voices first, because the others send the text to
 *  a server to be spoken. */
function pickVoice(): SpeechSynthesisVoice | null {
  const english = speechSynthesis.getVoices().filter((voice) => /^en\b/i.test(voice.lang))
  const local = english.filter((voice) => voice.localService)
  return (
    local.find((voice) => /^en[-_]GB/i.test(voice.lang)) ?? local[0] ?? english[0] ?? null
  )
}

export function useVoice(nextLine: () => Line | null) {
  const [on, setOn] = useState(false)
  const [line, setLine] = useState<Line | null>(null)
  const [failed, setFailed] = useState(false)

  const nextLineRef = useRef(nextLine)
  nextLineRef.current = nextLine

  /** Bumped by every start and stop, so a late callback from an utterance that
   *  was cancelled finds itself out of date and does nothing. */
  const session = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  /** Chromium can collect an utterance that is still being spoken, and its end
   *  event goes with it. Holding a reference is the fix. */
  const current = useRef<SpeechSynthesisUtterance | null>(null)

  const halt = useCallback(() => {
    session.current++
    clearTimeout(timer.current)
    current.current = null
    if (SPEECH_SUPPORTED) speechSynthesis.cancel()
    setLine(null)
  }, [])

  const stop = useCallback(() => {
    halt()
    setOn(false)
  }, [halt])

  const speakNext = useCallback(
    (token: number) => {
      if (token !== session.current) return

      const next = nextLineRef.current()
      if (!next) {
        timer.current = setTimeout(() => speakNext(token), PAUSE_MS)
        return
      }

      const utterance = new SpeechSynthesisUtterance(`${next.heading}. ${next.text}.`)
      const voice = pickVoice()
      if (voice) utterance.voice = voice
      utterance.lang = voice?.lang ?? 'en-GB'

      let finished = false
      const finish = () => {
        if (finished || token !== session.current) return
        finished = true
        clearTimeout(timer.current)
        timer.current = setTimeout(() => speakNext(token), PAUSE_MS)
      }
      const fail = () => {
        if (finished || token !== session.current) return
        finished = true
        stop()
        setFailed(true)
      }

      utterance.onstart = () => {
        if (token !== session.current) return
        clearTimeout(timer.current)
        timer.current = setTimeout(() => {
          finish()
          speechSynthesis.cancel()
        }, END_TIMEOUT_MS)
      }
      utterance.onend = finish
      utterance.onerror = fail

      setLine(next)
      current.current = utterance
      timer.current = setTimeout(fail, START_TIMEOUT_MS)
      speechSynthesis.speak(utterance)
    },
    [stop],
  )

  /** The first utterance is spoken inside the click, because mobile Safari
   *  refuses a voice that was not started by one. */
  const start = useCallback(() => {
    if (!SPEECH_SUPPORTED) return
    halt()
    setFailed(false)
    setOn(true)
    speechSynthesis.resume()
    speakNext(session.current)
  }, [halt, speakNext])

  /** The scene changed underneath it, so the sentence in progress is about
   *  something that is no longer there. */
  const restart = useCallback(() => {
    halt()
    const token = session.current
    timer.current = setTimeout(() => speakNext(token), PAUSE_MS)
  }, [halt, speakNext])

  useEffect(() => {
    if (!on) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') stop()
    }
    const onVisibility = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('visibilitychange', onVisibility)
    // A voice outlives its page in Chromium: reload mid-sentence and the old
    // document finishes speaking over the new one.
    window.addEventListener('pagehide', stop)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', stop)
    }
  }, [on, stop])

  useEffect(() => halt, [halt])

  return { on, line, failed, start, stop, restart }
}
