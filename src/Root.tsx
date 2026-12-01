import { Suspense, lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import App from './App'

// Lazy so visitors never download the owner tools or the sign-in UI.
const AdminRoot = lazy(() => import('./admin/AdminRoot'))

export default function Root() {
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
        <Route path="*" element={<App />} />
      </Routes>
    </BrowserRouter>
  )
}
