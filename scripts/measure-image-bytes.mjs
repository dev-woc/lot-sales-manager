#!/usr/bin/env node
// WAY-158 acceptance measurement.
//
// 1. Byte budget: total image bytes on the initial load of /vehicles (< 2 MB)
//    and a detail page (< 3 MB) at a 375px mobile viewport, DPR 1.
// 2. Over-fetch sweep: at every width in RATIO_VIEWPORTS (DPR 1, page scrolled
//    so every lazy image loads) no rendered <img> may have
//    naturalWidth > 2x clientWidth, and no <img> may request the original
//    (no `w`) or a width above 800. The full-size view is a link (<a href
//    "?w=1600">), never an <img>, so it is not fetched here.
//
// Usage:
//   npm run build && npm start         # in another shell
//   node scripts/measure-image-bytes.mjs [baseUrl]   # default http://localhost:3000
//
// Playwright is NOT a project dependency. Run with one already on the path,
// or via:  npx -y -p playwright@latest node scripts/measure-image-bytes.mjs
// (Chromium for that Playwright version must be installed:
//  npx -y playwright@latest install chromium). Always runs headless.
//
// Exit codes: 0 all thresholds met, 1 a threshold broken, 2 setup error.

const BASE = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '')
const VIEWPORT = { width: 375, height: 812 }
const MB = 1024 * 1024
const PAGES = [
  { path: '/vehicles', maxBytes: 2 * MB },
  { path: '/vehicles/2013-honda-pilot-ex-l', maxBytes: 3 * MB },
]
const MAX_RATIO = 2
// Viewport widths for the naturalWidth/clientWidth sweep (DPR 1).
const RATIO_VIEWPORTS = [375, 439, 440, 500, 639, 640, 700, 768, 1024, 1280]
const MAX_IMG_W = 800

// Resolve playwright from the project, or from an `npx -p playwright` temp
// install (which only exposes itself via a node_modules/.bin entry on PATH;
// bare ESM imports don't consult PATH or NODE_PATH).
async function loadPlaywright() {
  try {
    return await import('playwright')
  } catch {}
  const { createRequire } = await import('node:module')
  const { delimiter, join, sep } = await import('node:path')
  const { pathToFileURL } = await import('node:url')
  const binSuffix = `${sep}node_modules${sep}.bin`
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    if (!dir.endsWith(binSuffix)) continue
    try {
      const req = createRequire(join(dir, '..', 'noop.js'))
      return await import(pathToFileURL(req.resolve('playwright')).href)
    } catch {}
  }
  return null
}

// Returns { src, naturalWidth, clientWidth } for every loaded, visible <img>.
// With `w` srcset descriptors, el.naturalWidth is density-corrected
// (pixel width / (w / sizes)), which would hide over-fetching. Re-decode
// currentSrc in a plain Image (density 1, served from cache) to get the
// true pixel width of the bytes that were downloaded.
function measureRendered(page) {
  return page.$$eval('img', (els) =>
    Promise.all(
      els
        .filter((el) => el.complete && el.naturalWidth > 0 && el.clientWidth > 0)
        .map(async (el) => {
          const src = el.currentSrc || el.src
          const probe = new Image()
          probe.src = src
          await probe.decode().catch(() => {})
          return {
            src,
            naturalWidth: probe.naturalWidth || el.naturalWidth,
            clientWidth: el.clientWidth,
          }
        }),
    ),
  )
}

// Scroll to the bottom in viewport-sized steps so lazy images start loading,
// then wait for the network and for every <img> to finish decoding.
async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.max(200, window.innerHeight - 100)
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 100))
    }
    window.scrollTo(0, document.documentElement.scrollHeight)
  })
  await page.waitForLoadState('networkidle')
  await page.evaluate(() =>
    Promise.all(
      [...document.images].map((img) =>
        img.complete ? null : img.decode().catch(() => {}),
      ),
    ),
  )
}

const pw = await loadPlaywright()
const chromium = pw?.chromium ?? pw?.default?.chromium
if (!chromium) {
  console.error(
    'playwright is not installed. Run with:\n' +
      '  npx -y -p playwright@latest node scripts/measure-image-bytes.mjs ' +
      BASE,
  )
  process.exit(2)
}

const fmt = (n) => `${(n / MB).toFixed(2)} MB (${n} bytes)`
const short = (url) => url.replace(BASE, '')

// Headless by default -- never headed, never page.pause().
const browser = await chromium.launch({ headless: true })
let failed = false
try {
  // --- 1. Byte budget at 375px, initial load -------------------------------
  for (const { path, maxBytes } of PAGES) {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: 1,
    })
    const page = await context.newPage()
    const pending = []
    page.on('response', (res) => {
      if (res.request().resourceType() !== 'image') return
      pending.push(
        res
          .body()
          .then((b) => ({ url: res.url(), bytes: b.length }))
          .catch(() => ({ url: res.url(), bytes: 0 })),
      )
    })

    const res = await page.goto(BASE + path, { waitUntil: 'networkidle' })
    if (!res || !res.ok()) {
      console.error(`${path}: HTTP ${res?.status() ?? 'no response'}`)
      failed = true
      await context.close()
      continue
    }
    const images = await Promise.all(pending)
    const total = images.reduce((s, i) => s + i.bytes, 0)
    const rendered = await measureRendered(page)

    const overBytes = total >= maxBytes
    console.log(`\n${path} @ ${VIEWPORT.width}px (initial load)`)
    console.log(
      `  image bytes: ${fmt(total)} across ${images.length} responses ` +
        `(limit < ${fmt(maxBytes)}) ${overBytes ? 'FAIL' : 'ok'}`,
    )
    for (const i of images) console.log(`    ${i.bytes}\t${short(i.url)}`)
    if (overBytes) failed = true

    console.log(`  rendered imgs (naturalWidth / clientWidth, limit ${MAX_RATIO}x):`)
    for (const r of rendered) {
      const ratio = r.naturalWidth / r.clientWidth
      const bad = ratio > MAX_RATIO
      if (bad) failed = true
      console.log(
        `    ${bad ? 'FAIL' : 'ok  '} ${r.naturalWidth}/${r.clientWidth} = ` +
          `${ratio.toFixed(2)}x  ${short(r.src)}`,
      )
    }
    await context.close()
  }

  // --- 2. Over-fetch sweep across viewport widths ---------------------------
  console.log(`\nnaturalWidth/clientWidth sweep (DPR 1, all images loaded, limit ${MAX_RATIO}x):`)
  let worstOverall = 0
  for (const width of RATIO_VIEWPORTS) {
    for (const { path } of PAGES) {
      const context = await browser.newContext({
        viewport: { width, height: 800 },
        deviceScaleFactor: 1,
      })
      const page = await context.newPage()
      const requested = []
      page.on('request', (req) => {
        if (req.resourceType() === 'image') requested.push(req.url())
      })
      const res = await page.goto(BASE + path, { waitUntil: 'networkidle' })
      if (!res || !res.ok()) {
        console.log(`  FAIL ${width}px ${path}: HTTP ${res?.status() ?? 'no response'}`)
        failed = true
        await context.close()
        continue
      }
      await scrollThrough(page)
      const rendered = await measureRendered(page)
      const imgCount = await page.$$eval('img', (els) => els.length)

      const problems = []
      if (rendered.length !== imgCount) {
        problems.push(`${imgCount - rendered.length} of ${imgCount} <img> did not load`)
      }
      let worst = { ratio: 0, src: '-', nw: 0, cw: 0 }
      for (const r of rendered) {
        const ratio = r.naturalWidth / r.clientWidth
        if (ratio > worst.ratio) {
          worst = { ratio, src: r.src, nw: r.naturalWidth, cw: r.clientWidth }
        }
        if (ratio > MAX_RATIO) {
          problems.push(
            `${r.naturalWidth}/${r.clientWidth} = ${ratio.toFixed(2)}x ${short(r.src)}`,
          )
        }
      }
      for (const url of new Set(requested)) {
        const w = new URL(url).searchParams.get('w')
        if (w === null || Number(w) > MAX_IMG_W) {
          problems.push(`<img> requested w=${w ?? '(none)'}: ${short(url)}`)
        }
      }
      if (problems.length) failed = true
      worstOverall = Math.max(worstOverall, worst.ratio)
      console.log(
        `  ${problems.length ? 'FAIL' : 'ok  '} ${String(width).padStart(4)}px ` +
          `${path}: ${rendered.length}/${imgCount} imgs, worst ` +
          `${worst.nw}/${worst.cw} = ${worst.ratio.toFixed(2)}x ${short(worst.src)}`,
      )
      for (const p of problems) console.log(`         ${p}`)
      await context.close()
    }
  }
  console.log(`  worst ratio overall: ${worstOverall.toFixed(2)}x`)
} finally {
  await browser.close()
}

console.log(failed ? '\nRESULT: FAIL' : '\nRESULT: PASS')
process.exit(failed ? 1 : 0)
