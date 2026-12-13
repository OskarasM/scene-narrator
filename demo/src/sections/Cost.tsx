import { Fold } from '../ui/Fold'
import { Line } from '../ui/Line'
import { useLive } from '../live'
import { sceneById } from '../scenes/meta'
import { WEBGL_AVAILABLE } from '../webgl'
import { FRAME_TIMES, PARTITION, SOURCE } from '../site'

/**
 * 00:11. One comparison, and the working behind it.
 *
 * Recorded and live figures are kept visibly apart. The bars and the table are
 * recorded, from one committed file; the counters in the second fold are live
 * and say so.
 */

const pair = ([p95, p99]: readonly [number, number]) => `${p95.toFixed(1)} / ${p99.toFixed(1)}`

export function Cost() {
  const { second, sceneId } = useLive()
  const scene = sceneById(sceneId)
  const { budgetMs, headlineCount } = FRAME_TIMES
  const row = FRAME_TIMES.rows.find((candidate) => candidate.n === headlineCount)!
  const usual = row.mirror[0]
  const ours = row.narrator[0]
  const percent = (ms: number) => `${(ms / usual) * 100}%`

  return (
    <Line
      id="cost"
      stamp="00:11"
      title="It does not slow the scene down"
      lede={`To look smooth, a scene has to finish each picture in ${budgetMs} milliseconds. Labelling ${headlineCount.toLocaleString('en-GB')} moving objects one by one misses that. scene-narrator stays well inside it.`}
    >
      <figure className="bars">
        <figcaption>
          Time to finish a picture with {headlineCount.toLocaleString('en-GB')} moving objects. 19
          out of 20 were at least this quick. Shorter is better.
        </figcaption>
        <dl>
          <div>
            <dt>One label per object</dt>
            <dd>
              <span className="bar is-usual" style={{ width: percent(usual) }} />
              <span className="bar-value">{usual.toFixed(1)} ms</span>
            </dd>
          </div>
          <div>
            <dt>scene-narrator</dt>
            <dd>
              <span className="bar is-ours" style={{ width: percent(ours) }} />
              <span className="bar-value">{ours.toFixed(1)} ms</span>
            </dd>
          </div>
        </dl>
        <p className="bars-limit">
          <span style={{ left: percent(budgetMs) }}>Limit for smooth motion, {budgetMs} ms</span>
        </p>
      </figure>

      <p className="source-line">
        Recorded on one laptop, three runs each, in Chromium with its accessibility support forced
        on. The one-by-one figure swings a lot between runs, so trust the size of the gap more than
        the decimals. Data: <a href={SOURCE(FRAME_TIMES.file)}>the results file</a>. Method:{' '}
        <a href={SOURCE('SPIKE.md')}>SPIKE.md</a>.
      </p>

      <Fold summary="Recorded: every scene size tested">
        <div
          className="table-scroll"
          tabIndex={0}
          role="region"
          aria-label="Frame time by approach, scrollable"
        >
          <table className="data-table">
            <caption className="sr-only">
              Frame time in milliseconds by number of objects, 95th and 99th percentile
            </caption>
            <thead>
              <tr>
                <th scope="col">Objects</th>
                <th scope="col">Scene alone</th>
                <th scope="col">One label per object</th>
                <th scope="col">scene-narrator</th>
              </tr>
            </thead>
            <tbody>
              {FRAME_TIMES.rows.map((cells) => (
                <tr key={cells.n}>
                  <th scope="row">{cells.n.toLocaleString('en-GB')}</th>
                  <td className="num">{pair(cells.bare)}</td>
                  <td className="num">{pair(cells.mirror)}</td>
                  <td className="num">{pair(cells.narrator)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="source-line">
          p95 / p99 frame time in milliseconds, mean of three runs. An earlier, separate run put the
          one-by-one approach over the limit between 500 and 1,000 objects, in Firefox as well as
          Chromium. scene-narrator itself was only measured in Chromium. Choosing the words for{' '}
          {PARTITION.objects.toLocaleString('en-GB')} objects takes {PARTITION.msPerEvaluation} ms
          per check, measured by <a href={SOURCE(PARTITION.script)}>{PARTITION.script}</a>.
        </p>
      </Fold>

      {WEBGL_AVAILABLE ? (
        <Fold summary="Live: what the scene above is writing">
          <dl className="readouts">
            <Readout label="Objects" value={scene.objects} />
            <Readout label="Changes to the page a second" value={second?.domWrites} />
            <Readout label="One-by-one would make" value={second?.usualWrites} />
            <Readout label="Elements kept for screen readers" value={second?.a11yNodes} />
          </dl>
          <p className="source-line">
            Counted once a second from the running scene. The one-by-one figure is arithmetic, not a
            measurement: objects times frames a second.
          </p>
        </Fold>
      ) : null}
    </Line>
  )
}

function Readout({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="readout-cell">
      <dt>{label}</dt>
      <dd>{value === undefined ? '--' : value.toLocaleString('en-GB')}</dd>
    </div>
  )
}
