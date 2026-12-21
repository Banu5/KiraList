import { IMG } from '@/lib/constants'
import { gsap, reducedMotion } from '@/lib/gsap'
import { Feathers } from '@/components/fx/Feathers'

const fade = (g: string) => ({ WebkitMaskImage: g, maskImage: g })

/** The moonlit scene behind the front door. The lg- classes are what the entrance and the parallax move. */
export function Scene() {
  return (
    <>
      <div className="lg-moon pointer-events-none absolute left-1/2 top-[38%] aspect-square w-[min(120vw,980px)] -translate-x-1/2 -translate-y-1/2">
        <img src={IMG.winged_moon} alt="" className="h-full w-full rounded-full object-cover opacity-70 grade-mono" style={fade('radial-gradient(circle, #000 42%, transparent 70%)')} />
        <div className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, rgba(212,22,44,0.12), transparent 60%)' }} />
      </div>
      <div className="lg-cath pointer-events-none absolute inset-x-0 bottom-0 h-[62vh] opacity-90" style={{ backgroundImage: `url(${IMG.cathedral_silhouette})`, backgroundSize: 'cover', backgroundPosition: 'center 30%', mixBlendMode: 'multiply', filter: 'grayscale(1) contrast(1.4)', ...fade('linear-gradient(to top, #000 40%, transparent)') }} />
      <Feathers density={0.7} mix={0.3} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_40%,transparent,rgba(7,7,8,0.85)_90%)]" />
    </>
  )
}

/** Pointer parallax across the layered scene. */
export function sceneParallax(e: React.PointerEvent) {
  if (reducedMotion() || e.pointerType !== 'mouse') return
  const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5
  gsap.to('.lg-moon', { x: x * -26, y: y * -18, duration: 1.4, ease: 'power3' })
  gsap.to('.lg-cath', { x: x * -48, duration: 1.4, ease: 'power3' })
}
