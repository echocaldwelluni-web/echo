import {
  Stethoscope, Wrench, UtensilsCrossed, Home, Pill, Car, Scissors, PawPrint, Truck, Dumbbell, Wifi, Hotel,
} from 'lucide-react'

import { cn } from '@/lib/utils'

/**
 * A slow row of short category chips under the hero: the kinds of places Echo
 * calls. Clicking one drops a ready-made request into the box at the bottom of
 * the page. Reuses the marquee keyframes from landing.css.
 */
const CATEGORIES = [
  { icon: Stethoscope, label: 'Dentists', text: 'Call my dentist and move my cleaning to a morning next week.' },
  { icon: Wrench, label: 'Plumbers', text: 'Find a plumber near me who can come today.' },
  { icon: UtensilsCrossed, label: 'Restaurants', text: 'Book a table for six on Friday, somewhere with outdoor seating.' },
  { icon: Home, label: 'Landlords', text: 'Ask the landlord when the heating will be fixed.' },
  { icon: Pill, label: 'Pharmacies', text: 'Call the pharmacy and ask if my refill is ready.' },
  { icon: Car, label: 'Auto shops', text: 'Ask three body shops what a bumper repaint costs on a 2019 Civic.' },
  { icon: Truck, label: 'Movers', text: 'Get three quotes to move a two-bedroom apartment on the 14th.' },
  { icon: PawPrint, label: 'Vets', text: "Call the vet and move Biscuit's checkup to Saturday." },
  { icon: Dumbbell, label: 'Gyms', text: 'Call my gym and cancel my membership at the end of this month.' },
  { icon: Scissors, label: 'Tailors', text: 'Find a tailor who can hem a suit by Thursday.' },
  { icon: Wifi, label: 'Internet', text: 'Call the internet provider and ask why the bill went up.' },
  { icon: Hotel, label: 'Hotels', text: 'Find a hotel near me that allows dogs over 50 lbs.' },
]

export function CategoryStrip({ onPick, className }) {
  return (
    <div aria-label="Places Echo can call" className={cn('overflow-hidden', className)}>
      <div className="marquee flex" style={{ '--marquee-duration': '70s' }}>
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1} className="marquee-track flex shrink-0 gap-3 pr-3">
            {CATEGORIES.map(({ icon: Icon, label, text }) => (
              <li key={label}>
                <button
                  type="button"
                  tabIndex={copy === 1 ? -1 : 0}
                  onClick={() => onPick({ text })}
                  className="flex items-center gap-2 whitespace-nowrap rounded-full border border-echo/30 bg-white/70 px-4 py-2 text-sm font-medium text-echo-ink backdrop-blur-sm transition-colors hover:border-echo hover:bg-echo/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo dark:border-border dark:bg-card/70 dark:text-foreground dark:hover:border-echo/60"
                >
                  <Icon className="size-4 text-echo-dark dark:text-echo" />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  )
}
