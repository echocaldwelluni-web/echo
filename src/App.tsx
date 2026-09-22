import { useEffect, useState } from 'react'
import {
  Activity, ArrowUpRight, BadgeCheck, Bell, Building2, CalendarDays, Check,
  ChevronRight, Clock3, CreditCard, History as HistoryIcon, LifeBuoy, Menu,
  Mic, MoreHorizontal, PhoneCall, Plus, Search, Send, Settings, Sparkles,
  UserRound, Users, WalletCards, X, Zap, Moon, Sun, SlidersHorizontal,
  ShieldCheck, Inbox, Globe2, Mail, Download, Trash2, Play, CircleStop,
  PanelLeftClose, PanelLeftOpen,
} from 'lucide-react'

type Page = 'home' | 'history' | 'contacts' | 'billing' | 'profile' | 'voice' | 'rules' | 'notifications' | 'approvals' | 'signin'
type Modal = 'signin' | 'credits' | null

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
  const [signedIn, setSignedIn] = useState(true)
  const [lightMode, setLightMode] = useState(false)
  const [cursor, setCursor] = useState({ x: 0, y: 0 })
  const [showWelcome, setShowWelcome] = useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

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
    if (!isCalling) return
    const timer = window.setTimeout(() => setIsCalling(false), 8500)
    return () => window.clearTimeout(timer)
  }, [isCalling])

  useEffect(() => {
    playWelcomeTone()
    const timer = window.setTimeout(() => setShowWelcome(false), 2100)
    return () => window.clearTimeout(timer)
  }, [])

  const enterEcho = () => {
    playWelcomeTone()
    setShowWelcome(false)
  }

  const startCall = (text = query) => {
    if (!text.trim()) return
    setQuery(text)
    setIsCalling(true)
  }

  return (
    <div className={`app-shell ${lightMode ? 'light-mode' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`} style={{ '--cursor-x': `${cursor.x}px`, '--cursor-y': `${cursor.y}px` } as React.CSSProperties} onPointerMove={(event) => setCursor({ x: event.clientX, y: event.clientY })}>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="cursor-mesh" />
      <aside className={`sidebar ${showMenu ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><span /></div>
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
            <button className="icon-button notification-button" onClick={() => setPage('notifications')}><Bell size={18} /><i /></button>
            <div className="account-wrap"><button className="profile-button" onClick={() => signedIn ? setShowAccountMenu((value) => !value) : setModal('signin')}><span>{signedIn ? 'SK' : <UserRound size={17} />}</span></button>{showAccountMenu && <AccountMenu setPage={setPage} signOut={() => { setSignedIn(false); setShowAccountMenu(false); setModal('signin') }} />}</div>
            <button className="theme-toggle" onClick={() => setLightMode((value) => !value)} aria-label="Toggle theme">{lightMode ? <Moon size={17} /> : <Sun size={17} />}</button>
          </div>
        </header>
        <div className="page-content">
          {page === 'home' && <Home query={query} setQuery={setQuery} startCall={startCall} isCalling={isCalling} />}
          {page === 'history' && <HistoryPage />}
          {page === 'contacts' && <ContactsPage />}
          {page === 'billing' && <BillingPage onCredits={() => setModal('credits')} />}
          {page === 'profile' && <ProfilePage setPage={setPage} />}
          {page === 'voice' && <VoiceStudioPage />}
          {page === 'rules' && <RulesPage />}
          {page === 'notifications' && <NotificationsPage />}
          {page === 'approvals' && <ApprovalsPage />}
          {page === 'signin' && <SignInPage onSignIn={() => { setSignedIn(true); setPage('home') }} />}
        </div>
      </main>
      {modal && <ModalView type={modal} close={() => setModal(null)} onSignIn={() => { setSignedIn(true); setModal(null); setPage('home') }} />}
      {showWelcome && <div className="welcome-screen" onClick={enterEcho}><div className="welcome-orbit orbit-one" /><div className="welcome-orbit orbit-two" /><div className="welcome-mark"><span /></div><div className="welcome-name">echo</div><p>good to have you here</p><button onClick={enterEcho}>Enter quietly <ArrowUpRight size={14} /></button></div>}
    </div>
  )
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active?: boolean; onClick: () => void }) {
  return <button className={`nav-item ${active ? 'active' : ''}`} onClick={onClick}>{icon}<span>{label}</span>{active && <ChevronRight size={14} />}</button>
}

function Home({ query, setQuery, startCall, isCalling }: { query: string; setQuery: (value: string) => void; startCall: (text?: string) => void; isCalling: boolean }) {
  const [showMap, setShowMap] = useState(false)
  const nearbySuggestions = ['Find restaurants near me', 'Show nearby hotels', 'Which company knows this best?', 'Compare places near me']
  return <div className="home-page">
    <div className="hero-copy">
      <div className="hero-kicker"><Sparkles size={15} /> The quiet shortcut to answers</div>
      <h1>What can <span>echo</span> find<br className="desktop-only" /> out for you?</h1>
      <p>Tell us what you need to know. We’ll search first, then call the right person when it matters.</p>
    </div>
    <div className={`search-wrap ${isCalling ? 'is-calling' : ''}`}>
      <div className="search-glow" />
      <textarea value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ask anything about a business..." rows={1} />
      <div className="search-tools"><button className="mic-button"><Mic size={18} /></button><button className="send-button" onClick={() => startCall()}><Send size={18} /></button></div>
      {query.length > 0 && !isCalling && <div className="autocomplete"><div><span>Before Echo calls</span><b>Would you like to add a detail?</b></div><button onClick={() => setQuery(`${query} — for this week`)}>This week</button><button onClick={() => setQuery(`${query} — nearest location`)}>Nearest</button><div className="suggestion-divider" />{nearbySuggestions.map((suggestion) => <button key={suggestion} onClick={() => suggestion.startsWith('Show') ? setShowMap(true) : setQuery(suggestion)}>{suggestion}</button>)}</div>}
    </div>
    {isCalling ? <LiveCall /> : <>
      <div className="suggestion-grid">{suggestions.map((item) => <button className="suggestion-card" key={item.label} onClick={() => setQuery(item.text)}><img className="suggestion-image" src={item.image} alt="" /><span className="emoji-float">{item.icon}</span><small>{item.label}</small><strong>{item.text}</strong><span className="card-hint">Review first <ArrowUpRight size={14} /></span></button>)}</div>
      {showMap && <NearbyMap close={() => setShowMap(false)} />}
      <div className="activity-heading"><span /><small>Recent activity</small><span /></div>
      <div className="recent-row"><div className="status-icon"><Check size={16} /></div><div><strong>Joe's Italian Restaurant</strong><p>Private dining available for 20 guests</p></div><time>4:32 PM</time><ArrowUpRight size={17} /></div>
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

function LiveCall() {
  const steps = ['Reading the request', 'Finding the right number', 'Calling Joe’s Italian Restaurant', 'Listening for your answer']
  return <section className="live-call">
    <div className="live-header"><div><span className="live-tag"><span className="live-dot" /> live now</span><h2>echo is on it<span className="blink-caret" /></h2><p>We’ll bring the answer back here in a moment.</p></div><div className="sonar"><i /><i /><i /><PhoneCall size={22} /></div></div>
    <div className="agent-track">{steps.map((step, index) => <div className={`agent-step step-${index}`} key={step}><div className="step-icon">{index < 2 ? <Check size={13} /> : index === 2 ? <PhoneCall size={14} /> : <Activity size={14} />}</div><span>{step}</span>{index === 2 && <em>speaking</em>}</div>)}</div>
    <div className="waveform">{Array.from({ length: 42 }).map((_, i) => <i key={i} style={{ animationDelay: `${i * 35}ms`, height: `${12 + ((i * 17) % 27)}px` }} />)}</div>
  </section>
}

function ContactsPage() {
  return <PageFrame eyebrow="Your network" title="Contacts" description="Businesses and people echo has helped you reach."><div className="page-toolbar"><div className="filter-search"><Search size={17} /><input placeholder="Search contacts" /></div><button className="primary-button"><Plus size={17} /> Add contact</button></div><div className="contact-grid">{contacts.map((contact) => <article className="contact-card" key={contact.name}><div className={`contact-avatar ${contact.color}`}>{contact.initials}</div><div className="contact-info"><div className="contact-title"><h3>{contact.name}</h3><MoreHorizontal size={17} /></div><span>{contact.type}</span><p><PhoneCall size={14} /> {contact.phone}</p><small>{contact.detail}</small></div><button className="round-action"><PhoneCall size={16} /></button></article>)}</div></PageFrame>
}

function HistoryPage() {
  const [selectedDay, setSelectedDay] = useState(21)
  const selectedCalls = calls.filter((call) => call.date.includes(`Sep ${selectedDay}`) || (selectedDay === 21 && call.date.startsWith('Today')))
  return <PageFrame eyebrow="Your trail of answers" title="Call history" description="A clear record of every question, answer, and follow-up."><div className="history-layout"><div className="calendar-card"><div className="calendar-head"><button aria-label="Previous month">‹</button><strong>September 2026</strong><button aria-label="Next month">›</button></div><div className="weekdays">{['Su','Mo','Tu','We','Th','Fr','Sa'].map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-grid">{Array.from({ length: 30 }, (_, i) => { const day = i + 1; const hasCall = [18, 19, 21].includes(day); return <button className={`${day === selectedDay ? 'today' : ''} ${hasCall ? 'has-call' : ''}`} onClick={() => setSelectedDay(day)} aria-label={`View calls for September ${day}`} key={day}>{day}</button> })}</div><div className="calendar-legend"><span /><small>Calls made</small></div><div className="selected-date"><CalendarDays size={15} /><div><strong>September {selectedDay}</strong><small>{selectedCalls.length ? `${selectedCalls.length} call${selectedCalls.length > 1 ? 's' : ''} on this date` : 'No calls on this date'}</small></div></div></div><div className="call-list"><div className="list-top"><h2>{selectedCalls.length ? `Calls on Sep ${selectedDay}` : 'All calls'}</h2><button className="date-filter" onClick={() => setSelectedDay(21)}><CalendarDays size={15} /> Reset date <ChevronRight size={14} /></button></div>{(selectedCalls.length ? selectedCalls : calls).map((call) => <article className="call-row" key={`${call.date}-${call.time}`}><div className={`call-badge ${call.status === 'Answered' ? 'answered' : 'missed'}`}><PhoneCall size={15} /></div><div className="call-main"><div><strong>{call.name}</strong><span>{call.date} · {call.time}</span></div><p>{call.summary}</p></div><div className="call-meta"><b>{call.duration}</b><small>{call.status}</small></div><ChevronRight size={16} /></article>)}</div></div></PageFrame>
}

function BillingPage({ onCredits }: { onCredits: () => void }) {
  return <PageFrame eyebrow="Clear, only when you use it" title="Pay as you go" description="No subscription and no unused credits. Every completed call is charged to your payment method."><div className="billing-top"><div><span className="mini-label">Available balance</span><strong className="balance">$18.40</strong><p>Calls are charged after they finish. Estimated $0.60–$1.20 per call.</p></div><button className="primary-button" onClick={onCredits}><CreditCard size={17} /> Add funds</button></div><div className="billing-grid"><div className="plan-card current"><div className="plan-label">Your usage <BadgeCheck size={16} /></div><h2>Pay as you go</h2><p>Use Echo when you need it, with a receipt for every call.</p><div className="plan-price">$0.84 <small>last call</small></div><div className="plan-line"><Check size={15} /> No monthly commitment</div><div className="plan-line"><Check size={15} /> Stop anytime</div></div><div className="plan-card featured"><div className="plan-label">Usage controls</div><h2>Stay in control</h2><p>Set a spending ceiling before Echo calls for you.</p><div className="plan-price">$10 <small>daily limit</small></div><div className="plan-line"><Check size={15} /> Approval before your limit</div><div className="plan-line"><Check size={15} /> Email receipt after each call</div><button className="dark-button" onClick={onCredits}>Manage funds <ArrowUpRight size={15} /></button></div></div><div className="invoice-row"><div><WalletCards size={18} /><span><strong>Payment method</strong><small>Visa ending in 4242 · charged per call</small></span></div><button className="text-button">Manage <ChevronRight size={15} /></button></div></PageFrame>
}

function PageFrame({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: React.ReactNode }) {
  return <div className="inner-page"><div className="page-heading"><div><div className="hero-kicker"><Sparkles size={14} /> {eyebrow}</div><h1>{title}</h1><p>{description}</p></div><button className="quiet-button"><LifeBuoy size={16} /> Help center</button></div>{children}</div>
}

function ModalView({ type, close, onSignIn }: { type: Exclude<Modal, null>; close: () => void; onSignIn: () => void }) {
  const signin = type === 'signin'
  return <div className="modal-backdrop" onClick={close}><div className="modal-card" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={close}><X size={18} /></button>{signin ? <><div className="modal-icon"><UserRound size={22} /></div><div className="modal-kicker">Login required</div><h2>Sign in to Echo</h2><p>You are signed out. Log in to use your account settings, credits, and saved calls.</p><button className="social-button" onClick={onSignIn}><span className="google-g">G</span> Continue with Google</button><button className="primary-button full" onClick={onSignIn}>Log in with email <ArrowUpRight size={16} /></button><small className="modal-foot">You can close this window and keep browsing.</small></> : <><div className="modal-icon mint-icon"><CreditCard size={22} /></div><div className="modal-kicker">Pay only when you call</div><h2>Add funds</h2><p>Keep a balance for completed calls. Echo charges your payment method per call, never by subscription.</p><div className="credit-options"><button className="credit-option"><strong>$10</strong><span>balance</span><b>~10 calls</b></button><button className="credit-option selected"><strong>$20</strong><span>balance</span><b>~20 calls</b><em>Recommended</em></button><button className="credit-option"><strong>$50</strong><span>balance</span><b>~50 calls</b></button></div><button className="primary-button full">Continue to payment <ArrowUpRight size={16} /></button><small className="modal-foot">Usage receipts are sent after each completed call.</small></>}</div></div>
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

function SignInPage({ onSignIn }: { onSignIn: () => void }) {
  return <div className="signin-page"><div className="signin-copy"><div className="brand-row"><div className="brand-mark"><span /></div><span className="brand-name">echo</span></div><div className="signin-quote"><span>“</span><h1>The answer is<br /><em>closer</em> than you think.</h1><p>Echo searches, calls, and brings back the details you do not have time to chase.</p></div></div><div className="signin-card"><div className="modal-icon"><UserRound size={22} /></div><div className="modal-kicker">Welcome to echo</div><h2>Sign in to continue</h2><p>Your next answer is closer than it looks.</p><button className="social-button" onClick={onSignIn}><span className="google-g">G</span> Continue with Google</button><button className="social-button" onClick={onSignIn}><span className="apple-mark">●</span> Continue with Apple</button><div className="or-line"><span>or</span></div><label>Email address<input placeholder="you@company.com" /></label><button className="primary-button full" onClick={onSignIn}>Continue <ArrowUpRight size={16} /></button><small className="modal-foot">By continuing, you agree to Echo’s terms and privacy policy.</small></div></div>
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
