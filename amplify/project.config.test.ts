// @vitest-environment node
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { projectConfig } from './project.config'

const packageJson = JSON.parse(readFileSync(path.resolve(__dirname, '..', 'package.json'), 'utf8')) as { name: string }

// Guards the per-copy settings so a new site can't accidentally reuse another site's AWS resources.
describe('projectConfig', () => {
  it('uses a lowercase-dash project name', () => {
    expect(projectConfig.projectName).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it('matches package.json, which Amplify uses to name sandbox stacks', () => {
    expect(packageJson.name).toBe(projectConfig.projectName)
  })

  it('points at a GitHub repository over HTTPS', () => {
    expect(projectConfig.repository).toMatch(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/)
  })
})
