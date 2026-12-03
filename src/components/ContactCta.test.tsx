import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { testBusiness } from '../test/fixtures'
import { ContactCta, ContactFab } from './ContactCta'

describe('ContactCta', () => {
  it('shows the CTA copy and calls onContact when clicked', async () => {
    const onContact = vi.fn()
    render(<ContactCta business={testBusiness} onContact={onContact} />)

    expect(screen.getByRole('heading', { name: 'Start your project' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Call-to-action image placeholder' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Contact us' }))
    expect(onContact).toHaveBeenCalledOnce()
  })
})

describe('ContactFab', () => {
  it('calls onContact when clicked', async () => {
    const onContact = vi.fn()
    render(<ContactFab label="Contact us" onContact={onContact} />)
    await userEvent.click(screen.getByRole('button', { name: 'Contact us' }))
    expect(onContact).toHaveBeenCalledOnce()
  })
})
