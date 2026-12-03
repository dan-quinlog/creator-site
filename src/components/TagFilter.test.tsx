import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { testTags } from '../test/fixtures'
import { TagFilter } from './TagFilter'

describe('TagFilter', () => {
  it('defaults to all projects, newest first, with tags sorted by name', () => {
    render(<TagFilter tags={testTags} selectedTagId={null} onSelect={() => {}} />)
    const select = screen.getByRole('combobox', { name: 'Show' })
    expect(select).toHaveDisplayValue('All projects (newest)')
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'All projects (newest)',
      'A-Frame Automation',
      "Billy's Corner",
      'Welding',
    ])
    expect(screen.queryByRole('button', { name: 'Show all' })).not.toBeInTheDocument()
  })

  it('selects a tag and goes back to all', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()
    render(<TagFilter tags={testTags} selectedTagId={null} onSelect={onSelect} />)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Show' }), 'Welding')
    expect(onSelect).toHaveBeenLastCalledWith('t-weld')
  })

  it('offers a quick way back to all projects when filtered', async () => {
    const onSelect = vi.fn()
    render(<TagFilter tags={testTags} selectedTagId="t-billy" onSelect={onSelect} />)
    expect(screen.getByRole('combobox', { name: 'Show' })).toHaveDisplayValue("Billy's Corner")

    await userEvent.click(screen.getByRole('button', { name: 'Show all' }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })
})
