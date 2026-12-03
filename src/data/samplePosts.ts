import type { Post, Tag } from '../types/post'

const img = (name: string) => `/sample/${name}.svg`

/** Placeholder tags: project types, a named project, and a recurring series. */
export const sampleTags: Tag[] = [
  { id: 't-landscaping', name: 'Landscaping' },
  { id: 't-stonework', name: 'Stonework' },
  { id: 't-carpentry', name: 'Carpentry' },
  { id: 't-hillside', name: 'Hillside Terrace Project' },
  { id: 't-news', name: 'Shop News' },
]

/** Sample posts for tests and local experiments. The site itself reads the live feed. */
export const samplePosts: Post[] = [
  {
    id: 'p1',
    title: 'Backyard meadow restoration',
    body: 'Replaced a tired lawn with a native wildflower meadow. Lower water use, more pollinators, and far less mowing.',
    images: [img('meadow')],
    publishedAt: '2026-11-18T15:00:00Z',
    tagIds: ['t-landscaping'],
    reactionCounts: { love: 12, inspired: 5, wow: 3 },
  },
  {
    id: 'p2',
    title: 'Cedar garden beds',
    body: 'Three raised beds built from locally milled cedar.\nEach one has drip irrigation and a hinged cover for early spring starts.',
    images: [img('garden'), img('cabin')],
    publishedAt: '2026-11-10T15:00:00Z',
    tagIds: ['t-carpentry', 't-landscaping'],
    reactionCounts: { want: 8, love: 4, nicework: 2 },
  },
  {
    id: 'p3',
    title: 'Creekside stone path',
    body: 'A flagstone path down to the creek, set in gravel so rain can soak in instead of running off.',
    images: [img('creek'), img('forest'), img('ridge')],
    publishedAt: '2026-10-29T15:00:00Z',
    tagIds: ['t-stonework', 't-landscaping'],
    reactionCounts: { wow: 6, nicework: 6, inspired: 1 },
  },
  {
    id: 'p4',
    title: 'Hillside terrace and planting',
    body: 'Terraced a steep slope with timber retaining walls, then planted shrubs to hold the soil.',
    images: [img('ridge'), img('forest'), img('meadow'), img('cabin')],
    publishedAt: '2026-10-14T15:00:00Z',
    tagIds: ['t-hillside', 't-stonework', 't-carpentry'],
    reactionCounts: { nicework: 9, wow: 7, love: 2, want: 1 },
  },
  {
    id: 'p5',
    title: 'Booking spring projects now',
    body: 'Our spring calendar is filling up. If you are planning a garden, patio, or path, get in touch and we will set up a free site visit.',
    images: [],
    publishedAt: '2026-10-01T15:00:00Z',
    tagIds: ['t-news'],
    reactionCounts: {},
  },
]
