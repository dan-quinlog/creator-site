import { defineFunction } from '@aws-amplify/backend'

/**
 * Handles the `react` mutation and `myReactions` query.
 * Lives in the data stack so it can be granted table access without a circular dependency.
 */
export const reactions = defineFunction({
  name: 'reactions',
  entry: './handler.ts',
  resourceGroupName: 'data',
  timeoutSeconds: 10,
})
