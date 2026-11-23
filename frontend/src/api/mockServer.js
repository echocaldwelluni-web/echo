/* In-memory mock backend for dev-mode demo (see devMock.js). Simulates just
   enough of the real API surface — sessions, scrape jobs, website crawl,
   chat streaming, agent data/calls, billing — to click through the whole
   pipeline with no Supabase/scraper/Claude/Bland/Stripe configured. */

let seq = 1
const uid = (prefix) => `mock-${prefix}-${seq++}`
const now = () => new Date().toISOString()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// ── fixtures ────────────────────────────────────────────────────────────
let mockCard = { id: 'pm_mock', brand: 'visa', last4: '4242', exp_month: 12, exp_year: 2030, name: 'Alex Rivera' }
let profile = {
  first_name: 'Alex',
  last_name: 'Rivera',
  email: 'alex@example.com',
  onboarding_complete: false,
}

const DENTISTS = [
  { title: 'Downtown Smiles', address: '19 Broadway St, Asheville, NC', phone: '(828) 555-0142', website: 'https://downtownsmiles.example.com', review_rating: '4.9', review_count: 301, category: 'Dentist' },
  { title: 'Blue Ridge Dental', address: '210 Main St, Asheville, NC', phone: '(828) 555-0134', website: 'https://blueridgedental.example.com', review_rating: '4.8', review_count: 212, category: 'Dentist' },
  { title: 'Smile Studio', address: '88 Patton Ave, Asheville, NC', phone: '(828) 555-0198', website: 'https://smilestudio.example.com', review_rating: '4.6', review_count: 154, category: 'Dentist' },
  { title: 'Family Dental Care', address: '45 Biltmore Ave, Asheville, NC', phone: '', website: 'https://familydentalcare.example.com', review_rating: '4.3', review_count: 88, category: 'Dentist' },
  { title: 'Gentle Dental Group', address: '312 Haywood Rd, Asheville, NC', phone: '(828) 555-0177', website: '', review_rating: '4.1', review_count: 63, category: 'Dentist' },
]

const sessions = new Map()
const scrapeJobs = new Map()
const calls = new Map()

function seedSession() {
  const id = uid('session')
  sessions.set(id, {
    id,
    session_name: 'dentists',
    created_at: now(),
    updated_at: now(),
    chat_history: [
      { role: 'user', content: 'Which of these dentists looks best for a nervous first-time patient?', created_at: now() },
      {
        role: 'assistant',
        content:
          'Based on ratings and review volume, **Downtown Smiles** (4.9★, 301 reviews) and **Blue Ridge Dental** (4.8★, 212 reviews) stand out. Downtown Smiles pairs the highest rating with the most reviews, which is usually the strongest consistency signal — worth calling first.',
        created_at: now(),
      },
    ],
    scraped_maps: {
      keyword: 'dentists',
      lat: 35.5951,
      lng: -82.5515,
      radius_km: 10,
      zoom: 12,
      result_count: DENTISTS.length,
      results: DENTISTS,
      scraped_at: now(),
    },
    website_summaries: {
      status: 'done',
      total: 3,
      completed: 3,
      sites: [
        { business: 'Downtown Smiles', url: 'https://downtownsmiles.example.com', title: 'Downtown Smiles', success: true, content: 'Downtown Smiles is a modern, patient-first dental practice in Asheville offering cosmetic and family dentistry with same-day appointments.' },
        { business: 'Blue Ridge Dental', url: 'https://blueridgedental.example.com', title: 'Blue Ridge Dental', success: true, content: 'Blue Ridge Dental has served the Asheville area for over 20 years, specializing in family-friendly preventive care.' },
        { business: 'Smile Studio', url: 'https://smilestudio.example.com', title: 'Smile Studio', success: false },
      ],
    },
    scripts: {},
  })
  return id
}
seedSession()

function summaryOf(s) {
  return { id: s.id, session_name: s.session_name, created_at: s.created_at, updated_at: s.updated_at }
}

// ── request router ──────────────────────────────────────────────────────
export async function mockRequest(method, path, body) {
  await wait(180 + Math.random() * 220)
  const m = (re) => path.match(re)
  let mm

  if (method === 'GET' && path === '/api/v1/auth/me') {
    return { id: 'mock-user', email: profile.email, full_name: `${profile.first_name} ${profile.last_name}`, avatar_url: null, role: 'client' }
  }
  if (method === 'POST' && (path === '/api/v1/auth/login' || path === '/api/v1/auth/signup')) {
    return { access_token: 'dev-mock-token', refresh_token: 'dev-mock-refresh', token_type: 'bearer' }
  }
  if (method === 'POST' && path === '/api/v1/auth/sync') {
    return { id: 'mock-user', email: profile.email, full_name: `${profile.first_name} ${profile.last_name}`, avatar_url: null, role: 'client' }
  }
  if (method === 'POST' && path === '/api/v1/auth/logout') {
    return { ok: true }
  }
  if (method === 'GET' && path === '/api/v1/client/profile') {
    return { ...profile }
  }
  if (method === 'PUT' && path === '/api/v1/client/onboarding') {
    profile = { ...profile, ...body, onboarding_complete: true }
    return { ...profile }
  }
  if (method === 'POST' && path === '/api/v1/search') {
    const query = (body?.query || '').trim()
    const id = uid('session')
    const keyword = query.split(/\s+/).slice(0, 3).join(' ') || 'places'
    sessions.set(id, {
      id,
      session_name: query.slice(0, 60) || 'New chat',
      created_at: now(),
      updated_at: now(),
      chat_history: [],
      scraped_maps: { keyword, location: 'near you', intent: query, result_count: DENTISTS.length, results: DENTISTS, scraped_at: now() },
      website_summaries: { status: 'running', total: 3, completed: 0, sites: [] },
      scripts: {},
      _firstReply: true,
    })
    return { needs_location: false, session_id: id, session_name: query.slice(0, 60) || 'New chat', keyword, location: 'near you', result_count: DENTISTS.length }
  }
  if (method === 'GET' && path === '/api/v1/billing/status') {
    return { has_payment_method: !!mockCard, card: mockCard }
  }
  if (method === 'POST' && path === '/api/v1/billing/default') {
    mockCard = { id: body?.payment_method_id || 'pm_mock', brand: 'visa', last4: '4242', exp_month: 12, exp_year: 2030, name: 'Alex Rivera' }
    return { has_payment_method: true, card: mockCard }
  }
  if (method === 'PATCH' && path === '/api/v1/billing/card') {
    if (!mockCard) throw new Error('No card on file.')
    mockCard = { ...mockCard, name: body?.name ?? mockCard.name, exp_month: body?.exp_month ?? mockCard.exp_month, exp_year: body?.exp_year ?? mockCard.exp_year }
    return { has_payment_method: true, card: mockCard }
  }
  if (method === 'DELETE' && path === '/api/v1/billing/card') {
    mockCard = null
    return { has_payment_method: false, card: null }
  }

  if (method === 'POST' && path === '/api/v1/scrape') {
    return mockScrapeStart(body)
  }
  mm = m(/^\/api\/v1\/scrape\/([^/]+)$/)
  if (mm && method === 'GET') {
    return mockScrapeStatus(mm[1])
  }

  if (method === 'GET' && path === '/api/v1/sessions') {
    return [...sessions.values()].map(summaryOf).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
  }
  if (method === 'POST' && path === '/api/v1/sessions') {
    const id = uid('session')
    const session = {
      id,
      session_name: body?.session_name || 'New chat',
      created_at: now(),
      updated_at: now(),
      chat_history: [],
      scraped_maps: body?.scraped_maps || null,
      website_summaries: null,
      scripts: {},
    }
    sessions.set(id, session)
    return session
  }
  mm = m(/^\/api\/v1\/sessions\/([^/]+)$/)
  if (mm) {
    const s = sessions.get(mm[1])
    if (!s) throw new Error('Session not found')
    if (method === 'GET') return s
    if (method === 'PATCH') {
      s.session_name = body?.session_name ?? s.session_name
      s.updated_at = now()
      return summaryOf(s)
    }
    if (method === 'DELETE') {
      sessions.delete(mm[1])
      return { status: 'deleted' }
    }
  }

  mm = m(/^\/api\/v1\/sessions\/([^/]+)\/crawl-websites$/)
  if (mm) {
    const s = sessions.get(mm[1])
    if (!s) throw new Error('Session not found')
    if (method === 'POST') {
      const targets = (s.scraped_maps?.results || []).filter((b) => b.website)
      if (!s.website_summaries || s.website_summaries.status !== 'done') {
        s.website_summaries = { status: targets.length ? 'running' : 'done', total: targets.length, completed: 0, sites: [] }
        if (targets.length) runMockCrawl(s, targets)
      }
      return s.website_summaries
    }
    if (method === 'GET') return s.website_summaries || { status: 'idle', total: 0, completed: 0, sites: [] }
  }

  mm = m(/^\/api\/v1\/sessions\/([^/]+)\/messages$/)
  if (mm && method === 'POST') {
    const s = sessions.get(mm[1])
    if (!s) throw new Error('Session not found')
    const reply = cannedReply(body?.content)
    s.chat_history.push({ role: 'user', content: body?.content, created_at: now() })
    s.chat_history.push({ role: 'assistant', content: reply, created_at: now() })
    return { reply, session: summaryOf(s) }
  }

  mm = m(/^\/api\/v1\/sessions\/([^/]+)\/agent$/)
  if (mm && method === 'GET') {
    const s = sessions.get(mm[1])
    if (!s) throw new Error('Session not found')
    const businesses = (s.scraped_maps?.results || []).map((b) => ({
      name: b.title,
      phone: (b.phone || '').trim() || null,
      address: b.address,
      website: b.website,
      rating: b.review_rating,
      callable: !!(b.phone || '').trim(),
    }))
    return {
      call_context:
        'Your goal is to find a dental office ready to take a new, somewhat anxious adult patient soon. On each call, ask about availability this week, whether they handle nervous first-time patients gently, and what a first cleaning visit costs without insurance. You want to leave the call with a booked appointment or a clear next step.',
      businesses,
      fresh: true,
    }
  }
  mm = m(/^\/api\/v1\/sessions\/([^/]+)\/agent\/initiate$/)
  if (mm && method === 'POST') {
    const chosen = body?.businesses || []
    const out = chosen.map((b, i) => {
      const callId = uid('call')
      calls.set(callId, { startedAt: Date.now() + i * 900 })
      return { name: b.name, phone: b.phone, call_id: callId, status: 'initiated' }
    })
    return { initiated: out.length, failed: 0, calls: out, message: `Started ${out.length} call${out.length === 1 ? '' : 's'}` }
  }
  mm = m(/^\/api\/v1\/sessions\/([^/]+)\/agent\/test-call$/)
  if (mm && method === 'POST') {
    const callId = uid('call')
    calls.set(callId, { startedAt: Date.now() })
    return { status: 'initiated', phone_number: '(555) 010-1234', call_id: callId, message: 'Test call initiated to (555) 010-1234. Pick up to hear how the agent sounds.' }
  }
  if (method === 'POST' && path === '/api/v1/quick-call/plan') {
    const rough = (body?.prompt || '').trim()
    await wait(900)
    return { context:
`Goal: leave the call with a confirmed appointment or the earliest realistic option, plus the price, so the customer can decide without calling back.
Open: "Hi, this is Echo, an assistant calling on behalf of a customer who'd like to book a cleaning. Do you have a moment?"
Share: new patient, paying without insurance, prefers the next two weeks, mornings if possible.
Ask, in order:
1. Earliest morning slot in the next two weeks? (If none: earliest at any time, or a waitlist for cancellations.)
2. Price for a first visit with cleaning and X-rays, without insurance? (If they can't say: ask for a typical range and whether there's a new-patient offer.)
3. What should they bring, and is there paperwork to do ahead? (If unsure: ask for an email with the forms.)
Decide: book any morning slot in the next two weeks if the price is in a normal range; leave open anything over that or outside the window, and say you'll check and call back.
Close: read back the day, time, and price, ask for the name of who you spoke to, and thank them.
If voicemail: "Hi, this is Echo calling for a customer who'd like to book a first cleaning in the next two weeks. Please call back at the number on your screen, or we'll try again tomorrow. Thank you."

(Based on your note: ${rough.slice(0, 140)})` }
  }
  if (method === 'POST' && path === '/api/v1/quick-call/resolve') {
    const text = body?.prompt || ''
    const digits = (text.match(/\+?\d[\d\s().-]{6,}\d/) || [''])[0].replace(/[^\d+]/g, '')
    await wait(700)
    if (digits) return { phone_number: digits.startsWith('+') ? digits : '+1' + digits.replace(/^1/, ''), context: text, business: null, source: 'prompt' }
    throw new Error('Add the phone number to call, for example “Call +1 201 555 0100 and ask whether they have appointments this week.”')
  }
  if (method === 'POST' && path === '/api/v1/quick-call') {
    const callId = uid('call')
    calls.set(callId, { startedAt: Date.now() })
    await wait(600)
    return { call_id: callId, phone_number: body?.phone_number, context: body?.context, business: body?.business || null }
  }
  mm = m(/^\/api\/v1\/quick-call\/([^/]+)$/)
  if (mm && method === 'GET') {
    return mockCallStatus(mm[1])
  }
  mm = m(/^\/api\/v1\/sessions\/([^/]+)\/agent\/call\/([^/]+)$/)
  if (mm && method === 'GET') {
    return mockCallStatus(mm[2])
  }

  throw new Error(`Mock API: no handler for ${method} ${path}`)
}

export async function mockPostStream(path, body, onEvent) {
  const mm = path.match(/^\/api\/v1\/sessions\/([^/]+)\/messages\/stream$/)
  if (!mm) throw new Error(`Mock API: no stream handler for ${path}`)
  const s = sessions.get(mm[1])
  if (!s) throw new Error('Session not found')

  const userMsg = body?.content || ''
  s.chat_history.push({ role: 'user', content: userMsg, created_at: now() })
  await wait(400)

  const hasPlaces = (s.scraped_maps?.results || []).length > 0
  const wantsSearch = /\b(find|near me|nearby|dentist|plumber|restaurant|movers?|quotes?|book|who can)\b/i.test(userMsg)
  if (!hasPlaces && wantsSearch) {
    const keyword = userMsg.replace(/^(can you |please )?(find|look for|get|search for)( me)?( an?| some| the)?\s*/i, '').replace(/\s+(near me|nearby|around here).*$/i, '').split(/\s+/).slice(0, 4).join(' ') || 'places'
    onEvent({ type: 'status', text: `Looking for ${keyword} near you…` })
    await wait(900)
    s.scraped_maps = { keyword, location: null, intent: userMsg, result_count: DENTISTS.length, results: DENTISTS, scraped_at: now() }
    s.website_summaries = { status: 'running', total: 3, completed: 0, sites: [] }
    onEvent({ type: 'places', count: DENTISTS.length, keyword: s.scraped_maps.keyword, location: null })
    for (let done = 0; done <= 3; done++) {
      onEvent({ type: 'status', text: `Found ${DENTISTS.length} places. Reading their websites… ${done} of 3 done.` })
      s.website_summaries.completed = done
      await wait(600)
    }
    s.website_summaries.status = 'done'; s.website_summaries.finished_at = now()
  }

  const reply = (s.scraped_maps?.results || []).length ? cannedReply(userMsg) : plainReply(userMsg)
  let acc = ''
  const words = reply.split(' ')
  for (const w of words) {
    acc += (acc ? ' ' : '') + w
    onEvent({ type: 'delta', text: (acc === w ? w : ' ' + w) })
    await wait(18 + Math.random() * 30)
  }
  s.chat_history.push({ role: 'assistant', content: reply, created_at: now() })
  s.updated_at = now()
  onEvent({ type: 'done', session: summaryOf(s) })
}

function plainReply(msg) {
  if (/^(hi|hello|hey)\b/i.test(msg)) return "Hi! I'm Echo. I can answer questions, help you think something through, or find places and call them for you. What do you need?"
  return `Happy to help with that. Here's my take: ${msg.length > 60 ? 'it depends on what matters most to you, and I\'d lean towards the simpler option.' : 'I\'d keep it simple and go with the straightforward choice.'} If you want me to find a business or make a call, just say what and where.`
}

function cannedReply(userText) {
  const t = (userText || '').toLowerCase()
  if (t.includes('best') || t.includes('recommend') || t.includes('analyz')) {
    return (
      'Looking at ratings and review volume: **Downtown Smiles** (4.9★, 301 reviews) and **Blue Ridge Dental** ' +
      '(4.8★, 212 reviews) are the strongest options. Smile Studio (4.6★) is solid but has less review depth. ' +
      'Family Dental Care and Gentle Dental Group trail on rating and have thinner review counts — worth calling ' +
      'only if the top two can\'t take a new patient this week.'
    )
  }
  return (
    'From the scraped businesses and crawled sites, the top-rated, best-reviewed options are Downtown Smiles and ' +
    'Blue Ridge Dental. Ask me to compare specific ones, or open Agent mode to start calling.'
  )
}

function runMockCrawl(session, targets) {
  let i = 0
  const tick = () => {
    if (i >= targets.length) return
    const t = targets[i]
    session.website_summaries.sites.push({
      business: t.title,
      url: t.website,
      title: t.title,
      success: Math.random() > 0.15,
      content: `${t.title} is a local business in the scraped area. (Mock crawl content for demo purposes.)`,
      crawled_at: now(),
    })
    i += 1
    session.website_summaries.completed = i
    if (i >= targets.length) {
      session.website_summaries.status = 'done'
      session.website_summaries.finished_at = now()
    } else {
      setTimeout(tick, 900)
    }
  }
  setTimeout(tick, 900)
}

function mockCallStatus(callId) {
  const call = calls.get(callId)
  if (!call) return { call_id: callId, status: 'failed', completed: true, transcript: [], error: 'Call not found' }

  const elapsed = Date.now() - call.startedAt
  const script = [
    { role: 'assistant', text: "Hi, this is Alex's assistant calling about scheduling a dental appointment — do you have a moment?" },
    { role: 'user', text: 'Sure, go ahead.' },
    { role: 'assistant', text: "Great — I'm looking for an opening this week for a first-time visit. Do you have any availability?" },
    { role: 'user', text: 'We could do Thursday at 2pm.' },
    { role: 'assistant', text: "Thursday at 2pm works. I'll pass that along — thanks so much for your time!" },
  ]
  const revealed = Math.min(script.length, Math.floor(elapsed / 1500))
  const completed = revealed >= script.length
  return {
    call_id: callId,
    status: completed ? 'completed' : 'in_progress',
    completed,
    transcript: script.slice(0, revealed),
    duration_seconds: completed ? Math.round(elapsed / 1000) : null,
    error: null,
  }
}

// ── scrape job simulation ───────────────────────────────────────────────
export function mockScrapeStart(params) {
  const jobId = uid('scrapejob')
  scrapeJobs.set(jobId, { params, startedAt: Date.now() })
  return { job_id: jobId, status: 'ok' }
}

export function mockScrapeStatus(jobId) {
  const job = scrapeJobs.get(jobId)
  if (!job) throw new Error('Scrape job not found')
  const elapsed = Date.now() - job.startedAt
  const revealed = Math.min(DENTISTS.length, Math.floor(elapsed / 700))
  const done = revealed >= DENTISTS.length
  return {
    job_id: jobId,
    status: done ? 'done' : 'running',
    result_count: revealed,
    results: DENTISTS.slice(0, revealed),
  }
}
