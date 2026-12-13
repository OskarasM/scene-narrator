// Everything on the page that is a fact about this project rather than a fact
// about the layout. Kept apart so the sections stay presentational and the two
// sibling sites can copy a section without dragging this repo's strings along.

export const REPO_URL = 'https://github.com/OskarasM/scene-narrator'
export const SOURCE = (path: string) => `${REPO_URL}/blob/main/${path}`
export const NPM_URL = 'https://www.npmjs.com/package/scene-narrator'
export const INSTALL_COMMAND = 'npm i scene-narrator'

export const BRAND = ['scene', 'narrator'] as const

export const NAV = [
  { href: '#silence', label: 'Why' },
  { href: '#cost', label: 'Speed' },
  { href: '#nvda', label: 'Testing' },
  { href: '#use', label: 'Use it' },
  { href: '#limits', label: 'Limits' },
  { href: '#author', label: 'Author' },
] as const

/** The other two projects, each with what it does in one sentence. */
export const RELATED = [
  {
    href: 'https://three-dispose-guard.vercel.app',
    label: 'three-dispose-guard',
    about: 'Frees graphics memory without deleting models still in use.',
  },
  {
    href: 'https://realtime-3d-room.vercel.app',
    label: 'realtime-3d-room',
    about: 'A 3D room where visitors see each other move live.',
  },
] as const

export const AUTHOR = {
  name: 'Oskaras Margevicius',
  github: 'https://github.com/OskarasM',
  linkedin: 'https://www.linkedin.com/in/oskaras-margevicius/',
} as const

/**
 * The survey figure the whole grouping decision rests on.
 *
 * WebAIM Screen Reader User Survey #10, n=1,539: 71.6% of respondents named
 * headings as their first way of finding information on a long page. A flat
 * list of a thousand mirrored objects has no headings in it, which is why this
 * library groups before it does anything else.
 */
export const SURVEY = {
  headingUsersPct: 71.6,
  respondents: 1539,
  name: 'WebAIM Screen Reader User Survey #10',
  url: 'https://webaim.org/projects/screenreadersurvey10/',
} as const

/**
 * Frame time with a screen reader's accessibility support switched on.
 *
 * Every figure is the mean over three runs, from one file, so the three
 * columns were measured side by side: arm A is the bare scene, arm B is one
 * hidden label per object rewritten every frame, and arm E is this library.
 * Arm D in the same file is arm B mounted inside the canvas. It is not this
 * library, and an earlier version of this page quoted it as if it were, which
 * is why tests/site.spec.ts now checks this table against the file.
 */
export const FRAME_TIMES = {
  file: 'bench/results/full-2026-08-22T00-34-52-693Z.json',
  budgetMs: 16.7,
  headlineCount: 1000,
  rows: [
    { n: 100, bare: [0.4, 0.5], mirror: [3.1, 8.5], narrator: [0.4, 0.5] },
    { n: 500, bare: [0.6, 0.8], mirror: [27.9, 59.1], narrator: [0.7, 1.0] },
    { n: 1000, bare: [0.8, 1.1], mirror: [40.6, 87.3], narrator: [1.2, 1.5] },
    { n: 2000, bare: [1.3, 1.7], mirror: [138.4, 168.6], narrator: [2.1, 2.6] },
    { n: 5000, bare: [2.0, 2.4], mirror: [404.9, 489.6], narrator: [5.0, 9.2] },
  ],
} as const

/**
 * Measured by bench/partition.mjs, 200 evaluations after a warm-up. Grouping,
 * digesting and phrasing only, with no browser in it.
 */
export const PARTITION = {
  objects: 4000,
  msPerEvaluation: 0.521,
  script: 'bench/partition.mjs',
} as const

/**
 * The four areas of the delivery yard as NVDA read them, from
 * bench/results/nvda-demo.json. Shown, and read aloud, when this browser cannot
 * draw the scene, and labelled as recorded wherever they appear.
 */
export const RECORDED_AREAS = [
  {
    heading: 'The north-west of the scene',
    text: '6 vans, mostly parked, ahead, far away, including Van 1',
  },
  {
    heading: 'The south-west of the scene',
    text: '7 vans, mostly moving, ahead and to your left, some distance away',
  },
  {
    heading: 'The north-east of the scene',
    text: '5 vans, mostly moving, ahead, far away',
  },
  {
    heading: 'The south-east of the scene',
    text: '5 vans, mostly moving, ahead and to your right, some distance away',
  },
] as const
