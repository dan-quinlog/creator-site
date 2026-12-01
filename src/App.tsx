import { Banner } from './components/Banner'
import { BusinessInfo } from './components/BusinessInfo'
import { ContactCta, ContactFab } from './components/ContactCta'
import { Feed } from './components/Feed'
import { Layout } from './components/Layout'
import { business } from './config/business'
import { samplePosts } from './data/samplePosts'

function App() {
  // The contact modal is built in phase 4; until then the buttons are inert.
  const openContact = () => {}

  return (
    <>
      <Layout
        banner={<Banner business={business} />}
        left={<BusinessInfo business={business} />}
        center={<Feed posts={samplePosts} />}
        right={<ContactCta business={business} onContact={openContact} />}
      />
      <ContactFab label={business.cta.buttonLabel} onContact={openContact} />
    </>
  )
}

export default App
