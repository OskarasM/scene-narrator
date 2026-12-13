import { Line } from '../ui/Line'

/**
 * 00:33. What it cannot do.
 *
 * Every item is a real limitation that would otherwise be found by whoever
 * installed it.
 */

const LIMITS = [
  {
    title: 'One screen reader tested',
    body: 'Only NVDA, on Windows, in Chromium. VoiceOver and JAWS should be able to reach the same text, but nobody has checked.',
  },
  {
    title: 'It repeats the labels it is given',
    body: 'An object named "mesh_047" is read out as "mesh_047". Writing useful names is still the developer\'s job.',
  },
  {
    title: 'It does not know what matters',
    body: 'It can tell that a van moved. That an order was dispatched has to come from the application.',
  },
  {
    title: 'Automatic areas are a fallback',
    body: 'Without named areas, the best it can offer is compass directions. It can say "the north-west", but not that the loading bay is there.',
  },
  {
    title: 'The grid does not grow',
    body: 'Areas are fixed at the start so their names keep their meaning. Objects that wander off are counted in the nearest edge area.',
  },
  {
    title: 'Bigger scenes cost more per check',
    body: 'Every check looks at every described object. Checking less often spreads that cost out but does not remove it.',
  },
] as const

export function Limits() {
  return (
    <Line
      id="limits"
      stamp="00:33"
      title="What it cannot do"
      lede="Better to find these here than after installing it."
    >
      <ul className="limits">
        {LIMITS.map((limit) => (
          <li key={limit.title}>
            <h3>{limit.title}</h3>
            <p>{limit.body}</p>
          </li>
        ))}
      </ul>
    </Line>
  )
}
