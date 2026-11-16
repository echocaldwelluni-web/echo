import { useInView } from '@/components/landing/useInView'
import { cn } from '@/lib/utils'

/** Left-aligned section opener: a light, large headline and one plain lead sentence. */
export function SectionHeading({ title, lead, className, light = false }) {
  const [ref, inView] = useInView()
  return (
    <div ref={ref} className={cn('reveal max-w-[44rem]', inView && 'is-in', className)}>
      <h2
        className={cn(
          'text-balance text-[clamp(2rem,4.2vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.035em]',
          light ? 'text-white' : 'text-foreground'
        )}
      >
        {title}
      </h2>
      {lead && (
        <p
          className={cn(
            'mt-5 max-w-[36rem] text-[17px] leading-relaxed sm:text-lg',
            light ? 'text-white/80' : 'text-muted-foreground'
          )}
        >
          {lead}
        </p>
      )}
    </div>
  )
}
