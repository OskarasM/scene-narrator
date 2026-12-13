import { Fold } from '../ui/Fold'
import { Line } from '../ui/Line'
import { useLive } from '../live'
import { sceneById } from '../scenes/meta'
import { RECORDED_AREAS, SOURCE, SURVEY } from '../site'
import { WEBGL_AVAILABLE } from '../webgl'

/**
 * 00:04. The same scene, with and without.
 *
 * Asked as the questions a visitor would have, because "accessible" means
 * nothing until it answers one. The right-hand column is live, from the scene at
 * the top of the page, and falls back to recorded sentences, labelled as
 * recorded, when there is no scene to read.
 */

const STEPS = [
  {
    name: 'Look',
    body: 'A few times a second, find every object that has been given a description.',
    file: 'src/narrator.ts',
  },
  {
    name: 'Group',
    body: 'Sort them into areas: a three by three grid, or the areas the author named.',
    file: 'src/grouping.ts',
  },
  {
    name: 'Round off',
    body: 'Reduce each area to how many, doing what, in which of eight directions, in which of five distances.',
    file: 'src/digest.ts',
  },
  {
    name: 'Write, if it changed',
    body: 'Turn that into a sentence. If it comes out the same as last time, nothing is written and nothing is said.',
    file: 'src/dom.ts',
  },
] as const

/** Who this is for, kept to what it can do for them today. */
const HELPS = [
  {
    who: 'Blind people',
    how: 'They can hear what is in the scene and where, and the site can tell them when something happens.',
  },
  {
    who: 'People with low vision',
    how: 'Those who listen to pages as well as look at them get the words to go with the picture.',
  },
  {
    who: 'People who do not use a mouse',
    how: 'The whole scene is one Tab stop, and the arrow keys move around inside it.',
  },
] as const

export function Silence() {
  const { snapshot, transcript, sceneId } = useLive()
  const scene = sceneById(sceneId)
  const areas: readonly { heading: string; text: string }[] = WEBGL_AVAILABLE
    ? (snapshot?.regions.map(({ heading, summary }) => ({ heading, text: summary })) ?? [])
    : RECORDED_AREAS
  const first = areas[0]
  // What the application announced. The library announces one thing itself, that
  // an area has been opened, and that is not news about the scene.
  const events = transcript.filter(
    (entry) => entry.kind === 'announcement' && !entry.text.startsWith('Opened.'),
  )
  const event = WEBGL_AVAILABLE ? events[events.length - 1]?.text : 'Van 1 has been dispatched'

  const questions = [
    {
      ask: 'Is there anything here?',
      answer: `${scene.narrator.label}, with ${areas.length} named ${areas.length === 1 ? 'area' : 'areas'} to jump between`,
    },
    { ask: 'What is in it, and where?', answer: first && `${first.heading}: ${first.text}` },
    {
      ask: 'Has anything happened?',
      answer: event ?? 'Nothing announced yet',
    },
    {
      ask: 'Can I look around?',
      answer: 'Yes. Tab goes in, arrow keys move between areas, Enter lists what is in one',
    },
  ]

  return (
    <Line
      id="silence"
      stamp="00:04"
      title="The same scene, with and without"
      lede="Screen readers work on ordinary web pages because the text is really there. A 3D scene is only a picture, so they have nothing to read. Here is what a blind visitor can find out in each case."
    >
      <table className="compare">
        <caption className="sr-only">
          What a screen reader can tell a visitor about a 3D scene, with and without scene-narrator
        </caption>
        <thead>
          <tr>
            <th scope="col">A visitor asks</th>
            <th scope="col">Ordinary 3D scene</th>
            <th scope="col">With scene-narrator</th>
          </tr>
        </thead>
        <tbody>
          {questions.map((row) => (
            <tr key={row.ask}>
              <th scope="row">{row.ask}</th>
              <td className="is-without">
                <span className="compare-label" aria-hidden="true">
                  Ordinary 3D scene
                </span>
                No answer
              </td>
              <td className="is-with">
                <span className="compare-label" aria-hidden="true">
                  With scene-narrator
                </span>
                {row.answer ?? 'Starting up'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="source-line">
        {WEBGL_AVAILABLE
          ? 'What scene-narrator answers here is live, from the scene above.'
          : 'What scene-narrator answers here was recorded from the delivery yard.'}{' '}
        "Ordinary" means a scene whose developer has added nothing for screen readers.
      </p>

      <h3 className="block-heading">Who it helps</h3>
      <dl className="helps">
        {HELPS.map((group) => (
          <div key={group.who}>
            <dt>{group.who}</dt>
            <dd>{group.how}</dd>
          </div>
        ))}
      </dl>

      <h3 className="block-heading">Why not just label everything?</h3>
      <div className="prose">
        <p>
          The usual fix is a hidden label for every object, rewritten as it moves. A thousand
          objects then become a list of a thousand items with no headings in it, and{' '}
          <a href={SURVEY.url}>{SURVEY.headingUsersPct}% of screen reader users</a> surveyed find
          their way around a long page by its headings. So this library groups the scene first.
        </p>
      </div>

      <Fold summary="How it decides what to say">
        <ol className="steps">
          {STEPS.map((step) => (
            <li key={step.name}>
              <h3>{step.name}</h3>
              <p>{step.body}</p>
              <a className="file-link" href={SOURCE(step.file)}>
                {step.file}
              </a>
            </li>
          ))}
        </ol>
        <p className="source-line">
          In technical terms: a canvas adds nothing to the browser's accessibility tree, so an
          interactive WebGL scene on its own fails WCAG 4.1.2. The library keeps a small tree inside
          the canvas element and makes one DOM write per area whose meaning changed. Survey:{' '}
          {SURVEY.name}, {SURVEY.respondents.toLocaleString('en-GB')} respondents.
        </p>
      </Fold>
    </Line>
  )
}
