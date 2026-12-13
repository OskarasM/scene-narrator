/**
 * The live counters behind the speed section.
 *
 * The narrator reports cumulative counters and a reader wants a rate, so this
 * takes one sample a second and reports the difference. Nothing here is
 * simulated: every field is read off narrator.stats() or counted in the DOM.
 *
 * usualWrites is the one to be careful with. It is arithmetic, not a second
 * measurement: one hidden label per object, rewritten every frame, is objects
 * times frames by definition. The page says so beside the number.
 */

import type { NarratorStats } from 'scene-narrator'

export interface Second {
  domWrites: number
  frames: number
  /** Elements currently in the accessibility tree the narrator maintains. */
  a11yNodes: number
  usualWrites: number
}

const zero: NarratorStats = { frames: 0, evaluations: 0, digestChanges: 0, domWrites: 0 }

export class Session {
  private previous: NarratorStats = zero
  private lastSampledAt = 0

  /** Changing scene or settings rebuilds the narrator, so its counters go back
   *  to zero and the rate has to start again with them. */
  reset(now: number): void {
    this.previous = zero
    this.lastSampledAt = now
  }

  /** Call as often as you like. It answers at most once a second. */
  sample(stats: NarratorStats, objects: number, a11yNodes: number, now: number): Second | null {
    if (now - this.lastSampledAt < 1000) return null

    const elapsed = (now - this.lastSampledAt) / 1000
    const frames = Math.round((stats.frames - this.previous.frames) / elapsed)
    const domWrites = Math.round((stats.domWrites - this.previous.domWrites) / elapsed)
    this.lastSampledAt = now
    this.previous = { ...stats }

    return { domWrites, frames, a11yNodes, usualWrites: objects * frames }
  }
}
