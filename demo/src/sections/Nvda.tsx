import { Fold } from '../ui/Fold'
import { Line } from '../ui/Line'
import { SOURCE } from '../site'

/**
 * 00:19. What NVDA actually said.
 *
 * Verbatim, from bench/results/nvda-demo.json. The table beside it is mostly
 * UNTESTED, which is the honest state of it.
 */

const EXCERPT = `grouping, heading, level 3, The north-west of the scene
6 vans, mostly parked, ahead, far away, including Van 1
out of grouping, grouping, heading, level 3, The south-west of the scene
7 vans, mostly moving, ahead and to your left, some distance away`

const BROWSE = `main landmark, clickable, region, heading, level 2, Delivery yard
Areas of the scene are listed as headings. Move to an area and press Enter to hear what is in it.
grouping, heading, level 3, The north-west of the scene
6 vans, mostly parked, ahead, far away, including Van 1
out of grouping, grouping, heading, level 3, The south-west of the scene
7 vans, mostly moving, ahead and to your left, some distance away
out of grouping, grouping, heading, level 3, The north-east of the scene
5 vans, mostly moving, ahead, far away
out of grouping, grouping, heading, level 3, The south-east of the scene
5 vans, mostly moving, ahead and to your right, some distance away
out of grouping, Van 1 has been dispatched
out of region, blank
Van 2 has been dispatched`

const HEADINGS = `main landmark, clickable, Delivery yard, region, Delivery yard, heading, level 2
The north-west of the scene, grouping, The north-west of the scene, heading, level 3
The south-west of the scene, grouping, The south-west of the scene, heading, level 3
The north-east of the scene, grouping, The north-east of the scene, heading, level 3
The south-east of the scene, grouping, The south-east of the scene, heading, level 3
no next heading`

const TESTED = [
  { what: 'NVDA 2026.1.1, Chrome for Testing, Windows 11', passed: true },
  { what: 'Keyboard only, Chromium', passed: true },
  { what: 'VoiceOver, on Mac and iPhone', passed: false },
  { what: 'JAWS, Windows', passed: false },
  { what: 'Narrator, TalkBack and braille displays', passed: false },
] as const

export function Nvda() {
  return (
    <Line
      id="nvda"
      stamp="00:19"
      title="Tested with a real screen reader"
      lede="NVDA is a free screen reader for Windows. I ran it against this scene and kept a record of what it said. VoiceOver and JAWS are still untested."
    >
      <div className="evidence">
        <figure>
          <figcaption>What NVDA said, reading down two areas</figcaption>
          <pre tabIndex={0} role="region" aria-label="NVDA excerpt, scrollable">
            <code>{EXCERPT}</code>
          </pre>
        </figure>

        <table className="data-table matrix">
          <caption className="sr-only">What has and has not been tested</caption>
          <thead>
            <tr>
              <th scope="col">Tested with</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {TESTED.map((row) => (
              <tr key={row.what}>
                <th scope="row">{row.what}</th>
                <td>
                  {/* Never colour alone: the word is the signal. */}
                  <span className={row.passed ? 'verdict is-pass' : 'verdict is-untested'}>
                    {row.passed ? 'Pass' : 'Untested'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="source-line">
        Recorded in August 2026, on an earlier version of this page that split the yard into four
        areas. It now has nine, so the recording is due to be made again. Everything that was
        imperfect about it is written down in <a href={SOURCE('NVDA.md')}>NVDA.md</a>. I am not a
        daily screen reader user, and nobody who is has tested it yet.
      </p>

      <Fold summary="The longer NVDA transcript">
        <figure>
          <figcaption>Reading down the page</figcaption>
          <pre tabIndex={0} role="region" aria-label="NVDA reading transcript, scrollable">
            <code>{BROWSE}</code>
          </pre>
        </figure>
        <figure>
          <figcaption>Pressing H to jump between headings</figcaption>
          <pre tabIndex={0} role="region" aria-label="NVDA heading transcript, scrollable">
            <code>{HEADINGS}</code>
          </pre>
        </figure>
        <p className="source-line">
          "Grouping" is an extra word the library causes, and "clickable" comes from React Three
          Fiber. A real user hears both.
        </p>
      </Fold>
    </Line>
  )
}
