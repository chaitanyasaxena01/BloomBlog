import React, { useState, useEffect } from 'react'
import { useDispatch } from 'react-redux'
import './App.css'
import { login, logout } from './store/authSlice'
import { Footer, Header } from './components'
import { Outlet } from 'react-router-dom'
import { useAuth, useUser } from '@clerk/clerk-react'
import apiService from './lib/api'

function App() {
  const [loading, setLoading] = useState(true)
  const dispatch = useDispatch()
  const { isLoaded, userId, getToken } = useAuth()
  const { user } = useUser()

  // Wire Clerk JWT into the API client for protected routes
  useEffect(() => {
    if (!isLoaded) return
    apiService.setTokenGetter(async () => {
      try {
        return await getToken()
      } catch {
        return null
      }
    })
  }, [isLoaded, getToken])

  useEffect(() => {
    if (!isLoaded) return

    const sync = async () => {
      if (userId && user) {
        const userData = {
          id: userId,
          name:
            `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
            user.username ||
            'User',
          email: user.primaryEmailAddress?.emailAddress || '',
        }
        dispatch(login(userData))

        // Keep Prisma User row in sync for FK on posts
        try {
          await apiService.syncUser({
            name: userData.name,
            email: userData.email,
          })
        } catch (err) {
          // Don't block the UI if sync fails (API may be offline during local setup)
          console.warn('User sync failed:', err.message)
        }
      } else {
        dispatch(logout())
      }
      setLoading(false)
    }

    sync()
  }, [isLoaded, userId, user, dispatch])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-secondary-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500" />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-wrap content-between bg-gradient-to-b from-secondary-50 to-secondary-100">
      <div className="w-full block">
        <Header />
        <main className="min-h-[70vh]">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  )
}

export default App
