import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Banner } from './components/Banner'
import { BusinessInfo } from './components/BusinessInfo'
import { ContactCta, ContactFab } from './components/ContactCta'
import { ContactDialog } from './components/ContactDialog'
import { Layout } from './components/Layout'
import { business } from './config/business'
import { LiveFeed } from './feed/LiveFeed'
import type { PublicApi } from './feed/publicApi'
import type { Tag } from './types/post'

/** `?tag=<id>` holds the selected tag, so filtered views can be bookmarked and shared. */
const TAG_PARAM = 'tag'

function App({ api }: { api: PublicApi }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTagId = searchParams.get(TAG_PARAM)
  /** null until loaded (or if loading fails). */
  const [tags, setTags] = useState<Tag[] | null>(null)
  const feedRef = useRef<HTMLElement>(null)

  useEffect(() => {
    let cancelled = false
    api.listTags().then(
      (loaded) => {
        if (!cancelled) setTags(loaded)
      },
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [api])

  // A shared link to a tag that has since been deleted shows everything, and the URL is cleaned up.
  const staleTag = requestedTagId !== null && tags !== null && !tags.some((t) => t.id === requestedTagId)
  const tagId = staleTag ? null : requestedTagId
  useEffect(() => {
    if (staleTag) setSearchParams({}, { replace: true })
  }, [staleTag, setSearchParams])

  const selectTag = (id: string | null) => {
    setSearchParams(id ? { [TAG_PARAM]: id } : {})
    // Clicking a chip deep in the feed should land the visitor at the top of the filtered list.
    feedRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  const [contactOpen, setContactOpen] = useState(false)
  const openContact = () => setContactOpen(true)

  return (
    <>
      <Layout
        banner={<Banner business={business} />}
        left={<BusinessInfo business={business} />}
        center={
          <LiveFeed
            key={tagId ?? 'all'}
            ref={feedRef}
            api={api}
            tagId={tagId}
            tags={tags ?? []}
            emotes={business.reactions}
            onSelectTag={selectTag}
          />
        }
        right={<ContactCta business={business} onContact={openContact} />}
      />
      <ContactFab label={business.cta.buttonLabel} onContact={openContact} />
      <ContactDialog
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        onSubmit={(input) => api.submitContact(input)}
        heading={business.cta.heading}
        intro={business.cta.text}
        successText={business.cta.successText}
        phone={business.phone}
      />
    </>
  )
}

export default App
