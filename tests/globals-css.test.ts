import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// WAY-157: CSS contract for the /vehicles card grid.

/**
 * Parse top-level CSS rules (ignoring anything nested inside an at-rule block
 * such as @media) into a map of normalized selector -> declaration bodies in
 * source order. Comma-separated selector lists register under each selector.
 */
function topLevelRules(css: string): Map<string, string[]> {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules = new Map<string, string[]>()
  let i = 0
  while (i < src.length) {
    const open = src.indexOf('{', i)
    if (open === -1) break
    const prelude = src.slice(i, open).trim()
    // Find the matching close brace, tracking depth.
    let depth = 1
    let j = open + 1
    while (j < src.length && depth > 0) {
      if (src[j] === '{') depth++
      else if (src[j] === '}') depth--
      j++
    }
    const body = src.slice(open + 1, j - 1)
    if (!prelude.startsWith('@')) {
      const normBody = body.replace(/\s+/g, ' ').trim().toLowerCase()
      for (const sel of prelude.split(',')) {
        const key = sel.replace(/\s+/g, ' ').trim()
        if (!key) continue
        const list = rules.get(key) ?? []
        list.push(normBody)
        rules.set(key, list)
      }
    }
    i = j
  }
  return rules
}

/** Normalize a `prop: value` pair (or declaration) for comparison: drop all spaces. */
const norm = (decl: string) => decl.replace(/\s+/g, '').toLowerCase()

/** Split a declaration body into normalized `prop:value` entries. */
const decls = (body: string) =>
  body
    .split(';')
    .map(norm)
    .filter(Boolean)

/** All normalized declarations across every top-level rule for a selector. */
const allDecls = (rules: Map<string, string[]>, selector: string) =>
  (rules.get(selector) ?? []).flatMap(decls)

const cssPath = join(process.cwd(), 'app/globals.css')
const css = readFileSync(cssPath, 'utf8')
const rules = topLevelRules(css)

describe('topLevelRules helper', () => {
  it('collects top-level rules, splits selector lists and excludes @media-nested rules', () => {
    const sample = `
      /* comment { .ignored { color: red } } */
      html,
      body { margin : 0 ; }
      .a   .b { aspect-ratio:4/3; }
      @media (min-width: 40rem) {
        .a .b { aspect-ratio: 16 / 9; }
        .only-in-media { display: none; }
      }
      .a .b { Display: Block; }
    `
    const r = topLevelRules(sample)
    expect(r.get('html')).toEqual(['margin : 0 ;'])
    expect(r.get('body')).toEqual(['margin : 0 ;'])
    expect(r.has('.ignored')).toBe(false)
    expect(r.has('.only-in-media')).toBe(false)
    expect(r.get('.a .b')).toEqual(['aspect-ratio:4/3;', 'display: block;'])
    expect(allDecls(r, '.a .b')).toContain(norm('aspect-ratio: 4 / 3'))
    expect(allDecls(r, '.a .b')).not.toContain(norm('aspect-ratio: 16 / 9'))
    expect(allDecls(r, 'html')).toContain('margin:0')
  })
})

describe('app/globals.css (WAY-157)', () => {
  it('no longer hides horizontal overflow', () => {
    expect(css.replace(/\s+/g, '')).not.toContain('overflow-x:hidden')
  })

  it('html/body do not clamp max-width to 100vw', () => {
    expect(allDecls(rules, 'html')).not.toContain('max-width:100vw')
    expect(allDecls(rules, 'body')).not.toContain('max-width:100vw')
  })

  it('.vehicle-grid is a responsive auto-fill grid with no list styling', () => {
    const d = allDecls(rules, '.vehicle-grid')
    expect(d).toContain(norm('display: grid'))
    expect(d).toContain(norm('grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr))'))
    expect(d).toContain(norm('list-style: none'))
    expect(d).toContain(norm('padding: 0'))
  })

  it('first top-level .vehicle-thumb rule has fixed 4:3 sizing', () => {
    const first = rules.get('.vehicle-thumb')?.[0]
    expect(first).toBeDefined()
    const d = decls(first ?? '')
    expect(d).toContain(norm('display: block'))
    expect(d).toContain(norm('width: 100%'))
    expect(d).toContain(norm('height: auto'))
    expect(d).toContain(norm('aspect-ratio: 4 / 3'))
    expect(d).toContain(norm('object-fit: cover'))
  })

  it('.vehicle-card-link meets the 44px minimum target size', () => {
    expect(allDecls(rules, '.vehicle-card-link')).toContain(norm('min-height: 44px'))
  })

  it('main.inventory widens to 60rem', () => {
    expect(allDecls(rules, 'main.inventory')).toContain(norm('max-width: 60rem'))
  })

  it('.gallery img still constrains width (regression guard)', () => {
    expect(allDecls(rules, '.gallery img')).toContain(norm('max-width: 100%'))
  })
})
