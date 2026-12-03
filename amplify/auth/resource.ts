import { defineAuth } from '@aws-amplify/backend'

/**
 * Only the business owner signs in. Self sign-up is turned off in backend.ts, so the owner
 * account is created by an admin and added to the Owner group. Visitors never sign in; they
 * get guest (unauthenticated identity pool) credentials, which Gen 2 enables by default.
 */
export const auth = defineAuth({
  loginWith: {
    email: true,
  },
  groups: ['Owner'],
})
