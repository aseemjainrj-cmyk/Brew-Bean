import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import ScrollUI from './ScrollUI'

// Shared shell for every page. <Outlet /> renders the matched child route.
export default function Layout() {
  const { pathname } = useLocation()

  // Scroll to top whenever the route changes.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <>
      <ScrollUI />
      <Navbar />
      <main key={pathname} className="page-enter">
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
