/**
 * The controls, in everyday words with the technical name second.
 *
 * Everything here that changes the narrator is an option an application passes
 * to createNarrator, so none of it is a demo mode. The three that matter to
 * somebody meeting this for the first time sit directly under the scene; the
 * two settings sit below the scene picker, each saying what it changes.
 */

import { useEffect, useState } from 'react'
import { useLive } from './live'
import { AREA_CHOICES, SCENES, sceneById, type AreaChoice } from './scenes/meta'

const AREA_LABELS: Record<AreaChoice, string> = { 1: 'One area', 4: 'Four areas', 9: 'Nine areas' }

export function SceneButtons() {
  const { running, setRunning, reducedMotion, focusScene, focused, sceneHidden, setSceneHidden } =
    useLive()

  return (
    <div className="scene-actions">
      <div className="control-buttons">
        <button className="button button-quiet" type="button" onClick={() => setRunning(!running)}>
          {running ? 'Pause' : 'Play'}
        </button>
        <button
          className="button button-quiet"
          type="button"
          onClick={() => setSceneHidden(!sceneHidden)}
        >
          {sceneHidden ? 'Show the scene' : 'Hide the scene'}
        </button>
        {/*
          Why this button exists.

          Loading this page by typing its address leaves keyboard focus in the
          browser's own toolbar, not in the document. The first few Tab presses
          then move through browser chrome and never reach the page, so the
          scene appears unreachable. This uses the same public call an
          application would: narrator.focusRegion(id).

          The enter-scene class is a contract, not styling: bench/demo-check.mjs
          clicks this button by that name to prove the path works in a real
          browser.
        */}
        <button className="button button-quiet enter-scene" type="button" onClick={focusScene}>
          Explore by keyboard
        </button>
      </div>
      <p className="control-note">
        {focused
          ? 'You are in the scene. Arrow keys change area, Enter lists what is in it, Escape closes the list, Tab leaves.'
          : reducedMotion && !running
            ? 'Paused, because your device asks for less motion. Press Play to start it.'
            : sceneHidden
              ? 'Read or listen for a while, picture the scene, then show it and compare.'
              : 'Hide the scene and try to follow it by the words alone.'}
      </p>
    </div>
  )
}

export function ScenePicker() {
  const { sceneId, setSceneId } = useLive()

  return (
    <fieldset className="scene-picker">
      <legend className="sr-only">Choose a scene</legend>
      {SCENES.map((scene) => (
        <button
          key={scene.id}
          className="scene-tab"
          type="button"
          aria-pressed={scene.id === sceneId}
          onClick={() => setSceneId(scene.id)}
        >
          <span className="scene-tab-title">{scene.title}</span>
          <span className="scene-tab-reason">{scene.reason}</span>
        </button>
      ))}
    </fieldset>
  )
}

export function Settings() {
  const { sceneId, cadence, setCadence, regionTarget, setRegionTarget, snapshot } = useLive()
  const authorRegions = sceneById(sceneId).regionSource === 'author'
  const areas = snapshot?.regions.length ?? 0

  return (
    <div className="settings">
      <CadenceDial value={cadence} onCommit={setCadence} />

      <fieldset className="areas" disabled={authorRegions}>
        <legend>
          How the scene is split <span className="term">regions</span>
        </legend>
        <div className="areas-choices">
          {AREA_CHOICES.map((choice) => (
            <button
              key={choice}
              type="button"
              className="area-choice"
              aria-pressed={!authorRegions && choice === regionTarget}
              onClick={() => setRegionTarget(choice)}
            >
              {AREA_LABELS[choice]}
            </button>
          ))}
        </div>
        <p className="setting-hint">
          {authorRegions
            ? `This scene comes with its own ${areas || 3} named areas, such as "The arm", so there is nothing to split.`
            : regionTarget === 1
              ? 'One sentence for the whole scene. Short to listen to, but it cannot say what is where.'
              : 'One sentence for each part of the scene, so a listener can jump to the part they want.'}
        </p>
      </fieldset>
    </div>
  )
}

/**
 * A range input that commits on a pause rather than on every pixel of a drag.
 *
 * Without this, dragging from 250 to 600 rebuilds the narrator around thirty
 * times, and each rebuild takes the user's focus out of the accessibility tree
 * with it. The visible value tracks the thumb; the narrator hears the number
 * the drag stopped on.
 */
function CadenceDial({ value, onCommit }: { value: number; onCommit: (value: number) => void }) {
  const [shown, setShown] = useState(value)

  useEffect(() => setShown(value), [value])

  useEffect(() => {
    if (shown === value) return
    const timer = setTimeout(() => onCommit(shown), 150)
    return () => clearTimeout(timer)
  }, [shown, value, onCommit])

  const perSecond = Math.round((1000 / shown) * 10) / 10

  return (
    <div className="dial">
      <label htmlFor="cadence">
        Time between checks <span className="term">cadence</span>
      </label>
      <output htmlFor="cadence">{shown}ms</output>
      <input
        id="cadence"
        type="range"
        min={100}
        max={1000}
        step={50}
        value={shown}
        aria-describedby="cadence-hint"
        onChange={(event) => setShown(Number(event.target.value))}
      />
      <p className="setting-hint" id="cadence-hint">
        It looks at the scene {perSecond === 1 ? 'once' : `${perSecond} times`} a second. A longer
        gap means fewer new sentences; the scene moves the same.
      </p>
    </div>
  )
}
