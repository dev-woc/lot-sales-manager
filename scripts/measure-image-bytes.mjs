#!/usr/bin/env node
// WAY-158: measure image transfer for /vehicles and one detail page at a
// 375px mobile viewport, and check that no rendered <img> is over-fetched
// (naturalWidth > 2x clientWidth at DPR 1).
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

// Headless by default -- never headed, never page.pause().
const browser = await chromium.launch()
let failed = false
try {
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

    // With `w` srcset descriptors, el.naturalWidth is density-corrected
    // (pixel width / (w / sizes)), which would hide over-fetching. Re-decode
    // currentSrc in a plain Image (density 1, served from cache) to get the
    // true pixel width of the bytes that were downloaded.
    const rendered = await page.$$eval('img', (els) =>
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

    const overBytes = total >= maxBytes
    console.log(`\n${path}`)
    console.log(
      `  image bytes: ${fmt(total)} across ${images.length} responses ` +
        `(limit < ${fmt(maxBytes)}) ${overBytes ? 'FAIL' : 'ok'}`,
    )
    for (const i of images) console.log(`    ${i.bytes}\t${i.url.replace(BASE, '')}`)
    if (overBytes) failed = true

    console.log(`  rendered imgs (naturalWidth / clientWidth, limit ${MAX_RATIO}x):`)
    for (const r of rendered) {
      const ratio = r.naturalWidth / r.clientWidth
      const bad = ratio > MAX_RATIO
      if (bad) failed = true
      console.log(
        `    ${bad ? 'FAIL' : 'ok  '} ${r.naturalWidth}/${r.clientWidth} = ` +
          `${ratio.toFixed(2)}x  ${r.src.replace(BASE, '')}`,
      )
    }
    await context.close()
  }
} finally {
  await browser.close()
}

console.log(failed ? '\nRESULT: FAIL' : '\nRESULT: PASS')
process.exit(failed ? 1 : 0)
