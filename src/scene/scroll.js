import Lenis from 'lenis'

// Smooth scrolling for the whole page.
export const lenis = typeof window !== 'undefined' ? new Lenis({ autoRaf: true, lerp: 0.09 }) : null

export const scrollTo = (selector) => lenis?.scrollTo(selector, { duration: 1.6 })

// Every <section data-shot> is one camera "shot". We measure where each starts,
// then turn the scroll position into { index, frac }: which shot we're in and
// how far through it (0–1).
let anchors = [0]

export function measureSections() {
  anchors = [...document.querySelectorAll('[data-shot]')].map(
    (el) => el.getBoundingClientRect().top + window.scrollY,
  )
}

export function readScroll() {
  const y = window.scrollY + 1
  let index = 0
  while (index < anchors.length - 1 && y >= anchors[index + 1]) index++
  const start = anchors[index]
  const end = anchors[index + 1] ?? start + window.innerHeight
  const frac = Math.min(Math.max((y - start) / (end - start), 0), 1)
  return { index, frac }
}

if (typeof window !== 'undefined') {
  new ResizeObserver(measureSections).observe(document.documentElement)
  window.addEventListener('load', measureSections)
}
