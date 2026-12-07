import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { currentUser, logout, SessionError } from './services/session'
import type { SessionUser } from './services/session'
import './session.css'

type Auth = { user: SessionUser; signOut: () => Promise<void> }
const Context = createContext<Auth | null>(null)
export function useAuth(): Auth { const value = useContext(Context); if (!value) throw new Error('Authentication required'); return value }
export default function AuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState('')
  useEffect(() => { let live = true; currentUser().then(u => { if (live) setUser(u) }).catch(err => { if (live && !(err instanceof SessionError && err.status === 401)) setError('Unable to check your session. Please try signing in.') }).finally(() => { if (live) setLoading(false) }); const expired = () => { setUser(null); setError('Your session has expired. Please sign in again.') }; window.addEventListener('hms:session-expired', expired); return () => { live = false; window.removeEventListener('hms:session-expired', expired) } }, [])
  async function signOut() { setError(''); try { await logout(); setUser(null) } catch { try { await currentUser(); setError('Sign out failed. Please try again.') } catch (err) { if (err instanceof SessionError && err.status === 401) { setUser(null); setError('Your session has expired. Please sign in again.') } else setError('Unable to verify your session. Please try again.') } } }
  if (loading) return <main className="session-page"><p role="status">Checking your session…</p></main>
  if (!user) return <Context.Provider value={{user: {id: '', username: 'Guest', displayName: null, status: 'Guest', roles: [], permissions: []}, signOut}}>{children}</Context.Provider>
  return <Context.Provider value={{user, signOut}}>{error && <div role="alert">{error}</div>}{children}</Context.Provider>
}
