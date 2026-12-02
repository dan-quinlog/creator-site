import type { BusinessConfig, ReactionEmote } from '../config/business'
import type { Post, Tag } from '../types/post'

export const testBusiness: BusinessConfig = {
  name: 'Fern & Stone',
  tagline: 'Gardens that grow with you',
  about: 'Landscaping in the valley.',
  phone: '(555) 123-4567',
  email: 'hi@fernstone.test',
  address: ['1 Oak Lane', 'Valley, ST 00000'],
  hours: [{ days: 'Mon – Fri', time: '8 – 5' }],
  socials: [{ label: 'Instagram', url: 'https://instagram.test/fern' }],
  images: {},
  reactions: [],
  cta: {
    heading: 'Start your project',
    text: 'Get in touch.',
    buttonLabel: 'Contact us',
    successText: 'We will reply soon.',
  },
}

export function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 'p1',
    title: 'Stone path',
    body: 'A path.',
    images: [],
    publishedAt: '2026-11-18T15:00:00Z',
    tagIds: [],
    reactionCounts: {},
    ...overrides,
  }
}

export const testEmotes: ReactionEmote[] = [
  { id: 'love', label: 'Love it', emoji: '💚' },
  { id: 'wow', label: 'Wow', emoji: '😮' },
  { id: 'fern', label: 'Fern', emoji: '🌿', image: '/emotes/fern.svg' },
]

export const testTags: Tag[] = [
  { id: 't-weld', name: 'Welding' },
  { id: 't-aframe', name: 'A-Frame Automation' },
  { id: 't-billy', name: "Billy's Corner" },
]
