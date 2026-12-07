import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-base font-semibold ring-offset-background transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-lg shadow-black/10 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0',
        onEcho:
          'bg-echo-deep text-white shadow-[0_16px_40px_-16px_rgba(20,179,79,0.55)] hover:-translate-y-0.5 hover:bg-echo-dark active:translate-y-0 dark:bg-echo dark:text-echo-ink dark:shadow-[0_16px_40px_-16px_rgba(37,211,102,0.45)]',
        ghostOnEcho:
          'border border-echo/40 bg-echo/5 text-echo-dark backdrop-blur-sm hover:-translate-y-0.5 hover:border-echo hover:bg-echo/10 active:translate-y-0 dark:border-border dark:bg-card/80 dark:text-foreground dark:hover:border-echo/60 dark:hover:bg-accent',
        outline:
          'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
      },
      size: {
        default: 'h-12 px-7 py-2',
        sm: 'h-10 px-5 text-sm',
        lg: 'h-14 px-9 text-[17px]',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
)

const Button = React.forwardRef(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button, buttonVariants }
