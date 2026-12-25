// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { environmentName, userPoolName } from './naming'

describe('environmentName', () => {
  it('uses the branch name for hosted branches', () => {
    expect(environmentName('branch', 'main')).toBe('main')
    expect(environmentName('branch', 'staging')).toBe('staging')
  })

  it('marks sandboxes and keeps their identifier', () => {
    expect(environmentName('sandbox', 'zento')).toBe('sandbox-zento')
  })

  it('makes branch names safe for resource names', () => {
    expect(environmentName('branch', 'feature/New Thing')).toBe('feature-new-thing')
  })

  it('fails loudly instead of falling back to a generic name', () => {
    expect(() => environmentName('branch', undefined)).toThrow(/backend name/)
    expect(() => environmentName('branch', '///')).toThrow(/no usable characters/)
    expect(() => environmentName(undefined, 'main')).toThrow(/deployment type/)
  })
})

describe('userPoolName', () => {
  it('combines project and environment', () => {
    expect(userPoolName('creator-site', 'main')).toBe('creator-site-main')
    expect(userPoolName('creator-site', 'sandbox-zento')).toBe('creator-site-sandbox-zento')
  })

  it('stays within Cognito’s 128-character limit', () => {
    expect(userPoolName('a', 'b'.repeat(200))).toHaveLength(128)
  })

  it('rejects project names Cognito or other resources would choke on', () => {
    expect(() => userPoolName('Creator Site', 'main')).toThrow(/lowercase/)
  })
})
