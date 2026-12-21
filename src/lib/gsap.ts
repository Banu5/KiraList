import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { Flip } from 'gsap/Flip'
import { Draggable } from 'gsap/Draggable'
import { InertiaPlugin } from 'gsap/InertiaPlugin'
import { CustomEase } from 'gsap/CustomEase'
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin, Flip, Draggable, InertiaPlugin, CustomEase, ScrambleTextPlugin, useGSAP)

CustomEase.create('ink', '0.22, 1, 0.36, 1')
CustomEase.create('quill', '0.65, 0, 0.35, 1')
CustomEase.create('drip', 'M0,0 C0.12,0 0.16,0.62 0.32,0.86 0.46,1.06 0.62,1 1,1')

gsap.defaults({ ease: 'ink', duration: 0.8 })

export const reducedMotion = () =>
  document.documentElement.dataset.motion === 'reduced' || window.matchMedia('(prefers-reduced-motion: reduce)').matches

export { gsap, ScrollTrigger, SplitText, Flip, Draggable, useGSAP }

/** True when an element is already on screen as its page opens. Those just appear; only what you scroll to animates in. */
export const onArrival = (el: Element | null) => !!el && el.getBoundingClientRect().top < window.innerHeight
