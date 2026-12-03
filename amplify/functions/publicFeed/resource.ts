import { defineFunction } from '@aws-amplify/backend'

/** Serves the publicFeed query: published posts, newest first, paged. */
export const publicFeed = defineFunction({
  name: 'publicFeed',
  entry: './handler.ts',
  resourceGroupName: 'data',
  timeoutSeconds: 10,
})
