/** A reaction visitors can leave on a post. */
export interface ReactionEmote {
  /** Stable id stored with reactions. Never rename one that is in use. */
  id: string
  /** Accessible name and tooltip, e.g. "Love it". */
  label: string
  /** Fallback glyph, used when no image is set. */
  emoji: string
  /** Optional custom artwork (square, e.g. 64x64 SVG or PNG). Replaces the emoji. */
  image?: string
}

/**
 * Everything that is personalized per business lives here.
 * Leave an image undefined to show a labeled placeholder.
 */
export interface BusinessConfig {
  name: string
  tagline: string
  about: string
  phone?: string
  email?: string
  address?: string[]
  hours: { days: string; time: string }[]
  socials: { label: string; url: string }[]
  images: {
    /** Top banner, wide (about 4:1, e.g. 1600x400). */
    banner?: string
    /** Left column logo or photo (square, e.g. 400x400). */
    profile?: string
    /** Right column call-to-action image (about 4:3, e.g. 600x450). */
    cta?: string
  }
  /** Reaction emotes shown on every post, in display order. */
  reactions: ReactionEmote[]
  cta: {
    heading: string
    text: string
    buttonLabel: string
    /** Shown after the contact form is sent. */
    successText: string
  }
}

export const business: BusinessConfig = {
  name: 'Your Business Name',
  tagline: 'Short tagline about what you do',
  about:
    'A sentence or two about the business: who you are, what you build, and the area you serve.',
  phone: '(555) 555-0100',
  email: 'hello@example.com',
  address: ['123 Main Street', 'Your Town, ST 00000'],
  hours: [
    { days: 'Mon – Fri', time: '8:00 am – 5:00 pm' },
    { days: 'Sat', time: '9:00 am – 1:00 pm' },
    { days: 'Sun', time: 'Closed' },
  ],
  socials: [
    { label: 'Facebook', url: '#' },
    { label: 'Instagram', url: '#' },
  ],
  images: {},
  reactions: [
    { id: 'love', label: 'Love it', emoji: '💚' },
    { id: 'inspired', label: 'Inspired', emoji: '🌱' },
    { id: 'wow', label: 'Wow', emoji: '😮' },
    { id: 'want', label: 'Want one', emoji: '🙋' },
    { id: 'nicework', label: 'Nice work', emoji: '👏' },
  ],
  cta: {
    heading: 'Start your project',
    text: 'Tell us what you have in mind and we will get back to you within one business day.',
    buttonLabel: 'Contact us',
    successText: 'We got your message and will get back to you within one business day.',
  },
}
