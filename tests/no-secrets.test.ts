import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { describe, expect, it } from 'vitest'

// Resolved from the working directory (the vitest root == repo root) rather
// than import.meta.url: under the jsdom environment import.meta.url is not a
// file: URL, and fileURLToPath rejects it.
const repoRoot = process.cwd()

/** Directories that never contain committed source worth scanning. */
const EXCLUDED_DIRS = new Set([
  '.git',
  'node_modules',
  '.next',
  'coverage',
  'out',
  'build',
  'graphify-out',
  'data-2026-12-08',
  '.venv',
  '.agent-engineer',
])

/**
 * This file necessarily contains the very literals it searches for, so it
 * excludes itself. Every other file in the repo is scanned.
 */
const SELF = 'tests/no-secrets.test.ts'

function walk(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue
      walk(join(dir, entry.name), found)
      continue
    }
    if (!entry.isFile()) continue
    found.push(join(dir, entry.name))
  }
  return found
}

function isBinary(path: string): boolean {
  // Read a small prefix and treat a NUL byte as the binary signal. This keeps
  // the walk extension-agnostic, so extensionless files (.nvmrc) are covered.
  const head = readFileSync(path).subarray(0, 8000)
  return head.includes(0)
}

const scanned = walk(repoRoot)
  .map((path) => ({ path, rel: relative(repoRoot, path).split(sep).join('/') }))
  .filter((file) => file.rel !== SELF)
  .filter((file) => statSync(file.path).isFile())
  .map((file) => ({ ...file, text: isBinary(file.path) ? null : readFileSync(file.path, 'utf8') }))
  .filter((file): file is { path: string; rel: string; text: string } => file.text !== null)

describe('repository text files', () => {
  it('scans a non-trivial number of files (guards against a silently empty walk)', () => {
    expect(scanned.length).toBeGreaterThan(5)
  })

  it('contains no postgres connection string with embedded credentials', () => {
    // Requires a real-looking user:password@ pair. Placeholders such as
    // `postgresql://[user]:[password]@host/db` use brackets and do not match.
    const credentialled = /postgres(?:ql)?:\/\/[A-Za-z0-9._-]+:[^\s@/]+@/

    const offenders = scanned
      .filter((file) => credentialled.test(file.text))
      .map((file) => file.rel)

    expect(offenders).toEqual([])
  })

  it('contains no DATABASE_URL assigned to a real value', () => {
    // A bare `DATABASE_URL=` with an empty value is fine (that is the
    // placeholder in env.example). A populated value -- other than an obvious
    // placeholder -- is not.
    const assignment = /DATABASE_URL\s*=\s*(\S+)/g
    const placeholder = /^(changeme|your[-_].*|<.*>|\[.*\]|\.\.\.)$/i

    const offenders: string[] = []
    for (const file of scanned) {
      for (const match of file.text.matchAll(assignment)) {
        const value = match[1].replace(/["']/g, '')
        if (value === '' || placeholder.test(value)) continue
        offenders.push(`${file.rel}: ${value}`)
      }
    }

    expect(offenders).toEqual([])
  })

  it('contains no API-key or personal-access-token shaped strings', () => {
    const patterns: Array<[string, RegExp]> = [
      ['openai-style key', /sk-[A-Za-z0-9_-]{16,}/],
      ['github personal access token', /ghp_[A-Za-z0-9]{20,}/],
      ['github fine-grained token', /github_pat_[A-Za-z0-9_]{20,}/],
      ['aws access key id', /AKIA[0-9A-Z]{16}/],
      ['slack token', /xox[baprs]-[A-Za-z0-9-]{10,}/],
    ]

    const offenders: string[] = []
    for (const file of scanned) {
      for (const [label, pattern] of patterns) {
        if (pattern.test(file.text)) offenders.push(`${file.rel}: ${label}`)
      }
    }

    expect(offenders).toEqual([])
  })

  it('excludes the real lot photo data directory from the scan', () => {
    expect(scanned.some((file) => file.rel.startsWith('data-2026-12-08/'))).toBe(false)
    expect(scanned.some((file) => file.rel.startsWith('node_modules/'))).toBe(false)
  })
})
