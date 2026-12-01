import { defineStorage } from '@aws-amplify/backend'

/** Post images. Anyone can view them; only the Owner group can upload or delete. */
export const storage = defineStorage({
  name: 'postImages',
  access: (allow) => ({
    'posts/*': [
      allow.guest.to(['read']),
      allow.authenticated.to(['read']),
      allow.groups(['Owner']).to(['read', 'write', 'delete']),
    ],
  }),
})
