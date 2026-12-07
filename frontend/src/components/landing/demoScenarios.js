/**
 * Scripted replays for the "Watch Echo work" console. Every business, fact
 * and transcript line here is illustrative, written to show what a session
 * looks like, not a record of a real call.
 *
 * `known: true` means you already told Echo who to call, so the first stage
 * confirms the number instead of searching.
 */
export const SCENARIOS = [
  {
    id: 'dentist',
    label: 'Move my dentist appointment',
    known: true,
    prompt: 'Call Grove Street Dental and move my Thursday cleaning to any morning next week.',
    place: 'Number from your request',
    businesses: [
      { name: 'Grove Street Dental', rating: 4.7, reviews: 156, distance: 'Your dentist', pin: { x: 50, y: 46 },
        facts: ['Opens 7:30 am', 'Reschedule by phone', '24h notice policy'] },
    ],
    bestIndex: 0,
    bestReason: 'You told Echo who to call, so it only checked the hours and policies.',
    call: [
      { who: 'echo', text: "Hi, this is Echo, an assistant calling for one of your patients. They have a cleaning this Thursday and would like to move it to a morning next week." },
      { who: 'biz', text: 'Sure. What is the patient\'s name and date of birth?' },
      { who: 'echo', text: 'I\'ll share the name and date of birth they gave me for this call.' },
      { who: 'biz', text: 'Found it. We have Tuesday at 8 or Wednesday at 9:15.' },
      { who: 'echo', text: 'Tuesday at 8 works. Please cancel Thursday and book Tuesday at 8.' },
      { who: 'biz', text: 'Done. We\'ll text a confirmation.' },
    ],
    summary: {
      outcome: 'Moved to Tuesday, 8:00 am',
      facts: ['Thursday cleaning cancelled', 'Confirmation arrives by text', 'They ask for a day\'s notice if you need to move it again'],
    },
  },
  {
    id: 'plumber',
    label: 'Find an emergency plumber',
    prompt: 'Find a plumber near Hoboken who can come today for a burst pipe under the sink.',
    place: 'Hoboken, NJ',
    businesses: [
      { name: 'Hudson Pipe & Drain', rating: 4.8, reviews: 212, distance: '0.4 mi', pin: { x: 46, y: 38 },
        facts: ['24/7 emergency line', 'No weekend surcharge', 'Licensed NJ plumber'] },
      { name: 'Riverline Plumbing', rating: 4.6, reviews: 98, distance: '0.9 mi', pin: { x: 68, y: 56 },
        facts: ['Same-day for leaks', 'Flat call-out fee', 'Books online'] },
      { name: 'Mile Square Mechanical', rating: 4.9, reviews: 41, distance: '1.2 mi', pin: { x: 30, y: 66 },
        facts: ['Weekdays only', 'Heating specialist', 'Est. 1998'] },
      { name: 'A&M Emergency Plumbing', rating: 4.3, reviews: 317, distance: '2.1 mi', pin: { x: 78, y: 24 },
        facts: ['Open now', 'Dispatch fee applies', 'Serves all of Hudson County'] },
    ],
    bestIndex: 0,
    bestReason: 'Closest, open now, and no surcharge for today.',
    call: [
      { who: 'echo', text: "Hi, this is Echo, an assistant calling for a customer in Hoboken. There's a burst pipe under their kitchen sink. Can someone come out today?" },
      { who: 'biz', text: 'Yes, we can have a tech there between two and four this afternoon.' },
      { who: 'echo', text: "That works. What's the call-out fee, and does it go toward the repair?" },
      { who: 'biz', text: "It's ninety-five dollars, and we waive it if you book the repair with us." },
      { who: 'echo', text: 'Great. Please hold the two-to-four window. I\'ll pass the details along right now.' },
      { who: 'biz', text: "Done. We'll text the customer when the tech is on the way." },
    ],
    summary: {
      outcome: 'Visit booked for today, 2 to 4 pm',
      facts: ['Hudson Pipe & Drain, 0.4 miles away', '$95 call-out, waived if you book the repair', 'They text you when the tech is on the way'],
    },
  },
  {
    id: 'gym',
    label: 'Cancel my gym membership',
    known: true,
    prompt: 'Call Riverside Fitness and cancel my membership at the end of this month.',
    place: 'Number from your request',
    businesses: [
      { name: 'Riverside Fitness', rating: 4.1, reviews: 388, distance: 'Your gym', pin: { x: 50, y: 46 },
        facts: ['Cancel by phone or in person', '30 days\' notice', 'No cancellation fee after 12 months'] },
    ],
    bestIndex: 0,
    bestReason: 'Echo read the membership terms first, so it knows the notice period and that there is no fee.',
    call: [
      { who: 'echo', text: "Hi, this is Echo, an assistant calling for one of your members. They'd like to cancel their membership effective the end of this month." },
      { who: 'biz', text: 'We\'re sorry to hear that. Could I offer two months at half price instead?' },
      { who: 'echo', text: 'Thank you, but they\'ve decided to cancel. Your terms allow cancellation by phone with 30 days\' notice, and they\'re past the 12-month minimum.' },
      { who: 'biz', text: 'That\'s right. I\'ll process it now. The last billing date will be the 31st.' },
      { who: 'echo', text: 'Please email a cancellation confirmation to the address on the account.' },
      { who: 'biz', text: 'Sent. Is there anything else?' },
    ],
    summary: {
      outcome: 'Membership cancelled, last bill on the 31st',
      facts: ['Retention offer declined, as you asked', 'Confirmation emailed to the address on file', 'No cancellation fee'],
    },
  },
  {
    id: 'movers',
    label: 'Get moving quotes',
    prompt: 'Get three quotes to move a two-bedroom apartment from Jersey City to Newark on the 14th.',
    place: 'Jersey City → Newark',
    businesses: [
      { name: 'Two Rivers Moving', rating: 4.8, reviews: 402, distance: '1.8 mi', pin: { x: 34, y: 34 },
        facts: ['Hourly, 3-man crew', 'Free wardrobe boxes', 'Available the 14th'] },
      { name: 'Garden State Haulers', rating: 4.4, reviews: 129, distance: '3.2 mi', pin: { x: 58, y: 52 },
        facts: ['Flat-rate quotes', 'Stairs fee applies', 'Weekend availability'] },
      { name: 'Liberty Movers Co.', rating: 4.6, reviews: 211, distance: '2.5 mi', pin: { x: 74, y: 36 },
        facts: ['Video estimates', 'Packing add-on', 'Insured to $50k'] },
      { name: 'Hudson Lift & Load', rating: 4.1, reviews: 57, distance: '4.0 mi', pin: { x: 44, y: 70 },
        facts: ['Local only', 'No elevator moves', 'Cash discount'] },
    ],
    bestIndex: 2,
    bestReason: 'Does video estimates, so the quote is firm before moving day.',
    call: [
      { who: 'echo', text: "Hi, this is Echo, an assistant calling for someone moving a two-bedroom from Jersey City to Newark on the 14th. Could you give a quote?" },
      { who: 'biz', text: 'Sure. Any stairs or elevator on either end?' },
      { who: 'echo', text: 'Third-floor walk-up at pickup, elevator at the drop-off.' },
      { who: 'biz', text: 'Then we\'d estimate eleven to thirteen hundred with a three-person crew. We can firm it up on a video call.' },
      { who: 'echo', text: 'Perfect. Please hold the 14th and I\'ll pass along the video estimate link.' },
    ],
    summary: {
      outcome: 'Three quotes collected, best is $1,100 to $1,300',
      facts: ['Liberty Movers Co. holds the 14th pending a video estimate', 'Two Rivers Moving quoted hourly with a 3-man crew', 'Garden State Haulers adds a stairs fee'],
    },
  },
]

/**
 * Short lines of call dialogue for the hero ticker, drawn from the scenarios
 * above. Intros are skipped and long lines are left out so each pill reads at
 * a glance. Clicking a line replays its scenario in the console.
 */
export const TRANSCRIPT_LINES = SCENARIOS.flatMap((s) => {
  const biz = s.businesses[s.bestIndex]?.name || 'Business'
  return s.call
    .filter((l) => !l.text.startsWith('Hi, this is Echo') && l.text.length <= 88)
    .map((l) => ({ who: l.who, speaker: l.who === 'echo' ? 'Echo' : biz, text: l.text, scenarioId: s.id }))
})

export const MARQUEE_PROMPTS = [
  ...SCENARIOS.map((s) => ({ text: s.prompt, scenarioId: s.id })),
  { text: 'Call the pharmacy and ask if my refill is ready.' },
  { text: 'Ask the landlord when the heating will be fixed.' },
  { text: 'Book a table for six on Friday, somewhere with outdoor seating.' },
  { text: 'Call the vet and move Biscuit\'s checkup to Saturday.' },
  { text: 'Ask three body shops what a bumper repaint costs on a 2019 Civic.' },
  { text: 'Call the internet provider and ask why the bill went up.' },
  { text: 'Find a tailor who can hem a suit by Thursday.' },
  { text: 'Ask the hardware store if they cut keys for a Schlage deadbolt.' },
]
