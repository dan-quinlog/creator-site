import { defineFunction } from '@aws-amplify/backend'

/** Emails the owner when a new contact request arrives (ContactRequest stream, INSERT only). */
export const contactAlert = defineFunction({
  name: 'contactAlert',
  entry: './handler.ts',
  resourceGroupName: 'data',
  timeoutSeconds: 30,
})
