import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { FRAME_TIMES, RECORDED_AREAS } from '../src/site'

/**
 * The accessibility floor, asserted rather than claimed.
 *
 * This is the same suite the two sibling sites run, held to the same bar, and
 * on this repository it carries more weight than on either of them: a library
 * that exists to make WebGL scenes reachable cannot ship a demo page that is
 * not. Everything here has to hold in all three engines, and everything except
 * the scene itself has to hold with no WebGL context at all, because that is
 * what a work laptop with hardware acceleration switched off looks like.
 */

const SECTIONS = ['scene', 'silence', 'cost', 'nvda', 'use', 'limits', 'author'] as const

test('@smoke the page loads and every section is present', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  const response = await page.goto('/')
  expect(response?.ok()).toBe(true)

  await expect(page.getByRole('heading', { level: 1 })).toContainText('screen reader')

  for (const id of SECTIONS) {
    await expect(page.locator(`#${id}`)).toBeVisible()
  }

  expect(errors).toEqual([])
})

/**
 * The scene either draws or explains itself.
 *
 * Headless Firefox on a CI runner has no WebGL. Before the guard existed, that
 * visitor got an uncaught Three.js error and a blank rectangle. One of these
 * two branches has to be true in every browser.
 */
test('the scene renders, or says why it cannot', async ({ page }) => {
  await page.goto('/')
  await settleViewport(page)

  const canvas = page.locator('.viewport canvas')
  const refused = page.getByRole('heading', { name: /cannot draw the 3D scene/i })

  if (await canvas.count()) {
    await expect(canvas).toBeVisible()
    await expect(refused).toHaveCount(0)
  } else {
    await expect(refused).toBeVisible()
    // The point of the notice is that the rest of the page is still worth
    // reading, so the rest of the page had better still be there.
    await expect(page.locator('#cost')).toBeVisible()
    await expect(page.locator('#nvda')).toBeVisible()
  }
})

test('has no serious WCAG 2 A or AA violations', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'The full accessibility scan runs in Chromium.')

  await page.goto('/')
  await settleViewport(page)
  // Folded content is still content, and axe does not look inside a closed one.
  await page.evaluate(() =>
    document.querySelectorAll('details').forEach((node) => (node.open = true)),
  )
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  )

  expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([])
})

test('the skip link is the first thing a keyboard reaches and it works', async ({
  page,
  browserName,
}) => {
  await page.goto('/')
  const skip = page.getByRole('link', { name: /skip to main content/i })

  // WebKit leaves links out of the tab order until the reader turns on "press
  // Tab to highlight each item on a webpage", which is off by default and is a
  // browser preference rather than anything this page decides. It lands on the
  // first button instead. Everywhere else the very first Tab has to arrive
  // here, and it is the first element in the document in all three.
  if (browserName !== 'webkit') {
    await page.keyboard.press('Tab')
    await expect(skip).toBeFocused()
  }

  await skip.focus()
  await expect(skip).toBeFocused()
  await skip.press('Enter')
  await expect(page.locator('#main')).toBeInViewport()
})

/**
 * This site named two font families and fetched neither for its first three
 * months. document.fonts.check() is no good for catching that: it returns true
 * for a family with no @font-face rule at all, because the text renders
 * perfectly well in a fallback. Read the FontFaceSet instead.
 */
test('the three faces are actually fetched and loaded, not just named', async ({ page }) => {
  const fontResponses: { url: string; status: number }[] = []
  page.on('response', (response) => {
    if (response.url().endsWith('.woff2')) {
      fontResponses.push({ url: response.url(), status: response.status() })
    }
  })

  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)

  const faces = await page.evaluate(() =>
    [...document.fonts].map((face) => ({ family: face.family, status: face.status })),
  )
  // Firefox reports the family with the quotes from the @font-face descriptor
  // still attached, so it answers "Literata" where Chromium and WebKit answer
  // Literata. Strip them before comparing, or this passes in two browsers and
  // fails in the third for no reason to do with fonts.
  const present = faces
    .filter((face) => face.status === 'loaded')
    .map((face) => face.family.replace(/^["']|["']$/g, ''))
  const loaded = (family: string) => present.includes(family)

  expect(loaded('Literata'), `display face missing. Present: ${present.join(', ')}`).toBe(true)
  expect(loaded('Commit Mono'), `chrome face missing. Present: ${present.join(', ')}`).toBe(true)
  expect(loaded('Atkinson Next'), `body face missing. Present: ${present.join(', ')}`).toBe(true)

  expect(fontResponses.length).toBeGreaterThan(0)
  for (const response of fontResponses) {
    expect(response.status, `${response.url} did not return 200`).toBe(200)
    // A font CDN would put visitor IP addresses on a third party, which is a
    // strange position for an accessibility project to take.
    expect(new URL(response.url).origin).toBe(new URL(page.url()).origin)
  }
})

/** Every link posted to LinkedIn or an application form unfurled blank until
 *  these existed, which is an expensive defect for work whose purpose is to be
 *  shared with employers. */
test('the social preview metadata is present and absolute', async ({ page }) => {
  await page.goto('/')

  const content = async (selector: string) =>
    page.locator(selector).first().getAttribute('content')

  expect(await content('meta[property="og:title"]')).toContain('scene-narrator')
  expect(await content('meta[property="og:description"]')).toBeTruthy()
  expect(await content('meta[property="og:image"]')).toMatch(/^https:\/\/.+\/og\.png$/)
  expect(await content('meta[name="twitter:card"]')).toBe('summary_large_image')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /^https:\/\//)
})

test('pinch zoom is not blocked', async ({ page }) => {
  await page.goto('/')
  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')
  expect(viewport).not.toMatch(/user-scalable\s*=\s*no/)
  expect(viewport).not.toMatch(/maximum-scale/)
})

for (const width of [375, 390, 768, 1024, 1440]) {
  test(`nothing overflows the page horizontally at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(() =>
      document.querySelectorAll('details').forEach((node) => (node.open = true)),
    )

    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1)
  })
}

test('every interactive target clears 44px at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 })
  await page.goto('/')

  const small = await page.evaluate(() => {
    const bad: string[] = []
    for (const el of document.querySelectorAll('button, a[href], input, summary, [role="button"]')) {
      const rect = el.getBoundingClientRect()
      // Skip anything not rendered, and the skip link, which is off screen
      // until it takes focus.
      if (rect.width === 0 || rect.height === 0) continue
      if (el.classList.contains('skip-link')) continue
      // WCAG 2.5.8 exempts a target that is inline in a sentence, because
      // making it 44px tall would break the line it sits in. Everything that
      // is its own control still has to clear the floor.
      if (el.matches('p a, li a, dd a, caption a, figcaption a')) continue
      if (rect.height < 44) {
        bad.push(`${el.tagName}.${el.className} is ${Math.round(rect.height)}px tall`)
      }
    }
    return bad
  })

  expect(small).toEqual([])
})

/** The rail is this site's structural device. If it stops being one
 *  continuous vertical line, the page is a different page. */
test('the transcript rail lines up across every section', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)

  const edges = await page.evaluate(() =>
    [...document.querySelectorAll('.stamp')].map((node) =>
      Math.round(node.getBoundingClientRect().right),
    ),
  )

  expect(edges.length).toBeGreaterThan(5)
  expect(new Set(edges).size, `rail edges disagree: ${edges.join(', ')}`).toBe(1)
})

/** Smaller than this and somebody is squinting at an accessibility project. */
test('no text on the page is smaller than 13px', async ({ page }) => {
  await page.goto('/')
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((node) => !node.closest('canvas, script, style, title'))
      .filter((node) => [...node.childNodes].some((c) => c.nodeType === 3 && c.textContent?.trim()))
      .filter((node) => parseFloat(getComputedStyle(node).fontSize) < 13)
      .map((node) => `${node.tagName}.${node.className}`),
  )
  expect(small).toEqual([])
})

/** The scene, its sentence and the way to hear it have to be seen together, or
 *  nobody connects one with the other. Checked at a small laptop and a phone. */
for (const [width, height, last] of [
  [1366, 768, '.listen-foot'],
  [390, 844, '.listen-foot'],
  // The same two with the browser's own bars taken off.
  [1366, 650, '.listen-foot'],
  // The button, or the note in its place where the browser has no voice.
  [390, 664, '.listen-foot > :first-child'],
] as const) {
  test(`the scene, its sentence and Hear it share the first screen at ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    await settleViewport(page)

    for (const selector of ['.viewport', '.spoken-line', last]) {
      const box = await page.locator(selector).boundingBox()
      expect(box, selector).not.toBeNull()
      expect(box!.y + box!.height, selector).toBeLessThanOrEqual(height)
    }
  })
}

test('the picture and its words sit in one frame and end on the same line', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await needsScene(page)
  await page.evaluate(() => document.fonts.ready)

  const at = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
    return {
      rows: box('.scene-actions').top - box('.listen-foot').top,
      ends: box('.scene-actions').bottom - box('.listen-foot').bottom,
      buttons: box('.control-buttons').top - (document.querySelector('.hear') ? box('.hear').top : box('.control-buttons').top),
    }
  })
  for (const [edge, gap] of Object.entries(at)) expect(Math.abs(gap), edge).toBeLessThanOrEqual(1)
})

/** The three scenes are the argument. A picker that silently keeps showing the
 *  first one would leave two thirds of it unmade. */
test('the scene picker offers three scenes and switching changes the narrator', async ({
  page,
}) => {
  await page.goto('/')
  await needsScene(page)

  const tabs = page.locator('.scene-tab')
  await expect(tabs).toHaveCount(3)
  await expect(tabs.first()).toHaveAttribute('aria-pressed', 'true')

  const configurator = page.getByRole('button', { name: /product configurator/i })
  await configurator.click()
  await expect(configurator).toHaveAttribute('aria-pressed', 'true')

  // Each one says why it is worth trying.
  await expect(tabs.locator('.scene-tab-reason')).toHaveCount(3)

  // The configurator names its own areas, so there is nothing to split.
  await expect(page.getByRole('button', { name: 'Nine areas' })).toBeDisabled()

  await expect.poll(() => headings(page)).toContain('Task lamp configurator')
})

test('the cadence dial is a real control with a hint a screen reader can reach', async ({
  page,
}) => {
  await page.goto('/')
  await needsScene(page)

  const cadence = page.locator('#cadence')
  await expect(cadence).toHaveAttribute('aria-describedby', 'cadence-hint')
  await expect(page.locator('#cadence-hint')).toBeVisible()
  await expect(page.locator('output[for="cadence"]')).toContainText('250ms')
  await expect(page.locator('#cadence-hint')).toContainText('4 times a second')
})

/**
 * Asserted against the tree rather than the buttons. The narrator can look
 * before React has described anything. When that fixed the grid at no size, the
 * same page gave four areas on one load and nine on the next.
 */
test('the split control changes how many areas are in the tree', async ({ page }) => {
  await page.goto('/')
  await needsScene(page)

  const areas = () => page.locator('.viewport canvas h3').allTextContents()
  await expect.poll(async () => (await areas()).length).toBe(9)
  expect(new Set(await areas()).size).toBe(9)

  await page.getByRole('button', { name: 'Four areas' }).click()
  await expect.poll(areas).toEqual([
    'The north-west of the scene',
    'The south-west of the scene',
    'The north-east of the scene',
    'The south-east of the scene',
  ])

  await page.getByRole('button', { name: 'One area' }).click()
  await expect.poll(areas).toEqual(['The scene'])
})

/** "1 van, mostly moving" was on this page. One of anything is not mostly. */
test('the live sentences only say "mostly" of some but not all', async ({ page }) => {
  await page.goto('/')
  await needsScene(page)
  await areasReady(page)

  for (const choice of ['Nine areas', 'Four areas']) {
    await page.getByRole('button', { name: choice }).click()
    for (let look = 0; look < 5; look++) {
      const lines = await page.locator('.viewport canvas [data-narrator-region] p').allTextContents()
      for (const line of lines) expect(line).not.toMatch(/^[12] vans?, mostly/)
      await page.waitForTimeout(400)
    }
  }
})

/** The right-hand column claims to be what the library wrote, so it is checked
 *  against the tree and not against itself. */
test('the comparison answers from the tree, not from a script', async ({ page }) => {
  await page.goto('/')
  await needsScene(page)
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.waitForTimeout(1000)

  const first = page.locator('.viewport canvas [data-narrator-region]').first()
  const heading = await first.locator('h3').textContent()
  const summary = await first.locator('p').textContent()
  await expect(page.locator('.compare .is-with').nth(1)).toContainText(`${heading}: ${summary}`)
  await expect(page.locator('.compare .is-without')).toHaveCount(4)
})

/** Hiding the picture must not hide the words, or it would be testing nothing. */
test('hiding the scene covers the picture and leaves the tree alone', async ({ page }) => {
  await page.goto('/')
  await needsScene(page)
  await areasReady(page)
  const before = await headings(page)

  await page.getByRole('button', { name: 'Hide the scene' }).click()
  await expect(page.locator('.viewport-cover')).toBeVisible()
  expect(await headings(page)).toEqual(before)

  await page.getByRole('button', { name: 'Show the scene' }).click()
  await expect(page.locator('.viewport-cover')).toHaveCount(0)
})

test('exploring by keyboard shows a sighted user where they are, until they leave', async ({
  page,
}) => {
  await page.goto('/')
  await needsScene(page)
  await areasReady(page)

  await page.getByRole('button', { name: 'Explore by keyboard' }).click()
  await expect(page.locator('.viewport-focused')).toBeVisible()
  await expect(page.locator('.listen-area')).toHaveText('The north-west of the scene')
  await page.waitForTimeout(600)
  await expect(page.locator('.viewport'), 'the scene scrolled away').toBeInViewport({ ratio: 1 })

  await page.keyboard.press('Enter')
  await expect(page.locator('.viewport-items li').first()).toContainText('van')
  await page.keyboard.press('Escape')
  await expect(page.locator('.viewport-items')).toHaveCount(0)

  // The ring has to go when focus does, and come back when it comes back, even
  // to the same area.
  await page.locator('#cadence').focus()
  await expect(page.locator('.viewport-focused')).toHaveCount(0)
  await page.getByRole('button', { name: 'Explore by keyboard' }).click()
  await expect(page.locator('.viewport-focused')).toBeVisible()
})

/**
 * The browser voice, against a stand-in that records what it was asked to say.
 *
 * CI has no voices installed, and what matters here is not how it sounds: it is
 * that it is silent until asked, says what the library wrote, never queues a
 * second sentence behind the first, and stops everywhere it promises to.
 */
test.describe('Hear it', () => {
  test.beforeEach(async ({ page }) => {
    await fakeSpeech(page)
    await page.goto('/')
  })

  const spoken = (page: Page) =>
    page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)
  const speaking = (page: Page) =>
    page.evaluate(() => (window as unknown as { active: number }).active)

  test('is silent until asked, then reads the sentences one at a time', async ({ page }) => {
    await needsScene(page)
    await page.waitForTimeout(1500)
    expect(await spoken(page)).toEqual([])

    await page.getByRole('button', { name: 'Hear it', exact: true }).click()
    await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(2)
    expect((await spoken(page))[0]).toMatch(/^The north-west of the scene\. \d+ vans?, /)

    const most = await page.evaluate(() => (window as unknown as { most: number }).most)
    expect(most, 'two sentences were in the air at once').toBe(1)
  })

  test('shows the sentence it is reading', async ({ page }) => {
    await needsScene(page)
    await areasReady(page)
    await page.getByRole('button', { name: 'Hear it', exact: true }).click()
    await expect(page.locator('.listen-label')).toHaveText('Reading aloud')
    await expect(page.locator('.listen-area')).toHaveText('The north-west of the scene')
  })

  for (const [how, stop] of [
    ['its own button', (page: Page) => page.getByRole('button', { name: 'Stop the voice' }).click()],
    ['Escape', (page: Page) => page.keyboard.press('Escape')],
    ['focus entering the scene', (page: Page) => page.locator('.enter-scene').click()],
    ['scrolling away', (page: Page) => page.locator('#limits').scrollIntoViewIfNeeded()],
  ] as const) {
    test(`stops on ${how}`, async ({ page }) => {
      await needsScene(page)
      await areasReady(page)
      await page.getByRole('button', { name: 'Hear it', exact: true }).click()
      await expect.poll(() => speaking(page)).toBe(1)

      await stop(page)
      await expect(page.getByRole('button', { name: 'Hear it', exact: true })).toBeVisible()
      expect(await speaking(page)).toBe(0)
      const said = (await spoken(page)).length
      await page.waitForTimeout(1200)
      expect((await spoken(page)).length).toBe(said)
    })
  }

  test('says it is not a screen reader, where a screen reader will find it', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Hear it', exact: true })
    await expect(button).toHaveAttribute('aria-describedby', 'hear-note')
    await expect(page.locator('#hear-note')).toContainText('not a screen reader')
  })
})

test('a browser with no voice says so instead of offering a dead button', async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as unknown as Record<string, unknown>).speechSynthesis
    delete (Window.prototype as unknown as Record<string, unknown>).speechSynthesis
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Hear it', exact: true })).toHaveCount(0)
  await expect(page.locator('.listen-foot')).toContainText('no built-in voice')
})

/** The page must not talk over the thing it demonstrates. The library's own live
 *  region is inside the canvas; nothing outside it may repeat those sentences. */
test('no live region outside the canvas repeats what the library says', async ({ page }) => {
  await page.goto('/')
  await needsScene(page)
  await areasReady(page)

  const live = await page.evaluate(() =>
    [...document.querySelectorAll('[aria-live], [role="status"], [role="alert"], [role="log"]')]
      .filter((node) => !node.closest('canvas'))
      .map((node) => node.className),
  )
  expect(live).toEqual([])
})

test('reduced motion starts the scene paused and says why', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await needsScene(page)
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible()
  await expect(page.locator('.control-note')).toContainText('asks for less motion')
  // Paused is not silent: the sentences describe the scene standing still.
  await areasReady(page)
})

/** Every measured claim on this page has to survive the scene not running,
 *  because CI has no WebGL and an employer might have none either. */
test('the recorded measurements are on the page whether or not the scene runs', async ({
  page,
}) => {
  await page.goto('/')

  await expect(page.locator('#cost .bars')).toContainText('40.6 ms')
  await expect(page.locator('#cost .bars')).toContainText('1.2 ms')
  await expect(page.locator('#cost .data-table')).toHaveCount(1)
  await expect(page.locator('#cost')).toContainText('bench/partition.mjs')

  await expect(page.locator('#nvda pre')).toHaveCount(3)
  await expect(page.locator('#nvda')).toContainText('VoiceOver and JAWS are still untested')
  await expect(page.locator('#nvda .verdict.is-untested')).toHaveCount(3)
})

/**
 * The published numbers against the file they came from.
 *
 * This page once showed arm D, a different experiment, in the column headed
 * with this library's name. Every figure was real and the table was wrong, and
 * nothing that read the page could have noticed.
 */
test('the frame times match the committed results file', () => {
  const { runs } = JSON.parse(readFileSync(`../${FRAME_TIMES.file}`, 'utf8')) as {
    runs: {
      browser: string
      forcedAccessibility: boolean
      arm: string
      n: number
      frameTimeMs: { p95: number; p99: number }
    }[]
  }
  const mean = (arm: string, n: number, key: 'p95' | 'p99') => {
    const cell = runs.filter(
      (run) =>
        run.browser === 'chromium' && run.forcedAccessibility && run.arm === arm && run.n === n,
    )
    expect(cell.length, `${arm} at ${n}`).toBe(3)
    const total = cell.reduce((sum, run) => sum + run.frameTimeMs[key], 0)
    return Math.round((total / cell.length) * 10) / 10
  }

  for (const row of FRAME_TIMES.rows) {
    for (const [arm, shown] of [
      ['A', row.bare],
      ['B', row.mirror],
      ['E', row.narrator],
    ] as const) {
      expect([mean(arm, row.n, 'p95'), mean(arm, row.n, 'p99')], `${arm} at ${row.n}`).toEqual([
        ...shown,
      ])
    }
  }
})

test('every NVDA line on the page is in the committed recording', async ({ page }) => {
  const { transcripts } = JSON.parse(
    readFileSync('../bench/results/nvda-demo.json', 'utf8'),
  ) as { transcripts: Record<string, string[]> }
  const recorded = Object.values(transcripts).flat()

  await page.goto('/')
  const shown = (await page.locator('#nvda pre').allTextContents()).flatMap((t) => t.split('\n'))
  expect(shown.length).toBeGreaterThan(10)
  for (const line of [...shown, ...RECORDED_AREAS.map((area) => area.text)]) {
    expect(recorded, line).toContain(line)
  }
})

test('the page ends by saying who built it and how to reach them', async ({ page }) => {
  await page.goto('/')
  const author = page.locator('#author')
  await expect(author.getByRole('heading', { level: 2 })).toHaveText(
    'Built by Oskaras Margevicius',
  )
  await expect(author.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
    'href',
    'https://www.linkedin.com/in/oskaras-margevicius/',
  )
  await expect(author.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/OskarasM',
  )
  // The full write-up is linked from the section for developers.
  await expect(page.locator('#use').getByRole('link', { name: 'GUIDE.md' })).toHaveAttribute(
    'href',
    /GUIDE\.md/,
  )
})

test('the footer links to both sibling projects', async ({ page }) => {
  await page.goto('/')
  const footer = page.locator('.site-footer')

  await expect(footer.getByRole('link', { name: 'three-dispose-guard' })).toHaveAttribute(
    'href',
    /three-dispose-guard/,
  )
  await expect(footer.getByRole('link', { name: 'realtime-3d-room' })).toHaveAttribute(
    'href',
    /realtime-3d-room/,
  )
})

/** The three tests below are the same in all three repositories, like the parts
 *  they cover. */
test('a narrow screen keeps the section links behind a Menu button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Menu' })
  const menu = page.locator('#site-menu')
  const first = menu.getByRole('link').first()
  const top = () => page.locator('h1').evaluate((node) => node.getBoundingClientRect().top)

  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(menu).toBeHidden()

  // It opens over the page, so nothing underneath moves.
  const before = await top()
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(first).toBeVisible()
  expect(await top()).toBe(before)
  expect((await first.boundingBox())!.height).toBeGreaterThanOrEqual(44)

  // Nothing on the page is drawn over it.
  const covered = await menu.evaluate((nav) =>
    [...nav.querySelectorAll('a')].filter((link) => {
      const box = link.getBoundingClientRect()
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      return hit !== link
    }).length,
  )
  expect(covered).toBe(0)

  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(button).toBeFocused()

  // A press elsewhere, and the keyboard moving on, both close it.
  await button.click()
  await expect(menu).toBeVisible()
  await page.mouse.click(5, 800)
  await expect(menu).toBeHidden()
  await button.click()
  await page.locator('.header-link').focus()
  await expect(menu).toBeVisible()
  await page.locator('.skip-link').focus()
  await expect(menu).toBeHidden()

  // Choosing a section goes there.
  await button.click()
  const target = await first.getAttribute('href')
  await first.click()
  await expect(menu).toBeHidden()
  await expect(page.locator(target!)).toBeInViewport()

  // And on a wide screen the links are simply there.
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(button).toBeHidden()
  await expect(first).toBeVisible()
})

test('the author block has the same links, and the footer says what the other projects do', async ({
  page,
}) => {
  await page.goto('/')
  const links = page.locator('#author .author-links a')
  expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual([
    'https://www.linkedin.com/in/oskaras-margevicius/',
    'https://github.com/OskarasM',
    'https://github.com/OskarasM/scene-narrator',
    'https://www.npmjs.com/package/scene-narrator',
  ])

  const related = page.getByRole('navigation', { name: 'Related projects' }).getByRole('listitem')
  await expect(related).toHaveText([
    'three-dispose-guardFrees graphics memory without deleting models still in use.',
    'realtime-3d-roomA 3D room where visitors see each other move live.',
  ])
})

test('a code block can be reached and scrolled from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
  const code = page.locator('.quickstart-code pre').first()
  await expect(code).toHaveAttribute('tabindex', '0')
  await expect(code).toHaveAttribute('aria-label', /scrollable$/)
  await code.focus()
  await expect(code).toBeFocused()
  await expect(code).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => code.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0)
})

/**
 * The same page on a machine that will not give up a WebGL context.
 *
 * Worth its own test rather than leaving it to whichever CI browser happens to
 * lack one: the sibling site had a layout bug on exactly this path that
 * reached CI because the only browser exercising it was the one nobody was
 * looking at.
 */
test('the page still holds its layout when WebGL is refused', async ({ page }) => {
  await refuseWebgl(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)

  await expect(
    page.getByRole('heading', { name: /cannot draw the 3D scene/i }),
  ).toBeVisible()
  await expect(page.locator('.viewport canvas')).toHaveCount(0)

  // Recorded sentences, labelled as recorded, and no controls for a scene that
  // is not there.
  await expect(page.locator('.listen-label')).toHaveText('Recorded from the delivery yard')
  await expect(page.locator('.spoken-line')).toHaveText(RECORDED_AREAS[0].text)
  await expect(page.locator('#silence')).toContainText('recorded from the delivery yard')
  await expect(page.locator('.scene-tab')).toHaveCount(0)

  const edges = await page.evaluate(() =>
    [...document.querySelectorAll('.stamp')].map((node) =>
      Math.round(node.getBoundingClientRect().right),
    ),
  )
  expect(new Set(edges).size, `rail edges disagree: ${edges.join(', ')}`).toBe(1)

  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1)
})

/**
 * Wait for the viewport to resolve one way or the other.
 *
 * The canvas is in a lazily imported chunk, so between first paint and the
 * chunk arriving the viewport holds neither a canvas nor the refusal notice.
 * Without this, a test that asks "is there a canvas?" straight after goto gets
 * "no" in every browser and quietly skips itself, which is worse than failing.
 */
async function settleViewport(page: Page) {
  await page
    .locator('.viewport canvas, .viewport-refused')
    .first()
    .waitFor({ state: 'attached', timeout: 15_000 })
}

/** Skips where the browser has no WebGL, after giving the scene time to land. */
async function needsScene(page: Page) {
  await settleViewport(page)
  test.skip(
    (await page.locator('.viewport canvas').count()) === 0,
    'No WebGL context in this browser.',
  )
}

/** The headings the library has put inside the canvas. */
const headings = (page: Page) => page.locator('.viewport canvas :is(h2, h3)').allTextContents()

/** Until an area is in the tree. The scene's own title is there first, and the
 *  development server mounts it twice, so counting headings is not enough. */
const areasReady = (page: Page) =>
  expect(page.locator('.viewport canvas h3').first()).toBeAttached({ timeout: 10_000 })

async function fakeSpeech(page: Page) {
  await page.addInitScript(() => {
    const log = { spoken: [] as string[], active: 0, most: 0 }
    let current: { timer: ReturnType<typeof setTimeout>; utterance: Utterance } | null = null
    class Utterance {
      onstart?: () => void
      onend?: () => void
      onerror?: () => void
      lang = ''
      voice = null
      constructor(public text: string) {}
    }
    const synth = {
      getVoices: () => [],
      resume() {},
      cancel() {
        if (!current) return
        clearTimeout(current.timer)
        const { utterance } = current
        current = null
        log.active = 0
        // Real engines report a cancelled utterance, late. The page has to cope.
        setTimeout(() => utterance.onerror?.(), 0)
      },
      speak(utterance: Utterance) {
        log.spoken.push(utterance.text)
        log.active++
        log.most = Math.max(log.most, log.active)
        setTimeout(() => utterance.onstart?.(), 10)
        const timer = setTimeout(() => {
          current = null
          log.active--
          utterance.onend?.()
        }, 700)
        current = { timer, utterance }
      },
    }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance })
    for (const key of Object.keys(log) as (keyof typeof log)[]) {
      Object.defineProperty(window, key, { get: () => log[key] })
    }
  })
}

async function refuseWebgl(page: Page) {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (typeof type === 'string' && type.includes('webgl')) return null
      return (real as (...args: unknown[]) => unknown).call(this, type, ...rest)
    } as typeof real
  })
}

/**
 * The one thing this page claims that no other page in the set can.
 *
 * If the scene runs, the library has to actually write sentences into the
 * accessibility tree, and they have to be reachable as headings. This asserts
 * against the real tree, inside the canvas, not against the mirror shown in
 * the margin.
 */
test('the narrator puts real headings and sentences inside the canvas', async ({ page }) => {
  await page.goto('/')

  await needsScene(page)

  // Two cadences, so the first evaluation has certainly happened.
  await page.waitForTimeout(1200)

  const tree = await page.evaluate(() => {
    const node = document.querySelector('.viewport canvas')
    if (!node) return null
    return {
      headings: [...node.querySelectorAll('h2, h3')].map((h) => h.textContent?.trim() ?? ''),
      live: node.querySelector('[aria-live]') !== null,
    }
  })

  expect(tree).not.toBeNull()
  expect(tree!.headings.length, 'the narrator wrote no headings').toBeGreaterThan(1)
  expect(tree!.live, 'no live region for announcements').toBe(true)

  // And the same sentences reach the page, which is what the transcript claims.
  await expect(page.locator('.spoken-line')).not.toHaveText(/arrives in a moment/)
  await expect(page.locator('.transcript-body li').first()).toBeVisible()
})
