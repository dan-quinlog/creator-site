import { Authenticator } from '@aws-amplify/ui-react'
import '@aws-amplify/ui-react/styles.css'
import { fetchAuthSession } from 'aws-amplify/auth'
import { useEffect, useMemo, useState } from 'react'
import { AdminShell } from './AdminShell'
import { createAmplifyBackend } from './amplifyBackend'
import { createOwnerApi } from './api'
import { prepareImage } from './images'

/** Reads the Owner group from the signed-in user's access token. */
async function isOwner(): Promise<boolean> {
  const session = await fetchAuthSession()
  const groups = session.tokens?.accessToken.payload['cognito:groups']
  return Array.isArray(groups) && groups.includes('Owner')
}

function OwnerGate({ email, signOut }: { email?: string; signOut: () => void }) {
  const [owner, setOwner] = useState<boolean | null>(null)
  const api = useMemo(() => createOwnerApi(createAmplifyBackend()), [])

  useEffect(() => {
    isOwner().then(setOwner, () => setOwner(false))
  }, [])

  if (owner === null) return <p className="admin-empty">Checking access…</p>
  if (!owner) {
    return (
      <div className="admin admin--centered">
        <p role="alert">This account isn&apos;t set up as the site owner.</p>
        <button type="button" className="button" onClick={signOut}>
          Sign out
        </button>
      </div>
    )
  }
  return <AdminShell api={api} prepareImage={prepareImage} ownerEmail={email} onSignOut={signOut} />
}

/**
 * /admin entry point. Sign-up is hidden: owner accounts are created by an admin.
 * Lazy-loaded so visitors never download the sign-in UI.
 */
export default function AdminRoot() {
  return (
    <Authenticator hideSignUp>
      {({ signOut, user }) => (
        <OwnerGate email={user?.signInDetails?.loginId} signOut={() => signOut?.()} />
      )}
    </Authenticator>
  )
}
