import { defineFunction } from '@aws-amplify/backend'

/** Handles the submitContact mutation: validates and stores a visitor's contact request. */
export const submitContact = defineFunction({
  name: 'submitContact',
  entry: './handler.ts',
  resourceGroupName: 'data',
  timeoutSeconds: 10,
})
