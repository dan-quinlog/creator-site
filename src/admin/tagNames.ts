import type { Tag } from '../types/post'
import { isDuplicateTagName } from './api'

export const MAX_TAG_LENGTH = 40

/** Returns an error message, or null if the name is usable. */
export function validateTagName(name: string, tags: Tag[], ignoreId?: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Enter a tag name.'
  if (trimmed.length > MAX_TAG_LENGTH) return `Keep tag names under ${MAX_TAG_LENGTH} characters.`
  if (isDuplicateTagName(trimmed, tags, ignoreId)) return `There's already a tag called "${trimmed}".`
  return null
}
