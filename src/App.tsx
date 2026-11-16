import { useEffect, useRef, useState } from 'react'
import {
  Activity, ArrowUpRight, BadgeCheck, Bell, Building2, CalendarDays, Check,
  ChevronRight, Clock3, CreditCard, History as HistoryIcon, LifeBuoy, Menu,
  Mic, MoreHorizontal, PhoneCall, Plus, Search, Send, Settings, Sparkles,
  UserRound, Users, WalletCards, X, Zap, Moon, Sun, SlidersHorizontal,
  ShieldCheck, Inbox, Globe2, Mail, Download, Trash2, Play, CircleStop,
  PanelLeftClose, PanelLeftOpen,
} from 'lucide-react'

type Page = 'home' | 'history' | 'contacts' | 'billing' | 'profile' | 'voice' | 'rules' | 'notifications' | 'approvals' | 'help' | 'signin'
type Modal = 'signin' | 'credits' | 'payment' | null

type Business = {
  name?: string | null
  phone?: string | null
  address?: string | null
  website?: string | null
  rating?: string | null
  callable?: boolean
}

type AgentData = {
  call_context: string
  businesses: Business[]
}

type CallStatus = {
  status: string
  completed: boolean
  transcript: { role: string; text: string }[]
  error?: string | null
}

class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Content-Type', 'application/json')
  const token = localStorage.getItem('access_token')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`/api/v1${path}`, { ...init, headers })
  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = typeof payload === 'object' && payload !== null && 'detail' in payload && typeof payload.detail === 'string'
      ? payload.detail
      : `Request failed (${response.status})`
    throw new ApiError(detail, response.status)
  }
  return payload as T
}

function getBrowserLocation(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null)
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      () => resolve(null),
      { timeout: 8000, maximumAge: 5 * 60 * 1000 },
    )
  })
}

const suggestions = [
  { icon: '🏨', label: 'Hotels', text: 'Does this hotel allow dogs over 50 lbs?', image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=700&q=82' },
  { icon: '🍽️', label: 'Restaurants', text: 'Do they have a private room for 20 people?', image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=700&q=82' },
  { icon: '🩺', label: 'Healthcare', text: 'Do they accept my insurance?', image: 'https://images.unsplash.com/photo-1551076805-e1869033e561?auto=format&fit=crop&w=700&q=82' },
]

const contacts = [
  { name: "Joe's Italian Restaurant", type: 'Restaurant', phone: '(415) 555-0198', detail: 'Private dining available for 20 guests', initials: 'JI', color: 'coral' },
  { name: 'The Lumen Hotel', type: 'Hotel', phone: '(212) 555-0144', detail: 'Pet policy confirmed last Tuesday', initials: 'LH', color: 'mint' },
  { name: 'Northstar Health', type: 'Healthcare', phone: '(312) 555-0112', detail: 'BlueCross accepted', initials: 'NH', color: 'blue' },
  { name: 'Sonder & Co.', type: 'Professional services', phone: '(646) 555-0129', detail: 'Office hours: 9 AM - 6 PM', initials: 'SC', color: 'violet' },
]

const calls = [
  { date: 'Today, Sep 21', time: '4:32 PM', name: "Joe's Italian Restaurant", summary: 'Private dining available for 20 guests', status: 'Answered', duration: '02:14' },
  { date: 'Today, Sep 21', time: '1:08 PM', name: 'The Lumen Hotel', summary: 'Dogs up to 75 lbs welcome with a $50 fee', status: 'Answered', duration: '01:48' },
  { date: 'Yesterday, Sep 20', time: '11:41 AM', name: 'Northstar Health', summary: 'BlueCross PPO accepted for new patients', status: 'Answered', duration: '03:06' },
  { date: 'Sep 18, 2026', time: '9:16 AM', name: 'Sonder & Co.', summary: 'No answer after three attempts', status: 'No answer', duration: '00:42' },
]

function App() {
  const [page, setPage] = useState<Page>('home')
  const [modal, setModal] = useState<Modal>(null)
  const [query, setQuery] = useState('')
  const [isCalling, setIsCalling] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showAccountMenu, setShowAccountMenu] = useState(false)
  const [signedIn, setSignedIn] = useState(() => Boolean(localStorage.getItem('access_token')))
  const [lightMode, setLightMode] = useState(false)
  const [cursor, setCursor] = useState({ x: 0, y: 0 })
  const [showWelcome, setShowWelcome] = useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [micError, setMicError] = useState('')
  const [stripeStatus, setStripeStatus] = useState('')
  const [stripeBusy, setStripeBusy] = useState(false)
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [searchBusy, setSearchBusy] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [callError, setCallError] = useState('')
  const [searchSessionId, setSearchSessionId] = useState('')
  const [callContext, setCallContext] = useState('')
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [activeCall, setActiveCall] = useState<{ id: string; name: string; status: CallStatus | null } | null>(null)
  const accountWrapRef = useRef<HTMLDivElement>(null)
  const searchWrapRef = useRef<HTMLDivElement>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    const closeFloatingMenus = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (!accountWrapRef.current?.contains(target)) setShowAccountMenu(false)
      if (!searchWrapRef.current?.contains(target)) setShowSuggestions(false)
    }
    document.addEventListener('pointerdown', closeFloatingMenus)
    return () => document.removeEventListener('pointerdown', closeFloatingMenus)
  }, [])

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1))
    const accessToken = fragment.get('access_token')
    const refreshToken = fragment.get('refresh_token')
    if (accessToken) localStorage.setItem('access_token', accessToken)
    if (refreshToken) localStorage.setItem('refresh_token', refreshToken)
    if (accessToken) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)

    if (!localStorage.getItem('access_token')) {
      setSignedIn(false)
      return
    }
    let cancelled = false
    const validateSession = async () => {
      try {
        await apiRequest('/auth/me')
        if (accessToken) await apiRequest('/auth/sync', { method: 'POST' })
        if (!cancelled) setSignedIn(true)
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          localStorage.removeItem('access_token')
          localStorage.removeItem('refresh_token')
          if (!cancelled) {
            setSignedIn(false)
            setAuthError('Your session has expired. Please sign in again.')
          }
        } else if (!cancelled) {
          setAuthError(error instanceof Error ? error.message : 'Could not validate your session.')
        }
      }
    }
    void validateSession()
    return () => { cancelled = true }
  }, [])

  useEffect(() => () => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  useEffect(() => {
    if (page === 'home' || !mediaStreamRef.current) return
    mediaStreamRef.current.getTracks().forEach((track) => track.stop())
    mediaStreamRef.current = null
    setIsListening(false)
  }, [page])

  const playWelcomeTone = () => {
    try {
      const audio = new AudioContext()
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(392, audio.currentTime)
      oscillator.frequency.exponentialRampToValueAtTime(587, audio.currentTime + 0.28)
      gain.gain.setValueAtTime(0.0001, audio.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.07, audio.currentTime + 0.04)
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.45)
      oscillator.connect(gain)
      gain.connect(audio.destination)
      oscillator.start()
      oscillator.stop(audio.currentTime + 0.46)
    } catch {
      // Browsers can block autoplay or have no Web Audio support.
    }
  }

  useEffect(() => {
    if (!isCalling || !searchSessionId || !activeCall) return
    let cancelled = false
    const pollCall = async () => {
      try {
        const status = await apiRequest<CallStatus>(`/sessions/${searchSessionId}/agent/call/${activeCall.id}`)
        if (cancelled) return
        setActiveCall((current) => current ? { ...current, status } : current)
        if (status.completed || status.status === 'failed') setIsCalling(false)
      } catch (error) {
        if (cancelled) return
        setCallError(error instanceof Error ? error.message : 'Could not retrieve call status.')
        setIsCalling(false)
      }
    }
    const timer = window.setTimeout(() => void pollCall(), 3500)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [activeCall, isCalling, searchSessionId])

  useEffect(() => {
    playWelcomeTone()
    const timer = window.setTimeout(() => setShowWelcome(false), 4500)
    return () => window.clearTimeout(timer)
  }, [])

  const enterEcho = () => {
    playWelcomeTone()
    setShowWelcome(false)
  }

  const toggleListening = async () => {
    setMicError('')
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop())
      mediaStreamRef.current = null
      setIsListening(false)
      return
    }
    try {
      mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true })
      setIsListening(true)
    } catch {
      setIsListening(false)
      setMicError('Microphone access is unavailable. Check your browser permissions and try again.')
    }
  }

  const startStripeFlow = async (flow: 'portal' | 'checkout', amount?: number) => {
    setStripeBusy(true)
    setStripeStatus('')
    try {
      const response = await fetch(`/api/v1/billing/${flow === 'portal' ? 'portal-session' : 'checkout-session'}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        ...(amount ? { body: JSON.stringify({ amount_cents: amount * 100, currency: 'usd' }) } : {}),
      })
      if (!response.ok) throw new Error('The secure billing service is unavailable.')
      const result = await response.json() as { url?: string }
      if (!result.url) throw new Error('The billing service did not return a Stripe URL.')
      window.location.assign(result.url)
    } catch (error) {
      setStripeStatus(error instanceof Error ? error.message : 'Could not open secure billing.')
    } finally {
      setStripeBusy(false)
    }
  }

  const startCall = async (text = query) => {
    const prompt = text.trim()
    if (!prompt || searchBusy) return
    setQuery(prompt)
    setShowSuggestions(false)
    setSearchError('')
    setCallError('')
    setBusinesses([])
    setSearchSessionId('')
    setCallContext('')
    setActiveCall(null)
    setIsCalling(false)
    if (!signedIn) {
      setModal('signin')
      return
    }

    setSearchBusy(true)
    try {
      const search = async (location?: { lat: number; lng: number }) => apiRequest<{ needs_location?: boolean; session_id?: string }>('/search', {
        method: 'POST',
        body: JSON.stringify({ query: prompt, ...location }),
      })
      let result = await search()
      if (result.needs_location) {
        const location = await getBrowserLocation()
        if (!location) throw new Error('Echo needs your location for this search. Add a city or neighborhood to your request and try again.')
        result = await search(location)
      }
      if (!result.session_id) throw new Error('The search did not return a session. Please try again.')

      const agent = await apiRequest<AgentData>(`/sessions/${result.session_id}/agent`)
      setSearchSessionId(result.session_id)
      setCallContext(prompt)
      setBusinesses(agent.businesses)
      if (!agent.businesses.length) setSearchError('No matching businesses were returned. Try a more specific search or include a location.')
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : 'Search failed. Please try again.')
    } finally {
      setSearchBusy(false)
    }
  }

  const approveCall = async (business: Business) => {
    if (!searchSessionId || !business.phone || !signedIn || isCalling) return
    setCallError('')
    setIsCalling(true)
    try {
      const result = await apiRequest<{ calls: { name?: string | null; phone: string; call_id?: string | null; status: string; error?: string | null }[]; message: string }>(
        `/sessions/${searchSessionId}/agent/initiate`,
        {
          method: 'POST',
          body: JSON.stringify({
            call_context: callContext,
            businesses: [{ name: business.name ?? 'Business', phone: business.phone }],
          }),
        },
      )
      const call = result.calls.find((item) => item.call_id && item.status === 'initiated')
      if (!call?.call_id) {
        throw new Error(result.calls.find((item) => item.error)?.error || result.message || 'The call could not be started.')
      }
      setActiveCall({ id: call.call_id, name: business.name || call.phone, status: null })
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'The call could not be started.')
      setIsCalling(false)
    }
  }

  const signInWithEmail = async (email: string, password: string) => {
    setAuthBusy(true)
    setAuthError('')
    try {
      const tokens = await apiRequest<{ access_token: string; refresh_token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      localStorage.setItem('access_token', tokens.access_token)
      localStorage.setItem('refresh_token', tokens.refresh_token)
      await apiRequest('/auth/sync', { method: 'POST' })
      setSignedIn(true)
      setPage('home')
      setModal(null)
    } catch (error) {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      setAuthError(error instanceof Error ? error.message : 'Sign in failed.')
    } finally {
      setAuthBusy(false)
    }
  }

  const signInWithGoogle = async () => {
    setAuthBusy(true)
    setAuthError('')
    try {
      const result = await apiRequest<{ url: string }>('/auth/google')
      window.location.assign(result.url)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Google sign in is unavailable.')
      setAuthBusy(false)
    }
  }

  return (
    <div className={`app-shell ${lightMode ? 'light-mode' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`} style={{ '--cursor-x': `${cursor.x}px`, '--cursor-y': `${cursor.y}px` } as React.CSSProperties} onPointerMove={(event) => setCursor({ x: event.clientX, y: event.clientY })}>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="cursor-mesh" />
      <aside className={`sidebar ${showMenu ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <button className="brand-mark" aria-label="Expand sidebar" onClick={() => setSidebarCollapsed(false)}><span /></button>
          <span className="brand-name">echo</span>
          <button className="mobile-close icon-button" onClick={() => setShowMenu(false)}><X size={18} /></button>
        </div>
        <button className="new-call" onClick={() => { setPage('home'); setShowMenu(false) }}><Plus size={18} /><span>New call</span></button>
        <nav className="main-nav">
          <NavItem icon={<HistoryIcon size={19} />} label="History" active={page === 'history'} onClick={() => { setPage('history'); setShowMenu(false) }} />
          <NavItem icon={<Users size={19} />} label="Contacts" active={page === 'contacts'} onClick={() => { setPage('contacts'); setShowMenu(false) }} />
          <NavItem icon={<CreditCard size={19} />} label="Billing" active={page === 'billing'} onClick={() => { setPage('billing'); setShowMenu(false) }} />
          <div className="nav-divider" />
          <NavItem icon={<SlidersHorizontal size={19} />} label="Voice studio" active={page === 'voice'} onClick={() => { setPage('voice'); setShowMenu(false) }} />
          <NavItem icon={<Inbox size={19} />} label="Approvals" active={page === 'approvals'} onClick={() => { setPage('approvals'); setShowMenu(false) }} />
        </nav>
        <div className="sidebar-bottom">
          <div className="trial-card">
            <div className="eyebrow">Free trial <span>4 / 5</span></div>
            <div className="meter"><i /><i /><i /><i /><i className="empty" /></div>
            <strong>4 calls remaining</strong>
            <button className="outline-button" onClick={() => setModal('credits')}><Zap size={15} /> Add credits</button>
          </div>
          <button className="settings-link" onClick={() => setPage('profile')}><Settings size={18} /> Settings</button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="header-nav-controls"><button className="mobile-menu icon-button" onClick={() => setShowMenu(true)}><Menu size={21} /></button><button className="desktop-sidebar-toggle icon-button" onClick={() => setSidebarCollapsed((value) => !value)} aria-label={sidebarCollapsed ? 'Open sidebar' : 'Close sidebar'}>{sidebarCollapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}</button></div>
          <div className="topbar-note"><span className="pulse-dot" /> Ready to chase the details?</div>
          <div className="topbar-actions">
            <div className="call-pill"><span>Calls</span><b>4 free</b></div>
            {(page === 'home' || page === 'signin') && <button className="icon-button" aria-label="Help center" title="Help center" onClick={() => setPage('help')}><LifeBuoy size={17} /></button>}
            <button className="icon-button notification-button" onClick={() => setPage('notifications')}><Bell size={18} /><i /></button>
            <div className="account-wrap" ref={accountWrapRef}><button className="profile-button" onClick={() => signedIn ? setShowAccountMenu((value) => !value) : setModal('signin')}><span>{signedIn ? 'SK' : <UserRound size={17} />}</span></button>{showAccountMenu && <AccountMenu setPage={setPage} signOut={() => { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); setSignedIn(false); setShowAccountMenu(false); setModal('signin') }} />}</div>
            <button className="theme-toggle" onClick={() => setLightMode((value) => !value)} aria-label="Toggle theme">{lightMode ? <Moon size={17} /> : <Sun size={17} />}</button>
          </div>
        </header>
        <div className="page-content" onClickCapture={(event) => {
          const target = event.target
          if (target instanceof Element && target.closest('button')?.textContent?.includes('Help center')) setPage('help')
        }}>
          {page === 'home' && <Home query={query} setQuery={setQuery} startCall={startCall} isCalling={isCalling} showSuggestions={showSuggestions} setShowSuggestions={setShowSuggestions} searchWrapRef={searchWrapRef} isListening={isListening} micError={micError} toggleListening={toggleListening} onHistory={() => setPage('history')} businesses={businesses} searchBusy={searchBusy} searchError={searchError} callError={callError} onApproveCall={approveCall} activeCallName={activeCall?.name ?? ''} callStatus={activeCall?.status ?? null} />}
          {page === 'history' && <HistoryPage onHelp={() => setPage('help')} />}
          {page === 'contacts' && <ContactsPage onHelp={() => setPage('help')} onHistory={() => setPage('history')} />}
          {page === 'billing' && <BillingPage onCredits={() => setModal('credits')} onPayment={() => setModal('payment')} onHelp={() => setPage('help')} />}
          {page === 'profile' && <ProfilePage setPage={setPage} />}
          {page === 'voice' && <VoiceStudioPage />}
          {page === 'rules' && <RulesPage />}
          {page === 'notifications' && <NotificationsPage />}
          {page === 'approvals' && <ApprovalsPage />}
          {page === 'help' && <HelpCenterPage />}
          {page === 'signin' && <SignInPage onSignIn={signInWithEmail} onGoogle={signInWithGoogle} busy={authBusy} error={authError} />}
        </div>
      </main>
      {modal && <ModalView type={modal} close={() => setModal(null)} onSignIn={() => { setModal(null); setPage('signin') }} onStripe={(flow, amount) => void startStripeFlow(flow, amount)} stripeStatus={stripeStatus} stripeBusy={stripeBusy} />}
      {showWelcome && <div className="welcome-screen" onClick={enterEcho}><div className="welcome-orbit orbit-one" /><div className="welcome-orbit orbit-two" /><div className="welcome-mark"><span /></div><div className="welcome-name">echo</div><p>good to have you here</p><button onClick={enterEcho}>Enter quietly <ArrowUpRight size={14} /></button></div>}
    </div>
  )
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active?: boolean; onClick: () => void }) {
  return <button className={`nav-item ${active ? 'active' : ''}`} onClick={onClick}>{icon}<span>{label}</span>{active && <ChevronRight size={14} />}</button>
}

function Home({ query, setQuery, startCall, isCalling, showSuggestions, setShowSuggestions, searchWrapRef, isListening, micError, toggleListening, onHistory, businesses, searchBusy, searchError, callError, onApproveCall, activeCallName, callStatus }: { query: string; setQuery: (value: string) => void; startCall: (text?: string) => void; isCalling: boolean; showSuggestions: boolean; setShowSuggestions: (value: boolean) => void; searchWrapRef: React.RefObject<HTMLDivElement | null>; isListening: boolean; micError: string; toggleListening: () => void; onHistory: () => void; businesses: Business[]; searchBusy: boolean; searchError: string; callError: string; onApproveCall: (business: Business) => void; activeCallName: string; callStatus: CallStatus | null }) {
  const [showMap, setShowMap] = useState(false)
  const nearbySuggestions = ['Find restaurants near me', 'Show nearby hotels', 'Which company knows this best?', 'Compare places near me']
  return <div className="home-page">
    <div className="hero-copy">
      <div className="hero-kicker"><Sparkles size={15} /> The quiet shortcut to answers</div>
      <h1>What can <span>echo</span> find<br className="desktop-only" /> out for you?</h1>
      <p>Tell us what you need to know. We’ll search first, then call the right person when it matters.</p>
    </div>
    <div ref={searchWrapRef} className={`search-wrap ${isCalling ? 'is-calling' : ''} ${isListening ? 'is-listening' : ''}`}>
      <div className="search-glow" />
      <textarea value={query} onFocus={() => setShowSuggestions(true)} onChange={(event) => { setQuery(event.target.value); setShowSuggestions(true) }} placeholder="Ask anything about a business..." rows={1} />
      <div className="search-tools"><button className={`mic-button ${isListening ? 'recording' : ''}`} onClick={toggleListening} aria-label={isListening ? 'Stop listening' : 'Start voice input'} aria-pressed={isListening}>{isListening ? <CircleStop size={18} /> : <Mic size={18} />}</button><button className="send-button" onClick={() => { setShowSuggestions(false); void startCall() }} disabled={searchBusy} aria-label={searchBusy ? 'Searching' : 'Search businesses'}>{searchBusy ? <Activity size={18} /> : <Send size={18} />}</button></div>
      {(isListening || micError) && <div className={`listening-status ${micError ? 'listening-error' : ''}`} role="status">{isListening && <span className="recording-bars"><i /><i /><i /><i /><i /></span>}{micError || 'Listening · click the microphone to stop'}</div>}
      {query.length > 0 && !isCalling && <div className={`autocomplete ${showSuggestions ? 'autocomplete-open' : 'autocomplete-closed'}`} aria-hidden={!showSuggestions}><div><span>Before Echo calls</span><b>Would you like to add a detail?</b></div><button onClick={() => setQuery(`${query} — for this week`)}>This week</button><button onClick={() => setQuery(`${query} — nearest location`)}>Nearest</button><div className="suggestion-divider" />{nearbySuggestions.map((suggestion) => <button key={suggestion} onClick={() => suggestion.startsWith('Show') ? setShowMap(true) : setQuery(suggestion)}>{suggestion}</button>)}</div>}
    </div>
    {searchBusy && <div className="backend-progress" role="status"><Activity size={16} /> Searching businesses and preparing call options…</div>}
    {searchError && <div className="inline-notice backend-error" role="alert">{searchError}</div>}
    {callError && <div className="inline-notice backend-error" role="alert">{callError}</div>}
    {businesses.length > 0 && !activeCallName && <section className="business-results"><div className="business-results-heading"><div><span className="mini-label">Review before calling</span><h2>Businesses found</h2><p>Choose one business. Echo will only call after you approve.</p></div></div><div className="business-result-list">{businesses.map((business, index) => <article className="business-result" key={`${business.phone}-${business.name}-${index}`}><div className="business-result-copy"><strong>{business.name || 'Business'}</strong>{business.address && <span>{business.address}</span>}{business.phone && <small><PhoneCall size={13} /> {business.phone}</small>}{business.rating && <small>Rating {business.rating}</small>}</div><button className="primary-button" disabled={!business.phone || isCalling} onClick={() => onApproveCall(business)}><PhoneCall size={15} /> Approve & call</button></article>)}</div></section>}
    {activeCallName ? <LiveCall businessName={activeCallName} status={callStatus} /> : <>
      <div className="suggestion-grid">{suggestions.map((item) => <button className="suggestion-card" key={item.label} onClick={() => setQuery(item.text)}><img className="suggestion-image" src={item.image} alt="" /><span className="emoji-float">{item.icon}</span><small>{item.label}</small><strong>{item.text}</strong><span className="card-hint">Review first <ArrowUpRight size={14} /></span></button>)}</div>
      {showMap && <NearbyMap close={() => setShowMap(false)} />}
      <div className="activity-heading"><span /><small>Recent activity</small><span /></div>
      <button className="recent-row" onClick={onHistory}><div className="status-icon"><Check size={16} /></div><div><strong>Joe's Italian Restaurant</strong><p>Private dining available for 20 guests</p></div><time>4:32 PM</time><ArrowUpRight size={17} /></button>
    </>}
  </div>
}

function NearbyMap({ close }: { close: () => void }) {
  const places = [
    { name: "Joe's Italian Restaurant", type: 'Private dining · 0.4 mi', tone: 'map-pin-coral', x: '31%', y: '34%' },
    { name: 'The Lumen Hotel', type: 'Pet friendly · 0.8 mi', tone: 'map-pin-mint', x: '67%', y: '26%' },
    { name: 'Northstar Health', type: 'Insurance questions · 1.1 mi', tone: 'map-pin-blue', x: '58%', y: '70%' },
  ]
  return <section className="nearby-map-section"><div className="nearby-map-heading"><div><span className="mini-label">Suggestion only</span><h2>Places Echo could call</h2><p>Choose a place first. Echo will wait for your approval before calling.</p></div><button className="quiet-button" onClick={close}><X size={15} /> Close map</button></div><div className="map-layout"><div className="map-canvas"><div className="map-road road-one" /><div className="map-road road-two" /><div className="map-road road-three" />{places.map((place) => <button className={`map-pin ${place.tone}`} style={{ left: place.x, top: place.y }} key={place.name} aria-label={place.name}><span /></button>)}<div className="map-label label-one">Market St</div><div className="map-label label-two">Oak Avenue</div><div className="map-label label-three">Riverside</div></div><div className="place-list">{places.map((place) => <button className="place-row" key={place.name}><span className={`place-dot ${place.tone}`} /><span><strong>{place.name}</strong><small>{place.type}</small></span><ChevronRight size={15} /></button>)}<button className="place-row add-place"><Plus size={15} /><span><strong>Suggest another place</strong><small>Search by neighborhood or name</small></span></button></div></div></section>
}

function LiveCall({ businessName, status }: { businessName: string; status: CallStatus | null }) {
  const steps = ['Request approved', 'Business selected', `Calling ${businessName}`, status?.completed ? 'Answer received' : 'Listening for your answer']
  return <section className="live-call">
    <div className="live-header"><div><span className="live-tag"><span className="live-dot" /> {status?.completed ? 'call complete' : status?.status || 'connecting'}</span><h2>{status?.completed ? 'echo has an answer' : 'echo is on it'}<span className="blink-caret" /></h2><p>{status?.error || (status?.completed ? 'Your call transcript is ready below.' : `Calling ${businessName}. You can follow the live status here.`)}</p></div><div className="sonar"><i /><i /><i /><PhoneCall size={22} /></div></div>
    <div className="agent-track">{steps.map((step, index) => <div className={`agent-step step-${index}`} key={step}><div className="step-icon">{index < 2 ? <Check size={13} /> : index === 2 ? <PhoneCall size={14} /> : <Activity size={14} />}</div><span>{step}</span>{index === 2 && <em>speaking</em>}</div>)}</div>
    <div className="waveform">{Array.from({ length: 42 }).map((_, i) => <i key={i} style={{ animationDelay: `${i * 35}ms`, height: `${12 + ((i * 17) % 27)}px` }} />)}</div>
    {status?.transcript?.length ? <div className="call-transcript">{status.transcript.map((line, index) => <p key={`${line.role}-${index}`}><strong>{line.role === 'user' ? 'Business' : 'Echo'}:</strong> {line.text}</p>)}</div> : null}
  </section>
}

function ContactsPage({ onHelp, onHistory }: { onHelp: () => void; onHistory: () => void }) {
  const [contactList, setContactList] = useState(contacts)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  return <PageFrame eyebrow="Your network" title="Contacts" description="Businesses and people echo has helped you reach." onHelp={onHelp}><div className="page-toolbar"><div className="filter-search"><Search size={17} /><input placeholder="Search contacts" /></div><button className="primary-button"><Plus size={17} /> Add contact</button></div><div className="contact-grid">{contactList.map((contact) => <article className="contact-card" key={contact.name}><div className={`contact-avatar ${contact.color}`}>{contact.initials}</div><div className="contact-info"><div className="contact-title"><h3>{contact.name}</h3><div className="contact-menu-wrap"><button className="contact-menu-trigger" aria-label={`Options for ${contact.name}`} aria-expanded={openMenu === contact.name} onClick={() => setOpenMenu((value) => value === contact.name ? null : contact.name)}><MoreHorizontal size={17} /></button>{openMenu === contact.name && <div className="contact-menu"><button onClick={() => { setOpenMenu(null); onHistory() }}><HistoryIcon size={14} /> View call history</button><button onClick={async () => { try { await navigator.clipboard.writeText(contact.phone); setNotice(`${contact.phone} copied`) } catch { setNotice('Clipboard access is unavailable') } setOpenMenu(null) }}><PhoneCall size={14} /> Copy phone number</button><button onClick={() => { setContactList((items) => items.filter((item) => item.name !== contact.name)); setOpenMenu(null) }}><Trash2 size={14} /> Remove contact</button></div>}</div></div><span>{contact.type}</span><p><PhoneCall size={14} /> {contact.phone}</p><small>{contact.detail}</small></div><button className="round-action" aria-label={`Call ${contact.name}`}><PhoneCall size={16} /></button></article>)}</div>{notice && <div className="inline-notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={14} /></button></div>}</PageFrame>
}

function HistoryPage({ onHelp }: { onHelp: () => void }) {
  const [month, setMonth] = useState(new Date(2026, 8, 1))
  const [selectedDay, setSelectedDay] = useState<number | null>(21)
  const [dateMenuOpen, setDateMenuOpen] = useState(false)
  const monthIndex = month.getMonth()
  const year = month.getFullYear()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const firstWeekday = new Date(year, monthIndex, 1).getDay()
  const monthName = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const callCalendarDate = (dateLabel: string) => {
    const match = dateLabel.match(/([A-Za-z]{3})\s+(\d{1,2})(?:,\s*(\d{4}))?/)
    if (!match) return null
    const callYear = Number(match[3] ?? 2026)
    return { month: new Date(`${match[1]} 1, ${callYear}`).getMonth(), day: Number(match[2]), year: callYear }
  }
  const callsInMonth = calls.filter((call) => {
    const callDate = callCalendarDate(call.date)
    return callDate?.month === monthIndex && callDate.year === year
  })
  const callCountForDay = (day: number) => callsInMonth.filter((call) => callCalendarDate(call.date)?.day === day).length
  const selectedCalls = selectedDay === null ? callsInMonth : callsInMonth.filter((call) => callCalendarDate(call.date)?.day === selectedDay)
  const calendarCells = [...Array.from({ length: firstWeekday }, () => null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)]
  const shiftMonth = (amount: number) => { setMonth(new Date(year, monthIndex + amount, 1)); setSelectedDay(null) }
  const chooseDate = (value: string) => {
    if (!value) return
    const date = new Date(`${value}T12:00:00`)
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1))
    setSelectedDay(date.getDate())
    setDateMenuOpen(false)
  }
  return <PageFrame eyebrow="Your trail of answers" title="Call history" description="A clear record of every question, answer, and follow-up." onHelp={onHelp}><div className="history-layout"><div className="calendar-card"><div className="calendar-head"><button className="calendar-prev" aria-label="Previous month" onClick={() => shiftMonth(-1)}>‹</button><strong>{monthName}</strong><button className="calendar-next" aria-label="Next month" onClick={() => shiftMonth(1)}>›</button></div><div className="weekdays">{['Su','Mo','Tu','We','Th','Fr','Sa'].map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-grid">{calendarCells.map((day, index) => day === null ? <span className="calendar-empty" key={`empty-${index}`} aria-hidden="true" /> : <button className={`${day === selectedDay ? 'today' : ''} ${callCountForDay(day) ? 'has-call' : ''}`} onClick={() => setSelectedDay(day)} aria-label={`September ${day}, ${callCountForDay(day)} calls`} key={day}><span className="calendar-day-number">{day}</span>{callCountForDay(day) > 0 && <span className="calendar-count">{callCountForDay(day)}</span>}</button>)}</div><div className="calendar-legend"><span /><small>Calls made</small></div><div className="selected-date"><CalendarDays size={15} /><div><strong>{selectedDay ? `${month.toLocaleDateString('en-US', { month: 'long' })} ${selectedDay}` : monthName}</strong><small>{selectedDay === null ? `${callsInMonth.length} calls this month` : `${selectedCalls.length} call${selectedCalls.length === 1 ? '' : 's'} on this date`}</small></div></div></div><div className="call-list"><div className="list-top"><h2>{selectedDay === null ? 'All calls' : `Calls on ${month.toLocaleDateString('en-US', { month: 'short' })} ${selectedDay}`}</h2><div className="date-filter-wrap"><button className="date-filter" aria-expanded={dateMenuOpen} onClick={() => setDateMenuOpen((value) => !value)}><CalendarDays size={15} /> Reset date <ChevronRight size={14} /></button>{dateMenuOpen && <div className="date-filter-menu"><button onClick={() => { setSelectedDay(null); setDateMenuOpen(false) }}>Show all calls</button><button onClick={() => { setMonth(new Date(2026, 8, 1)); setSelectedDay(21); setDateMenuOpen(false) }}>September 21, 2026</button><label>Choose a date<input type="date" onChange={(event) => chooseDate(event.target.value)} /></label></div>}</div></div>{selectedCalls.length ? selectedCalls.map((call) => <article className="call-row" key={`${call.date}-${call.time}`}><div className={`call-badge ${call.status === 'Answered' ? 'answered' : 'missed'}`}><PhoneCall size={15} /></div><div className="call-main"><div><strong>{call.name}</strong><span>{call.date} · {call.time}</span></div><p>{call.summary}</p></div><div className="call-meta"><b>{call.duration}</b><small>{call.status}</small></div><ChevronRight size={16} /></article>) : <div className="empty-history">No calls match this date.</div>}</div></div></PageFrame>
}

function BillingPage({ onCredits, onPayment, onHelp }: { onCredits: () => void; onPayment: () => void; onHelp: () => void }) {
  return <PageFrame eyebrow="Clear, only when you use it" title="Pay as you go" description="No subscription and no unused credits. Every completed call is charged to your payment method." onHelp={onHelp}><div className="billing-top"><div><span className="mini-label">Available balance</span><strong className="balance">$18.40</strong><p>Calls are charged after they finish. Estimated $0.60–$1.20 per call.</p></div><button className="primary-button" onClick={onCredits}><CreditCard size={17} /> Add funds</button></div><div className="billing-grid"><div className="plan-card current"><div className="plan-label">Your usage <BadgeCheck size={16} /></div><h2>Pay as you go</h2><p>Use Echo when you need it, with a receipt for every call.</p><div className="plan-price">$0.84 <small>last call</small></div><div className="plan-line"><Check size={15} /> No monthly commitment</div><div className="plan-line"><Check size={15} /> Stop anytime</div></div><div className="plan-card featured"><div className="plan-label">Usage controls</div><h2>Stay in control</h2><p>Set a spending ceiling before Echo calls for you.</p><div className="plan-price">$10 <small>daily limit</small></div><div className="plan-line"><Check size={15} /> Approval before your limit</div><div className="plan-line"><Check size={15} /> Email receipt after each call</div><button className="dark-button" onClick={onCredits}>Manage funds <ArrowUpRight size={15} /></button></div></div><div className="invoice-row"><div><WalletCards size={18} /><span><strong>Payment method</strong><small>Managed securely by Stripe</small></span></div><button className="text-button" onClick={onPayment}>Manage <ChevronRight size={15} /></button></div></PageFrame>
}

function PageFrame({ eyebrow, title, description, children, onHelp }: { eyebrow: string; title: string; description: string; children: React.ReactNode; onHelp?: () => void }) {
  return <div className="inner-page"><div className="page-heading"><div><div className="hero-kicker"><Sparkles size={14} /> {eyebrow}</div><h1>{title}</h1><p>{description}</p></div><button className="quiet-button" onClick={onHelp}><LifeBuoy size={16} /> Help center</button></div>{children}</div>
}

function ModalView({ type, close, onSignIn, onStripe, stripeStatus, stripeBusy }: { type: Exclude<Modal, null>; close: () => void; onSignIn: () => void; onStripe: (flow: 'portal' | 'checkout', amount?: number) => void; stripeStatus: string; stripeBusy: boolean }) {
  const signin = type === 'signin'
  const [amount, setAmount] = useState(20)
  return <div className="modal-backdrop" onClick={close}><div className="modal-card" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={close} aria-label="Close"><X size={18} /></button>{signin ? <><div className="modal-icon"><UserRound size={22} /></div><div className="modal-kicker">Login required</div><h2>Sign in to Echo</h2><p>You are signed out. Log in to use your account settings, credits, and saved calls.</p><button className="social-button" onClick={onSignIn}><span className="google-g">G</span> Continue with Google</button><button className="primary-button full" onClick={onSignIn}>Log in with email <ArrowUpRight size={16} /></button><small className="modal-foot">You can close this window and keep browsing.</small></> : type === 'payment' ? <><div className="modal-icon mint-icon"><CreditCard size={22} /></div><div className="modal-kicker">Secure billing</div><h2>Payment method</h2><p>Your card details are managed in Stripe’s secure billing portal. Echo never stores your full card number.</p><button className="primary-button full" onClick={() => onStripe('portal')} disabled={stripeBusy}>{stripeBusy ? 'Opening Stripe…' : 'Open Stripe billing portal'} <ArrowUpRight size={16} /></button>{stripeStatus && <p className="stripe-status" role="status">{stripeStatus}</p>}<small className="modal-foot">You’ll return to Echo after updating your payment method.</small></> : <><div className="modal-icon mint-icon"><CreditCard size={22} /></div><div className="modal-kicker">Pay only when you call</div><h2>Add funds</h2><p>Choose an amount to continue through Stripe Checkout. Payment details stay on Stripe.</p><div className="credit-options">{[10, 20, 50].map((value) => <button className={`credit-option ${amount === value ? 'selected' : ''}`} onClick={() => setAmount(value)} key={value}><strong>${value}</strong><span>balance</span><b>~{value} calls</b>{value === 20 && <em>Recommended</em>}</button>)}</div><button className="primary-button full" onClick={() => onStripe('checkout', amount)} disabled={stripeBusy}>{stripeBusy ? 'Opening Stripe…' : 'Continue to payment'} <ArrowUpRight size={16} /></button>{stripeStatus && <p className="stripe-status" role="status">{stripeStatus}</p>}<small className="modal-foot">Usage receipts are sent after each completed call.</small></>}</div></div>
}

function AccountMenu({ setPage, signOut }: { setPage: (page: Page) => void; signOut: () => void }) {
  return <div className="account-menu"><div className="account-menu-head"><div className="profile-button small-profile">SK</div><div><strong>Shreeya Khanna</strong><small>shreeya@echo.app</small></div></div><button onClick={() => setPage('profile')}><UserRound size={15} /> Account settings</button><button onClick={() => setPage('voice')}><SlidersHorizontal size={15} /> Voice studio</button><button onClick={() => setPage('notifications')}><Bell size={15} /> Notifications <i /></button><div className="account-separator" /><button className="signout" onClick={signOut}>Sign out</button></div>
}

function ProfilePage({ setPage }: { setPage: (page: Page) => void }) {
  return <PageFrame eyebrow="Your echo identity" title="Account settings" description="Shape how Echo works around you."><div className="settings-layout"><section className="settings-panel"><div className="settings-panel-head"><div><h2>Personal details</h2><p>The details Echo uses when a call needs context.</p></div><div className="profile-orb">SK</div></div><div className="form-grid"><label>Full name<input value="Shreeya Khanna" readOnly /></label><label>Email address<input value="shreeya@echo.app" readOnly /></label><label>Timezone<select defaultValue="Pacific Time"><option>Pacific Time</option><option>Eastern Time</option><option>London</option></select></label><label>Language<select defaultValue="English (US)"><option>English (US)</option><option>English (UK)</option><option>Spanish</option></select></label></div><button className="dark-button">Save changes</button></section><section className="settings-panel"><div className="settings-panel-head"><div><h2>Privacy & data</h2><p>Stay in control of what Echo remembers.</p></div><ShieldCheck size={20} className="panel-accent" /></div><SettingToggle title="Keep call transcripts" detail="Save transcripts to your history" active /><SettingToggle title="Improve Echo" detail="Share anonymous feedback to make calls better" /><div className="danger-links"><button><Download size={15} /> Export my data</button><button><Trash2 size={15} /> Delete account</button></div></section></div><section className="settings-panel settings-links-panel"><div className="settings-panel-head"><div><h2>Rules & legal</h2><p>Decide what Echo may do, and review the documents that govern your account.</p></div><ShieldCheck size={20} className="panel-accent" /></div><button className="settings-link-row" onClick={() => setPage('rules')}><span className="settings-link-icon"><ShieldCheck size={16} /></span><span><strong>Agent Rules</strong><small>Approved topics, spending limits, sensitive information, and escalation triggers.</small></span><ChevronRight size={16} /></button><button className="settings-link-row"><span className="settings-link-icon"><Globe2 size={16} /></span><span><strong>Privacy policy</strong><small>How Echo handles calls, transcripts, and your personal data.</small></span><ChevronRight size={16} /></button><button className="settings-link-row"><span className="settings-link-icon"><Mail size={16} /></span><span><strong>Terms of service</strong><small>The simple rules for using Echo responsibly.</small></span><ChevronRight size={16} /></button></section></PageFrame>
}

function VoiceStudioPage() {
  const [recording, setRecording] = useState(false)
  return <PageFrame eyebrow="Make it sound like you" title="Voice studio" description="A voice that feels natural, clear, and unmistakably Echo."><div className="voice-layout"><section className="voice-stage"><div className="voice-stage-top"><div><span className="mini-label">Previewing voice</span><h2>Warm linen</h2><p>Friendly · Calm · Confident</p></div><div className="voice-visual"><div className="voice-core"><div className="voice-ring ring-one" /><div className="voice-ring ring-two" /><Mic size={21} /></div></div></div><div className="voice-wave">{Array.from({ length: 34 }).map((_, i) => <i key={i} style={{ height: `${10 + (i * 13) % 26}px` }} />)}</div><button className="dark-button"><Play size={15} /> Play sample</button></section><section className="settings-panel voice-controls"><div className="settings-panel-head"><div><h2>Fine tune</h2><p>Small changes, a big difference.</p></div><Sparkles size={18} className="panel-accent" /></div><label>Starting voice<select defaultValue="Warm linen"><option>Warm linen</option><option>Clear morning</option><option>Low tide</option><option>Bright paper</option></select></label><RangeControl label="Tone" left="Calm" right="Lively" value="62" /><RangeControl label="Speed" left="Measured" right="Swift" value="48" /><RangeControl label="Warmth" left="Neutral" right="Warm" value="72" /><RangeControl label="Confidence" left="Soft" right="Direct" value="66" /><label>Say it your way<textarea defaultValue="Friendly, calm, concise, never pushy." rows={3} /></label></section></div><section className="settings-panel behavior-panel"><div className="settings-panel-head"><div><h2>Call behavior</h2><p>Give Echo the right instincts before it picks up the phone.</p></div><PhoneCall size={19} className="panel-accent" /></div><div className="behavior-grid"><SettingToggle title="Ask follow-up questions" detail="Clarify details before committing" active /><SettingToggle title="Leave voicemail" detail="Leave a short message when needed" active /><SettingToggle title="Disclose it is an AI" detail="Be transparent at the start of every call" active /><SettingToggle title="Escalate to me" detail="Ask for help when the stakes are high" /></div><div className="record-box"><div><span className="mini-label">Optional voice recording</span><strong>{recording ? 'Listening for a sentence...' : 'Say it your way'}</strong><p>Record three short sentences so Echo can learn your rhythm.</p></div><button className={`record-button ${recording ? 'recording' : ''}`} onClick={() => setRecording((value) => !value)}>{recording ? <CircleStop size={16} /> : <Mic size={16} />}</button></div></section></PageFrame>
}

function RulesPage() {
  return <PageFrame eyebrow="The boundaries that matter" title="Agent rules" description="You decide what Echo may do, what it must avoid, and when it should ask you."><div className="rules-layout"><section className="settings-panel"><div className="settings-panel-head"><div><h2>Guardrails</h2><p>These rules are always in effect.</p></div><ShieldCheck size={20} className="panel-accent" /></div><SettingToggle title="Never book anything without my approval" detail="Echo asks first before confirming" active /><SettingToggle title="Ask about accessibility before price" detail="Prioritize access needs in the conversation" active /><SettingToggle title="Never share payment details" detail="Keep card and bank information private" active /><label>Maximum call duration <select defaultValue="5 minutes"><option>3 minutes</option><option>5 minutes</option><option>10 minutes</option></select></label></section><section className="settings-panel"><div className="settings-panel-head"><div><h2>Preferred answers</h2><p>Tell Echo what useful sounds like.</p></div><Sparkles size={18} className="panel-accent" /></div><label>Approved topics<textarea defaultValue="Hours, availability, accessibility, pricing, reservations, and general policies." rows={4} /></label><label>Forbidden topics<textarea defaultValue="Legal advice, medical diagnoses, financial commitments, and anything involving passwords." rows={4} /></label><button className="dark-button">Save rules <ArrowUpRight size={15} /></button></section></div><div className="escalation-strip"><div className="strip-icon"><Zap size={17} /></div><div><strong>Escalation is on</strong><p>Echo will pause and ask you when a decision affects money, safety, or privacy.</p></div><ChevronRight size={17} /></div></PageFrame>
}

function NotificationsPage() {
  return <PageFrame eyebrow="Stay in the loop" title="Notifications" description="Choose which moments Echo should bring back to you."><div className="settings-panel notification-panel"><div className="settings-panel-head"><div><h2>Notification center</h2><p>In-app alerts are always available here.</p></div><div className="unread-count">3 new</div></div><NotificationRow icon={<PhoneCall size={16} />} title="Call started" detail="Echo is calling Joe’s Italian Restaurant" time="Now" /><NotificationRow icon={<ShieldCheck size={16} />} title="Approval needed" detail="Echo needs permission to share your email" time="8m" urgent /><NotificationRow icon={<Check size={16} />} title="Call finished" detail="The Lumen Hotel answered your pet policy question" time="2h" /></div><section className="settings-panel"><div className="settings-panel-head"><div><h2>Optional alerts</h2><p>We will only send what you select.</p></div><Mail size={18} className="panel-accent" /></div><SettingToggle title="Email me when a call finishes" detail="A short summary and the full transcript" active /><SettingToggle title="Push when Echo needs approval" detail="Never miss a time-sensitive question" active /><SettingToggle title="Weekly activity recap" detail="A quiet overview every Monday" /></section></PageFrame>
}

function ApprovalsPage() {
  return <PageFrame eyebrow="Your permission, always" title="Approvals" description="A small inbox for decisions only you can make."><div className="approval-list"><ApprovalRow title="Share your email with Northstar Health" detail="Needed to send the insurance form you asked about." type="Personal information" /><ApprovalRow title="Reschedule your table at Joe’s" detail="The 7:30 PM table is no longer available. Echo found 8:15 PM." type="Reservation" /><ApprovalRow title="Confirm the $12 top-up" detail="Your free trial has one call remaining." type="Payment" /></div></PageFrame>
}

function HelpCenterPage() {
  return <PageFrame eyebrow="Here when you need us" title="Help center" description="Find a quick answer or reach the Echo support team."><section className="help-center-grid"><article><LifeBuoy size={18} /><h2>Using Echo</h2><p>Write a clear question, review the details, then send it when you are ready.</p><details><summary>How does a call start?</summary><p>Echo prepares the request first. A call only starts after you submit it.</p></details></article><article><CreditCard size={18} /><h2>Billing and payments</h2><p>Payment methods are updated through Stripe’s secure billing portal.</p><details><summary>Where can I update my card?</summary><p>Open Billing, choose Manage beside your payment method, then continue to Stripe.</p></details></article><article><ShieldCheck size={18} /><h2>Privacy and approvals</h2><p>Echo pauses for decisions that need your permission.</p><details><summary>Can I review my call history?</summary><p>Your recent calls and their outcomes are listed on the Call history page.</p></details></article><a className="help-contact" href="mailto:support@echo.app"><Mail size={17} /><span><strong>Contact support</strong><small>support@echo.app</small></span><ArrowUpRight size={16} /></a></section></PageFrame>
}

function SignInPage({ onSignIn, onGoogle, busy, error }: { onSignIn: (email: string, password: string) => void; onGoogle: () => void; busy: boolean; error: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  return <div className="signin-page"><div className="signin-copy"><div className="brand-row"><div className="brand-mark"><span /></div><span className="brand-name">echo</span></div><div className="signin-quote"><span>“</span><h1>The answer is<br /><em>closer</em> than you think.</h1><p>Echo searches, calls, and brings back the details you do not have time to chase.</p></div></div><form className="signin-card" onSubmit={(event) => { event.preventDefault(); onSignIn(email, password) }}><div className="modal-icon"><UserRound size={22} /></div><div className="modal-kicker">Welcome to echo</div><h2>Sign in to continue</h2><p>Your next answer is closer than it looks.</p><button className="social-button" type="button" onClick={onGoogle} disabled={busy}><span className="google-g">G</span> Continue with Google</button><div className="or-line"><span>or</span></div><label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <p className="stripe-status" role="alert">{error}</p>}<button className="primary-button full" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowUpRight size={16} /></button><small className="modal-foot">By continuing, you agree to Echo’s terms and privacy policy.</small></form></div>
}

function SettingToggle({ title, detail, active }: { title: string; detail: string; active?: boolean }) {
  const [enabled, setEnabled] = useState(Boolean(active))
  return <button className="setting-toggle" onClick={() => setEnabled((value) => !value)}><span><strong>{title}</strong><small>{detail}</small></span><i className={enabled ? 'enabled' : ''}><b /></i></button>
}

function RangeControl({ label, left, right, value }: { label: string; left: string; right: string; value: string }) {
  return <div className="range-control"><div><label>{label}</label><small>{left}<span>{right}</span></small></div><input type="range" defaultValue={value} /></div>
}

function NotificationRow({ icon, title, detail, time, urgent }: { icon: React.ReactNode; title: string; detail: string; time: string; urgent?: boolean }) {
  return <div className="notification-row"><div className={`notification-icon ${urgent ? 'urgent' : ''}`}>{icon}</div><div><strong>{title}</strong><p>{detail}</p></div><time>{time}</time></div>
}

function ApprovalRow({ title, detail, type }: { title: string; detail: string; type: string }) {
  return <article className="approval-row"><div className="approval-icon"><ShieldCheck size={18} /></div><div className="approval-copy"><span>{type}</span><h2>{title}</h2><p>{detail}</p></div><div className="approval-actions"><button className="quiet-button">Decline</button><button className="primary-button">Approve <Check size={15} /></button></div></article>
}

export default App
