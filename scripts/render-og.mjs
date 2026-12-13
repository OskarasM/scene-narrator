// Draw the share image from the demo itself.
//
// The picture is the scene and the sentence is whatever the library wrote about
// it at that moment, read off the page, so the card cannot show a sentence the
// library did not produce.
//
// Run: cd demo && npm run build && npx vite preview --port 4199
// Then, from the repository root: node scripts/render-og.mjs http://localhost:4199/

import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const url = process.argv[2] ?? 'http://localhost:4199/'
const OUT = 'demo/public/og.png'

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
await page.goto(url)
await page.locator('.viewport canvas').waitFor()
await page.waitForTimeout(4000)
await page.getByRole('button', { name: 'Pause' }).click()
await page.waitForTimeout(500)

const heading = await page.locator('.listen-area').innerText()
const sentence = await page.locator('.spoken-line').innerText()
const scene = (await page.locator('.viewport').screenshot()).toString('base64')
const mark = readFileSync('demo/public/favicon.svg', 'utf8')
const font = (file) => readFileSync(`demo/public/fonts/${file}`).toString('base64')

const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await card.setContent(`<style>
  @font-face { font-family: Display; src: url(data:font/woff2;base64,${font('literata-var.woff2')}); font-weight: 200 900 }
  @font-face { font-family: Body; src: url(data:font/woff2;base64,${font('atkinson-next-var.woff2')}); font-weight: 200 800 }
  @font-face { font-family: Mono; src: url(data:font/woff2;base64,${font('commit-mono-600.woff2')}) }
  * { box-sizing: border-box; margin: 0 }
  body { width: 1200px; height: 630px; padding: 48px 64px; background: #faf8f4; color: #14120e; font-family: Body }
  header { display: flex; align-items: center; gap: 14px; height: 40px; font: 26px Mono; letter-spacing: -0.03em }
  header svg { width: 40px; height: 40px }
  header b { font-weight: inherit; color: #a4531c }
  header small { margin-left: auto; font: 24px Body; letter-spacing: 0; color: #5f5a4f }
  h1 { margin: 22px 0 26px; font: 700 52px/1.1 Display; letter-spacing: -0.014em; white-space: nowrap }
  main { display: grid; grid-template-columns: 1.35fr 1fr; height: 388px; border: 1px solid #ddd6c8 }
  .scene { background: url(data:image/png;base64,${scene}) center / cover }
  .words { padding: 26px 28px; border-left: 1px solid #ddd6c8 }
  .words p { font: 700 22px/1.35 Body }
  .words q { quotes: none; display: block; margin-top: 8px; font: 400 39px/1.2 Display; letter-spacing: -0.014em; color: #a4531c }
</style>
<header>${mark}<span>scene<b>narrator</b></span><small>Built by Oskaras Margevicius</small></header>
<h1>A screen reader can hear this scene move</h1>
<main><div class="scene"></div><div class="words"><p></p><q></q></div></main>`)
await card.locator('.words p').evaluate((node, text) => (node.textContent = text), heading)
await card.locator('.words q').evaluate((node, text) => (node.textContent = text), sentence)
await card.evaluate(() => document.fonts.ready)

const png = await card.screenshot()
writeFileSync(OUT, png)
console.log(`${OUT} ${png.length} bytes: ${heading}. ${sentence}`)
await browser.close()
