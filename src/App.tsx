import { useState } from 'react'
import { Banner } from './components/Banner'
import { BusinessInfo } from './components/BusinessInfo'
import { ContactCta, ContactFab } from './components/ContactCta'
import { Feed } from './components/Feed'
import { Layout } from './components/Layout'
import { business } from './config/business'
import { samplePosts } from './data/samplePosts'
import { applyReaction } from './lib/reactions'

function App() {
  // Sample data held in memory. Phase 3 swaps this for the live API with optimistic updates.
  const [posts, setPosts] = useState(samplePosts)
  const [myReactions, setMyReactions] = useState<Record<string, string | null>>({})

  const react = (postId: string, emoteId: string | null) => {
    const previous = myReactions[postId] ?? null
    setMyReactions((m) => ({ ...m, [postId]: emoteId }))
    setPosts((ps) =>
      ps.map((p) =>
        p.id === postId ? { ...p, reactionCounts: applyReaction(p.reactionCounts, previous, emoteId) } : p,
      ),
    )
  }

  // The contact modal is built in phase 4; until then the buttons are inert.
  const openContact = () => {}

  return (
    <>
      <Layout
        banner={<Banner business={business} />}
        left={<BusinessInfo business={business} />}
        center={
          <Feed posts={posts} emotes={business.reactions} myReactions={myReactions} onReact={react} />
        }
        right={<ContactCta business={business} onContact={openContact} />}
      />
      <ContactFab label={business.cta.buttonLabel} onContact={openContact} />
    </>
  )
}

export default App
