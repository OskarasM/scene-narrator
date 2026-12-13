/**
 * Everything about the three scenes that is not geometry.
 *
 * This file imports nothing from Three.js, and that is its entire reason for
 * existing. The controls need the scene names and object counts, the live
 * poller needs the counts, and the transcript needs the narrator label; if any
 * of those reached for a module that imports Three, the whole engine landed in
 * the entry chunk and the page could not paint a word until a megabyte had
 * parsed. Splitting the canvas out achieved nothing until this was split out
 * first.
 *
 * It also owns the numbers the page quotes. The object counts are stated on
 * screen, so they are defined once here and the scene bodies read them, rather
 * than being written down twice and drifting apart.
 */

import type { RegionDefinition } from 'scene-narrator'

export type SceneId = 'yard' | 'configurator' | 'particles'

export interface SceneMeta {
  id: SceneId
  title: string
  /** Described objects in this scene. Quoted on the page, so it has to be the
   *  real number rather than a round one. */
  objects: number
  /** Why a visitor should try this one, in one line. It sits on the picker. */
  reason: string
  /** Which half of the grouping API this scene exercises. The page says so,
   *  because "auto" being a fallback rather than the point is easy to miss. */
  regionSource: 'auto' | 'author'
  narrator: {
    label: string
    regions: 'auto' | RegionDefinition[]
    units: string
  }
  camera: {
    position: [number, number, number]
    /** What it looks at. */
    target: [number, number, number]
    fov: number
  }
}

/* ---- The delivery yard ---- */

export const VAN_COUNT = 24
export const YARD_EXTENT = 30

/* ---- The configurator ---- */

export const MATERIALS = ['brushed steel', 'matte black', 'oak veneer', 'brass'] as const

export interface Part {
  id: string
  label: string
  role: string
  /** World position of the part, which is what puts it in a region. */
  at: [number, number, number]
}

export const PARTS: Part[] = [
  { id: 'base', label: 'Base', role: 'part', at: [0, 0.12, 0] },
  { id: 'switch', label: 'Switch', role: 'control', at: [0.5, 0.2, 0.42] },
  { id: 'lower-arm', label: 'Lower arm', role: 'part', at: [0, 1.05, 0] },
  { id: 'upper-arm', label: 'Upper arm', role: 'part', at: [0.72, 2.02, 0] },
  { id: 'shade', label: 'Shade', role: 'part', at: [1.58, 2.45, 0] },
  { id: 'bulb', label: 'Bulb', role: 'part', at: [1.58, 2.12, 0] },
]

// Boxes wide in x and z and split in y, because a lamp is a vertical thing and
// these three names are the three heights a person thinks of it in.
export const LAMP_REGIONS: RegionDefinition[] = [
  ['base', 'The base and its switch', -1, 0.6],
  ['arm', 'The arm', 0.6, 2.2],
  ['head', 'The head', 2.2, 6],
].map(([id, heading, low, high]) => ({
  id: id as string,
  heading: heading as string,
  min: { x: -6, y: low as number, z: -6 },
  max: { x: 6, y: high as number, z: 6 },
}))

/* ---- The particle field ---- */

export const PARTICLE_COUNT = 4000
export const FIELD_EXTENT = 60

/**
 * How finely the automatic grid splits a scene: the whole of it, or three rows
 * of three.
 *
 * Those two are offered because they are the two the library names correctly.
 * Its grid is square and its names are thirds of a compass, so two rows of two
 * calls the south-east corner "the centre", and four rows of four gives several
 * areas the same heading. Nine is also what the library's default of six
 * rounds up to.
 */
export const AREA_CHOICES = [1, 9] as const
export type AreaChoice = (typeof AREA_CHOICES)[number]
export const DEFAULT_AREAS: AreaChoice = 9

/**
 * Three scenes, one narrator, in the order they make the argument: the shape
 * the library was designed for, the shape an audit actually turns up, and the
 * shape that has no alternative at all.
 */
export const SCENES: readonly SceneMeta[] = [
  {
    id: 'yard',
    title: 'Delivery yard',
    objects: VAN_COUNT,
    reason: 'Try it to check the words against the picture: 24 vans, and the paler ones are parked.',
    regionSource: 'auto',
    narrator: { label: 'Delivery yard', regions: 'auto', units: 'metres' },
    // Far enough back to see every corner, so a count in a sentence can be
    // checked against the picture.
    camera: { position: [0, 24, 44], target: [0, 0, 12], fov: 64 },
  },
  {
    id: 'configurator',
    title: 'Product configurator',
    objects: PARTS.length,
    reason: 'Try it to see a product page say which part of a lamp is selected.',
    regionSource: 'author',
    narrator: { label: 'Task lamp configurator', regions: LAMP_REGIONS, units: 'metres' },
    camera: { position: [4.2, 3.1, 4.6], target: [0.5, 1.3, 0], fov: 45 },
  },
  {
    id: 'particles',
    title: 'Particle field',
    objects: PARTICLE_COUNT,
    reason: 'Try it to see 4,000 drifting specks summed up in a few sentences.',
    regionSource: 'auto',
    narrator: { label: 'Particle field', regions: 'auto', units: 'metres' },
    camera: { position: [0, 46, 96], target: [0, 0, 0], fov: 50 },
  },
]

export const sceneById = (id: SceneId): SceneMeta =>
  SCENES.find((scene) => scene.id === id) ?? SCENES[0]
