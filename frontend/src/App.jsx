import { Hero } from '@/components/Hero'
import { HowItWorks } from '@/components/HowItWorks'

export default function App() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <footer className="container border-t py-10 text-sm text-muted-foreground">
        © {new Date().getFullYear()} Echo
      </footer>
    </>
  )
}
