import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Tag } from '../types/post'
import { testTags } from '../test/fixtures'
import type { OwnerApi } from './api'
import { validateTagName } from './tagNames'
import { TagsPage } from './TagsPage'

type TagApi = Pick<OwnerApi, 'createTag' | 'renameTag' | 'deleteTag'>

function setup(overrides: Partial<TagApi> = {}) {
  const api: TagApi = {
    createTag: vi.fn(async (name: string) => ({ id: 'new-id', name: name.trim() })),
    renameTag: vi.fn(async (id: string, name: string) => ({ id, name: name.trim() })),
    deleteTag: vi.fn(async () => {}),
    ...overrides,
  }
  function Harness() {
    const [tags, setTags] = useState<Tag[]>(testTags)
    return <TagsPage api={api} tags={tags} onTagsChange={setTags} />
  }
  render(<Harness />)
  const names = () =>
    within(screen.getByRole('list', { name: 'Tags' }))
      .getAllByRole('listitem')
      .map((li) => li.querySelector('.admin-row__title')?.textContent)
  return { api, names, user: userEvent.setup() }
}

describe('validateTagName', () => {
  it('requires a name, limits length, and rejects duplicates', () => {
    expect(validateTagName('  ', testTags)).toMatch(/enter a tag name/i)
    expect(validateTagName('x'.repeat(41), testTags)).toMatch(/under 40/)
    expect(validateTagName('welding', testTags)).toMatch(/already a tag/)
    expect(validateTagName('Welding', testTags, 't-weld')).toBeNull()
    expect(validateTagName('Fencing', testTags)).toBeNull()
  })
})

describe('TagsPage', () => {
  it('lists tags alphabetically', () => {
    const { names } = setup()
    expect(names()).toEqual(['A-Frame Automation', "Billy's Corner", 'Welding'])
  })

  it('adds a tag', async () => {
    const { api, names, user } = setup()
    await user.type(screen.getByLabelText('New tag'), 'Fencing')
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    expect(api.createTag).toHaveBeenCalledWith('Fencing')
    expect(names()).toContain('Fencing')
    expect(screen.getByLabelText('New tag')).toHaveValue('')
  })

  it('refuses duplicate names without calling the API', async () => {
    const { api, user } = setup()
    await user.type(screen.getByLabelText('New tag'), 'WELDING')
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    expect(screen.getByRole('alert')).toHaveTextContent('already a tag')
    expect(api.createTag).not.toHaveBeenCalled()
  })

  it('renames a tag', async () => {
    const { api, names, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Rename Welding' }))
    const input = screen.getByLabelText('New name for Welding')
    await user.clear(input)
    await user.type(input, 'Metal Work')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.renameTag).toHaveBeenCalledWith('t-weld', 'Metal Work')
    expect(names()).toContain('Metal Work')
    expect(names()).not.toContain('Welding')
  })

  it('asks before deleting, and can back out', async () => {
    const { api, names, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Delete Welding' }))
    expect(screen.getByRole('group', { name: 'Confirm deleting Welding' })).toHaveTextContent(
      'removed from any posts',
    )
    await user.click(screen.getByRole('button', { name: 'Keep it' }))
    expect(api.deleteTag).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Delete Welding' }))
    await user.click(screen.getByRole('button', { name: 'Delete tag' }))
    expect(api.deleteTag).toHaveBeenCalledWith('t-weld')
    expect(names()).not.toContain('Welding')
  })

  it('shows API errors', async () => {
    const { user } = setup({
      createTag: vi.fn(async () => {
        throw new Error('Creating the tag failed: Network error')
      }),
    })
    await user.type(screen.getByLabelText('New tag'), 'Fencing')
    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Network error')
  })
})
