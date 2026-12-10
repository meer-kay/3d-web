import { useEffect } from 'react'
import { STROKES } from '../engine/kinematics'
import { useEngineStore } from '../store'
import { scrollTo } from '../scene/scroll'
import Controls from './Controls'
import './Page.css'

// Fade/slide text in as it scrolls into view.
function useRevealOnScroll() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting)),
      { threshold: 0.25 },
    )
    document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
}

function Nav() {
  return (
    <nav className="nav">
      <a className="nav__brand" href="#top" onClick={(e) => (e.preventDefault(), scrollTo(0))}>
        Piston<span>/01</span>
      </a>
      <div className="nav__links">
        <a href="#intro" onClick={(e) => (e.preventDefault(), scrollTo('#intro'))}>How it works</a>
        <a href="#explore" onClick={(e) => (e.preventDefault(), scrollTo('#explore'))}>Explore</a>
      </div>
    </nav>
  )
}

function Hero() {
  const setPeek = useEngineStore((s) => s.setPeek)
  return (
    <section className="hero" id="top" data-shot>
      <p className="hero__eyebrow" data-reveal>The V8 engine, explained</p>
      <h1 className="hero__title">
        <span>How an</span>
        <span className="hero__outline">engine works</span>
      </h1>
      <div className="hero__foot">
        <p className="hero__hint">
          <span className="hero__dot" /> Move your cursor over the engine to look inside
        </p>
        <button
          className="pill"
          onMouseEnter={() => setPeek(true)}
          onMouseLeave={() => setPeek(false)}
          onClick={() => scrollTo('#intro')}
        >
          See inside ↓
        </button>
      </div>
    </section>
  )
}

function Intro() {
  return (
    <section className="intro" id="intro" data-shot>
      <div className="intro__text" data-reveal>
        <p className="eyebrow">Inside the casing</p>
        <h2>Every engine is a controlled series of explosions.</h2>
        <p>
          Air and fuel go in, a spark sets them off, and the blast shoves a piston down. A V8 does
          this in eight cylinders, one firing every quarter turn of the crank, thousands of times a
          minute. Each cylinder runs through the same four strokes. Let’s follow cylinder 1.
        </p>
        <p className="muted">Keep scrolling. From here on, the scrollbar turns the crankshaft.</p>
      </div>
    </section>
  )
}

function Stroke({ stroke, i }) {
  return (
    <section className="stroke" data-shot style={{ '--c': stroke.color }}>
      <div className="stroke__sticky">
        <article className="stroke__card" data-reveal>
          <p className="stroke__num">0{i + 1}<span>/04 · Cylinder 1</span></p>
          <h2 className="stroke__name">{stroke.name}</h2>
          <p className="stroke__desc">{stroke.desc}</p>
          <dl className="stroke__facts">
            {stroke.facts.map(([k, val]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{val}</dd>
              </div>
            ))}
            <div>
              <dt>Crank</dt>
              <dd>{i * 180}° → {(i + 1) * 180}°</dd>
            </div>
          </dl>
        </article>
      </div>
    </section>
  )
}

function Explore() {
  return (
    <section className="explore" id="explore" data-shot>
      <header className="explore__head" data-reveal>
        <p className="eyebrow">Your turn</p>
        <h2>Take it for a spin</h2>
        <p className="muted">Cut through the casing with your cursor, or switch on X-ray.</p>
      </header>
      <Controls />
    </section>
  )
}

export default function Page() {
  useRevealOnScroll()
  return (
    <>
      <Nav />
      <main className="page">
        <Hero />
        <Intro />
        {STROKES.map((s, i) => (
          <Stroke key={s.name} stroke={s} i={i} />
        ))}
        <Explore />
        <footer className="footer">
          <span>Piston/01. An interactive engine explainer.</span>
          <span className="muted">Built with Three.js + React Three Fiber</span>
        </footer>
      </main>
    </>
  )
}
