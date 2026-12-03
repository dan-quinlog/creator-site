import { useId } from 'react'
import { sortTags } from '../lib/tags'
import type { Tag } from '../types/post'
import './TagFilter.css'

interface TagFilterProps {
  tags: Tag[]
  selectedTagId: string | null
  onSelect: (tagId: string | null) => void
}

const ALL = ''

/** Feed selector: newest of everything by default, or newest within one tag. */
export function TagFilter({ tags, selectedTagId, onSelect }: TagFilterProps) {
  const id = useId()
  return (
    <div className="tag-filter card">
      <label htmlFor={id}>Show</label>
      <select id={id} value={selectedTagId ?? ALL} onChange={(e) => onSelect(e.target.value || null)}>
        <option value={ALL}>All projects (newest)</option>
        {sortTags(tags).map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      {selectedTagId && (
        <button type="button" className="tag-filter__clear" onClick={() => onSelect(null)}>
          Show all
        </button>
      )}
    </div>
  )
}
