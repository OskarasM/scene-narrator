/**
 * One narrator, read by every section that shows live output.
 *
 * The stage, the transcript, the comparison and the live counters are all
 * looking at the same running instance. Rather than have each of them poll, there is one poller
 * here, at four hertz, and everything below reads what it produced.
 *
 * Four hertz is not an arbitrary number. The narrator's default cadence is
 * 250ms, so sampling faster would show the same snapshot twice and sampling
 * slower would miss lines it wrote. It is the rate at which something can
 * actually have changed.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Narrator, NarratorSnapshot, RegionSnapshot } from 'scene-narrator'
import { Session, type Second } from './session'
import { DEFAULT_AREAS, sceneById, type AreaChoice, type SceneId } from './scenes/meta'
import { RECORDED_AREAS } from './site'
import { useVoice, type Line } from './voice'
import { WEBGL_AVAILABLE } from './webgl'

export interface TranscriptEntry {
  id: number
  /** Seconds since this narrator was built, which is the timestamp the rail
   *  is stamped in. */
  at: number
  kind: 'summary' | 'announcement'
  /** The area the line is about, or null for an announcement. */
  regionId: string | null
  heading: string
  text: string
}

const TRANSCRIPT_LIMIT = 160
const POLL_MS = 250

/**
 * How long the large sentence stays on one area before moving to the next.
 *
 * The yard writes several sentences a second between its nine areas, and a
 * display that followed every one of them could not be read. So the stage
 * settles on an area and stays there. What it shows is still live: if that
 * area's own sentence changes while it is being read, the new one is shown.
 */
const HOLD_MS = 5000

const toLine = (entry: TranscriptEntry): Line => ({
  regionId: entry.regionId,
  heading: entry.heading,
  text: entry.text,
})

interface LiveValue {
  sceneId: SceneId
  setSceneId: (id: SceneId) => void
  cadence: number
  setCadence: (ms: number) => void
  regionTarget: AreaChoice
  setRegionTarget: (n: AreaChoice) => void
  running: boolean
  setRunning: (running: boolean) => void
  /** True when the visitor asked for reduced motion, so the page can say why
   *  it started paused instead of looking broken. */
  reducedMotion: boolean
  /** The picture is covered. The scene and the narrator run on regardless. */
  sceneHidden: boolean
  setSceneHidden: (hidden: boolean) => void

  attach: (narrator: Narrator, canvas: HTMLCanvasElement) => void
  focused: RegionSnapshot | null
  setFocused: (region: RegionSnapshot | null) => void
  focusScene: () => void
  /** The objects listed in the area the visitor has opened with Enter. */
  openItems: readonly string[]

  /** The one sentence the stage is showing: the one being read aloud, or the
   *  area the keyboard is in, or the area it has settled on. */
  attention: Line | null
  hearing: boolean
  voiceFailed: boolean
  startVoice: () => void
  stopVoice: () => void

  snapshot: NarratorSnapshot | null
  transcript: readonly TranscriptEntry[]
  second: Second | null
}

const LiveContext = createContext<LiveValue | null>(null)

export function LiveProvider({ children }: { children: ReactNode }) {
  const reducedMotion = useMemo(
    () =>
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )

  const [sceneId, setSceneIdState] = useState<SceneId>('yard')
  const [cadence, setCadenceState] = useState(250)
  const [regionTarget, setRegionTargetState] = useState<AreaChoice>(DEFAULT_AREAS)
  // Motion is the content here, so a reduced motion preference does not
  // disable it, it turns autoplay into a play button. The numbers underneath
  // are readable either way.
  const [running, setRunning] = useState(!reducedMotion)

  const [sceneHidden, setSceneHidden] = useState(false)

  const [narrator, setNarrator] = useState<Narrator | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [focusedAt, setFocused] = useState<RegionSnapshot | null>(null)
  const [openItems, setOpenItems] = useState<readonly string[]>([])
  const [held, setHeld] = useState<TranscriptEntry | null>(null)
  const [snapshot, setSnapshot] = useState<NarratorSnapshot | null>(null)
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [second, setSecond] = useState<Second | null>(null)

  const session = useMemo(() => new Session(), [])

  /* Monotonic for the life of the page, not for the life of one narrator.
     Switching scene clears the transcript and rebuilds the poller, and the old
     interval can fire once more in between, so a counter that restarted at
     zero handed React two rows with the same key and it quietly dropped one.
     Ids only ever have to be unique; they do not have to start anywhere. */
  const nextId = useRef(0)

  const attach = useCallback((next: Narrator, canvas: HTMLCanvasElement) => {
    canvasRef.current = canvas
    setNarrator(next)
  }, [])

  /* The library says when an area takes focus. It does not say when focus has
     left the scene altogether, and without that the page would go on claiming
     an area was selected after the visitor had tabbed away. */
  const [inside, setInside] = useState(false)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onIn = () => {
      setInside(true)
      // The element taking focus has no box of its own, and Chromium scrolls the
      // page looking for it, which took the scene off the screen at the moment
      // somebody asked to explore it. Put it back.
      setTimeout(() => canvas.closest('.viewport')?.scrollIntoView({ block: 'nearest' }))
    }
    const onOut = (event: FocusEvent) => setInside(canvas.contains(event.relatedTarget as Node))
    canvas.addEventListener('focusin', onIn)
    canvas.addEventListener('focusout', onOut)
    return () => {
      canvas.removeEventListener('focusin', onIn)
      canvas.removeEventListener('focusout', onOut)
      setInside(false)
    }
  }, [narrator])

  const focusScene = useCallback(() => {
    const first = narrator?.snapshot().regions[0]
    if (first) narrator?.focusRegion(first.id)
  }, [narrator])

  /* What the voice reads, in order. First every area once, top to bottom, the
     way a screen reader would meet them, each with its sentence as it stands at
     that moment. After that, only what has changed. An announcement jumps the
     queue, because it is an event and will be stale by the end of a lap.

     Read through refs: the voice asks for its next line from a speech event,
     long after the render that created the callback. */
  const latest = useRef({ snapshot, transcript })
  latest.current = { snapshot, transcript }
  const tour = useRef<string[] | null>(null)
  const lastHeard = useRef(-1)

  const nextLine = useCallback((): Line | null => {
    if (!WEBGL_AVAILABLE) {
      tour.current ??= RECORDED_AREAS.map((line) => line.heading)
      const heading = tour.current.shift()
      if (tour.current.length === 0) tour.current = null
      const line = RECORDED_AREAS.find((area) => area.heading === heading)
      return line ? { regionId: null, ...line } : null
    }

    const { snapshot: shot, transcript: lines } = latest.current
    // Nothing yet, for the moment after a scene is built. The voice asks again.
    if (!shot || shot.regions.length === 0) return null
    if (tour.current === null) {
      tour.current = shot.regions.map((region) => region.id)
      lastHeard.current = lines[lines.length - 1]?.id ?? -1
    }

    const news = lines.filter((entry) => entry.id > lastHeard.current)
    const event = news.find((entry) => entry.kind === 'announcement')
    if (event) {
      lastHeard.current = event.id
      return toLine(event)
    }

    while (tour.current.length > 0) {
      const id = tour.current.shift()
      const region = shot.regions.find((candidate) => candidate.id === id)
      if (region) return { regionId: region.id, heading: region.heading, text: region.summary }
    }

    const newest = news[news.length - 1]
    if (!newest) return null
    lastHeard.current = newest.id
    return toLine(newest)
  }, [])

  const voice = useVoice(nextLine)
  const { on: hearing, start, stop: stopVoice, restart: restartVoice } = voice

  const startVoice = useCallback(() => {
    tour.current = null
    start()
  }, [start])

  // A real screen reader starts reading when focus lands in the scene, so this
  // one stops there.
  useEffect(() => {
    if (inside) stopVoice()
  }, [inside, stopVoice])

  /* Changing any of these three rebuilds the narrator, because cadence and
     region count are construction options rather than settings. Its counters
     go back to zero with it, so a rate spanning the change would mix two
     different measurements. Say so by clearing. */
  const restart = useCallback(() => {
    setTranscript([])
    setSnapshot(null)
    setFocused(null)
    setOpenItems([])
    setHeld(null)
    setSecond(null)
    session.reset(performance.now())
    tour.current = null
    if (hearing) restartVoice()
  }, [session, hearing, restartVoice])

  const setSceneId = useCallback(
    (id: SceneId) => {
      setSceneIdState(id)
      restart()
    },
    [restart],
  )
  const setCadence = useCallback(
    (ms: number) => {
      setCadenceState(ms)
      restart()
    },
    [restart],
  )
  const setRegionTarget = useCallback(
    (n: AreaChoice) => {
      setRegionTargetState(n)
      restart()
    },
    [restart],
  )

  useEffect(() => {
    if (!narrator) return

    const startedAt = performance.now()
    session.reset(startedAt)
    // Keyed by region id, so a line is recorded when that region's sentence
    // changes rather than whenever any of them does.
    const lastSummary = new Map<string, string>()
    let lastAnnouncement: string | null = null
    let waiting: TranscriptEntry | null = null
    let holdUntil = 0

    const timer = setInterval(() => {
      const shot = narrator.snapshot()
      setSnapshot(shot)

      const at = Math.round((performance.now() - startedAt) / 1000)
      const fresh: TranscriptEntry[] = []

      for (const region of shot.regions) {
        if (lastSummary.get(region.id) === region.summary) continue
        lastSummary.set(region.id, region.summary)
        fresh.push({
          id: nextId.current++,
          at,
          kind: 'summary',
          regionId: region.id,
          heading: region.heading,
          text: region.summary,
        })
      }

      if (shot.lastAnnouncement && shot.lastAnnouncement !== lastAnnouncement) {
        lastAnnouncement = shot.lastAnnouncement
        fresh.push({
          id: nextId.current++,
          at,
          kind: 'announcement',
          regionId: null,
          heading: 'Announcement',
          text: shot.lastAnnouncement,
        })
      }

      if (fresh.length > 0) {
        setTranscript((lines) => [...lines, ...fresh].slice(-TRANSCRIPT_LIMIT))
        // An announcement waits for its turn. A summary does not hold a place
        // in the queue, because by then a newer one says it better.
        if (waiting?.kind !== 'announcement') {
          waiting = fresh.find((entry) => entry.kind === 'announcement') ?? fresh[fresh.length - 1]
        }
      }
      if (waiting && performance.now() >= holdUntil) {
        setHeld(waiting)
        holdUntil = performance.now() + HOLD_MS
        waiting = null
      }

      const canvas = canvasRef.current
      // The list the library adds when an area is opened exists only inside the
      // canvas, where a sighted keyboard user cannot see that Enter did
      // anything. Read back from the DOM, so what is shown is what was written.
      const items = canvas
        ? [...canvas.querySelectorAll('.scene-narrator li')].map((li) => li.textContent ?? '')
        : []
      setOpenItems((shown) => (shown.join() === items.join() ? shown : items))
      const a11yNodes = canvas ? canvas.querySelectorAll('*').length : 0
      const objects = sceneById(sceneId).objects
      const rates = session.sample(narrator.stats(), objects, a11yNodes, performance.now())
      if (rates) setSecond(rates)
    }, POLL_MS)

    return () => clearInterval(timer)
  }, [narrator, session, sceneId])

  // Focus is reported once, as it was when it arrived. The sentence goes on
  // changing, so read the live one.
  const live = (id: string | null) => snapshot?.regions.find((region) => region.id === id)
  const focused = inside && focusedAt ? (live(focusedAt.id) ?? focusedAt) : null

  const attention = useMemo((): Line | null => {
    if (voice.line) return voice.line
    if (focused) return { regionId: focused.id, heading: focused.heading, text: focused.summary }
    if (!held) return null
    const region = snapshot?.regions.find((candidate) => candidate.id === held.regionId)
    return { ...toLine(held), text: region?.summary ?? held.text }
  }, [voice.line, focused, held, snapshot])

  const value: LiveValue = {
    sceneId,
    setSceneId,
    cadence,
    setCadence,
    regionTarget,
    setRegionTarget,
    running,
    setRunning,
    reducedMotion,
    sceneHidden,
    setSceneHidden,
    attach,
    focused,
    setFocused,
    focusScene,
    openItems,
    attention,
    hearing,
    voiceFailed: voice.failed,
    startVoice,
    stopVoice,
    snapshot,
    transcript,
    second,
  }

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>
}

export function useLive(): LiveValue {
  const value = useContext(LiveContext)
  if (!value) throw new Error('useLive must be used inside <LiveProvider>')
  return value
}
