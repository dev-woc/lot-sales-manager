import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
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
 * excludes itself. Every other tracked file in the repo is scanned.
 */
const SELF = 'tests/no-secrets.test.ts'

/**
 * The tracked files of `root`, as repo-relative POSIX-ish paths.
 *
 * The scan is deliberately driven by `git ls-files --cached` rather than by
 * walking the working directory: a walk also picks up untracked, gitignored
 * files (a developer's local `.env.local`, for example) that were never part
 * of the repository and cannot leak from it. Untracked and ignored files must
 * never be scanned, so `--others` is intentionally absent.
 *
 * `execFileSync` with an argument array -- never a shell string -- so no path
 * or option can be interpreted by a shell.
 */
function listTrackedFiles(root: string): string[] {
  const stdout = execFileSync('git', ['ls-files', '-z', '--cached'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  // `-z` NUL-separates entries, so filenames with spaces or newlines survive.
  return stdout.split('\0').filter((entry) => entry.length > 0)
}

/**
 * True when any path segment is an excluded directory. A safety net for the
 * (currently real) case of tracked files under `data-2026-12-08/`, and for
 * anything that might one day be tracked under the other excluded dirs.
 */
function isExcluded(rel: string): boolean {
  return rel.split('/').some((segment) => EXCLUDED_DIRS.has(segment))
}

function isBinary(path: string): boolean {
  // Read a small prefix and treat a NUL byte as the binary signal. This keeps
  // the scan extension-agnostic, so extensionless files (.nvmrc) are covered.
  const head = readFileSync(path).subarray(0, 8000)
  return head.includes(0)
}

const scanned = listTrackedFiles(repoRoot)
  .map((rel) => ({ path: join(repoRoot, rel), rel }))
  .filter((file) => file.rel !== SELF)
  .filter((file) => !isExcluded(file.rel))
  // A path can be tracked yet absent from the working tree (deleted but not
  // staged). Skip it rather than crashing on the read.
  .filter((file) => existsSync(file.path) && statSync(file.path).isFile())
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

describe('tracked-file scan scope', () => {
  it('reports only paths inside the repo, in repo-relative form', () => {
    const tracked = listTrackedFiles(repoRoot)

    expect(tracked.length).toBeGreaterThan(5)
    // No absolute paths and no `..` escapes.
    expect(tracked.some((rel) => rel.startsWith('/') || rel.startsWith('..'))).toBe(false)
    // No untracked local env files leak into the scan set.
    expect(tracked.filter((rel) => rel.split('/').includes('.env.local'))).toEqual([])
    // Every scanned file came from that list, and round-trips through the root.
    for (const file of scanned) {
      expect(tracked).toContain(file.rel)
      expect(relative(repoRoot, join(repoRoot, file.rel)).split(sep).join('/')).toBe(file.rel)
    }
  })

  it('ignores an untracked .env.local inside a repo root', () => {
    // Reproduces the failure this scan was fixed for: an untracked, gitignored
    // `.env.local` sitting in a repo root. A working-directory walk picks it up;
    // `git ls-files --cached` must not. Built in a throwaway temp repo so the
    // real repo is never written to and no secret-shaped file is ever created
    // or committed here. The payload is assembled at runtime, so no
    // token-shaped literal appears in any file.
    const token = ['s', 'k', '-', 'Fake'.repeat(8)].join('')
    const connection = ['postgres', '://user:pass@example.invalid:5432/db'].join('')

    const tempRoot = mkdtempSync(join(tmpdir(), 'no-secrets-scope-'))
    execFileSync('git', ['init', '--quiet'], { cwd: tempRoot })

    writeFileSync(join(tempRoot, '.gitignore'), '.env.local\n')
    const untrackedEnv = join(tempRoot, '.env.local')
    writeFileSync(untrackedEnv, `DATABASE_URL=${connection}\nFAKE_KEY=${token}\n`)
    const trackedFile = join(tempRoot, 'README.md')
    writeFileSync(trackedFile, '# fixture\n')
    // `git add` (not commit) records it in the index, which is what
    // `ls-files --cached` reads, and needs no committer identity.
    execFileSync('git', ['add', 'README.md'], { cwd: tempRoot })

    // Sanity: the decoy really is secret-shaped, so a walk would have matched it.
    const decoy = readFileSync(untrackedEnv, 'utf8')
    expect(decoy).toContain(token)
    expect(/sk-[A-Za-z0-9_-]{16,}/.test(decoy)).toBe(true)
    expect(/postgres(?:ql)?:\/\/[A-Za-z0-9._-]+:[^\s@/]+@/.test(decoy)).toBe(true)

    const listed = listTrackedFiles(tempRoot)
    expect(listed).toContain('README.md')
    expect(listed).not.toContain('.env.local')
    // Ignored files on disk are invisible to the scan, so the decoy can never
    // reach the assertions above.
    expect(listed.some((rel) => rel.endsWith('.env.local'))).toBe(false)
  })
})
