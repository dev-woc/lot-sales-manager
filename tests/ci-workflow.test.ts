import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

// Resolved from the working directory (the vitest root == repo root) rather
// than import.meta.url: under the jsdom environment import.meta.url is not a
// file: URL, and fileURLToPath rejects it.
const workflowPath = resolve(process.cwd(), '.github/workflows/ci.yml')
const workflow = readFileSync(workflowPath, 'utf8')

describe('.github/workflows/ci.yml', () => {
  it('exists and is non-empty', () => {
    expect(workflow.length).toBeGreaterThan(0)
  })

  it('triggers on pull_request', () => {
    expect(workflow).toMatch(/^on:\s*$/m)
    expect(workflow).toMatch(/^\s*pull_request:\s*$/m)
  })

  it('also runs on pushes to main', () => {
    expect(workflow).toMatch(/^\s*push:\s*$/m)
    expect(workflow).toMatch(/^\s*-\s*main\s*$/m)
  })

  it('declares the lint job', () => {
    expect(workflow).toMatch(/^\s{2}lint:\s*$/m)
    expect(workflow).toContain('npm run lint')
  })

  it('declares the test job', () => {
    expect(workflow).toMatch(/^\s{2}test:\s*$/m)
    expect(workflow).toContain('npm test')
  })

  it('declares the build job', () => {
    expect(workflow).toMatch(/^\s{2}build:\s*$/m)
    expect(workflow).toContain('npm run build')
  })

  it('installs reproducibly with npm ci', () => {
    expect(workflow).toContain('npm ci')
  })

  it('pins the Node version through .nvmrc', () => {
    expect(workflow).toContain('node-version-file: .nvmrc')
  })

  // --- The mechanical guard on "never executed against a shared database" ---

  it('references no secrets whatsoever', () => {
    expect(workflow).not.toMatch(/secrets\./)
    expect(workflow).not.toMatch(/secrets:/)
  })

  it('never mentions DATABASE_URL', () => {
    expect(workflow).not.toContain('DATABASE_URL')
  })

  it('never invokes db:migrate', () => {
    expect(workflow).not.toContain('db:migrate')
    expect(workflow).not.toContain('db-migrate')
  })

  it('declares no env block and no connection string', () => {
    expect(workflow).not.toMatch(/^\s*env:\s*$/m)
    expect(workflow).not.toMatch(/postgres(?:ql)?:\/\//i)
  })

  it('requires no repository write access', () => {
    expect(workflow).toMatch(/permissions:\s*\n\s*contents:\s*read/)
    expect(workflow).not.toMatch(/contents:\s*write/)
  })

  it('cancels superseded runs', () => {
    expect(workflow).toMatch(/concurrency:/)
    expect(workflow).toMatch(/cancel-in-progress:\s*true/)
  })
})
