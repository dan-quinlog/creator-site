// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { handler } from './handler'

// These paths return before any DynamoDB call, so no AWS access is needed.
describe('reactions handler', () => {
  it('dispatches on the top-level fieldName that Amplify Gen 2 sends', async () => {
    await expect(
      handler({ fieldName: 'somethingElse', arguments: {}, identity: { cognitoIdentityId: 'us-east-1:abc' } }),
    ).rejects.toThrow('Unsupported field: somethingElse')
  })

  it('rejects callers without an identity pool identity', async () => {
    await expect(handler({ fieldName: 'react', arguments: {}, identity: null })).rejects.toThrow(/Unauthorized/)
  })

  it('validates before touching the database', async () => {
    await expect(
      handler({
        fieldName: 'react',
        arguments: { postId: 'p1', emote: 'hacked' },
        identity: { cognitoIdentityId: 'us-east-1:abc' },
      }),
    ).rejects.toThrow('Unknown emote: hacked')
  })
})
