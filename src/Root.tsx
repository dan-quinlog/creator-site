import { Suspense, lazy, useMemo } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import App from './App'
import { createAmplifyPublicApi } from './feed/amplifyPublicApi'

// Lazy so visitors never download the owner tools or the sign-in UI.
const AdminRoot = lazy(() => import('./admin/AdminRoot'))

export default function Root() {
  // Created after Amplify.configure() has run in main.tsx.
  const publicApi = useMemo(() => createAmplifyPublicApi(), [])
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={<p className="admin-empty">Loading…</p>}>
              <AdminRoot />
            </Suspense>
          }
        />
        <Route path="*" element={<App api={publicApi} />} />
      </Routes>
    </BrowserRouter>
  )
}
