import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { gsap, useGSAP, reducedMotion } from '@/lib/gsap'
import { IMG } from '@/lib/constants'
import FuzzyText from '@/components/bits/FuzzyText'
import { Handwritten } from '@/components/kit'

export default function NotFound() {
  const ref = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (reducedMotion()) return
    const q = gsap.utils.selector(ref)
    gsap.timeline({ delay: 0.3 })
      .from(q('.nf-moon'), { scale: 1.25, opacity: 0, filter: 'blur(24px)', duration: 2, ease: 'ink' })
      .from(q('.nf-num'), { y: 60, opacity: 0, duration: 1.1, ease: 'ink' }, 0.4)
      .from(q('.nf-cta'), { y: 24, opacity: 0, duration: 0.8 }, 1.6)
    gsap.to(q('.nf-moon'), { y: -18, duration: 6, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  }, { scope: ref })

  return (
    <div ref={ref} className="relative -mt-[var(--topbar-h)] grid min-h-[100svh] place-items-center overflow-hidden px-5 text-center">
      <img src={IMG.ryuk_moon} alt="" className="nf-moon grade-mono pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_10%,var(--color-ink-950)_75%)]" />
      <div className="relative">
        <div className="nf-num flex justify-center">
          <FuzzyText fontSize="clamp(120px, 22vw, 280px)" fontFamily="'Grenze Gotisch Variable', serif" fontWeight={700} color="#f4efe5" baseIntensity={0.12} hoverIntensity={0.5} enableHover>404</FuzzyText>
        </div>
        <p className="t-gothic mt-2 text-4xl text-bone-50 md:text-5xl">This page was never written.</p>
        <Handwritten text="No name, no fate, no page." className="mt-3 text-3xl" color="var(--accent-soft)" onView={false} delay={1.2} />
        <div className="nf-cta mt-10 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn btn-primary"><ArrowLeft size={18} /> Back to the dashboard</Link>
          <Link to="/tasks" className="btn btn-ghost">Open all tasks</Link>
        </div>
      </div>
    </div>
  )
}
