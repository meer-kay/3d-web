import { useEffect, useRef } from 'react'
import { useEngineStore, engineState } from '../store'
import { STROKES } from '../engine/kinematics'
import { CYLINDERS, FIRING_ORDER, cylCycle, crankForCyl1 } from '../engine/layout'
import './Controls.css'

// Speed slider is logarithmic so slow speeds get fine control.
const MIN_RPM = 5
const MAX_RPM = 600
const toSlider = (rpm) => Math.log(rpm / MIN_RPM) / Math.log(MAX_RPM / MIN_RPM)
const fromSlider = (v) => Math.round(MIN_RPM * Math.pow(MAX_RPM / MIN_RPM, v))

const byNum = Object.fromEntries(CYLINDERS.map((c) => [c.num, c]))

// Updates every frame: write straight to the DOM, skip React renders.
// Lights up whichever cylinder fired most recently.
function FiringOrder() {
  const refs = useRef([])
  useEffect(() => {
    let id
    const tick = () => {
      let latest = 0
      let best = Infinity
      FIRING_ORDER.forEach((n, i) => {
        const sinceFire = cylCycle(engineState.angle, byNum[n]) - 350 // spark ≈ 350°
        const d = sinceFire < 0 ? sinceFire + 720 : sinceFire
        if (d < best) {
          best = d
          latest = i
        }
      })
      refs.current.forEach((el, i) => el?.classList.toggle('is-firing', i === latest))
      id = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <span className="hud__firing" title="Firing order">
      <span className="hud__muted">Firing</span>
      {FIRING_ORDER.map((n, i) => (
        <b key={n} ref={(el) => (refs.current[i] = el)}>{n}</b>
      ))}
    </span>
  )
}

export default function Controls() {
  const { playing, rpm, stroke, xray, exploded, togglePlaying, setRpm, toggleXray, toggleExploded } = useEngineStore()
  const current = STROKES[stroke]

  // Jump to the start of the next stroke and pause, for studying one stroke at a time.
  const nextStroke = () => {
    engineState.angle = crankForCyl1(((stroke + 1) % 4) * 180 + 1)
    if (playing) togglePlaying()
  }

  return (
    <div className="hud" style={{ '--accent': current.color }}>
      <ol className="hud__strokes">
        {STROKES.map((s, i) => (
          <li key={s.name} className={i === stroke ? 'is-active' : ''} style={{ '--c': s.color }}>
            <span className="hud__num">{i + 1}</span>
            {s.name}
          </li>
        ))}
      </ol>

      <p className="hud__desc">{current.desc}</p>

      <div className="hud__row">
        <button className="hud__btn" onClick={togglePlaying}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button className="hud__btn hud__btn--ghost" onClick={nextStroke}>
          Next stroke →
        </button>
        <button className={`hud__btn hud__btn--ghost ${xray ? 'is-on' : ''}`} onClick={toggleXray} aria-pressed={xray}>
          X-ray {xray ? 'on' : 'off'}
        </button>
        <button className={`hud__btn hud__btn--ghost ${exploded ? 'is-on' : ''}`} onClick={toggleExploded} aria-pressed={exploded}>
          {exploded ? 'Put together' : 'Take apart'}
        </button>
        <label className="hud__speed">
          <span>Speed</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.001}
            value={toSlider(rpm)}
            onChange={(e) => setRpm(fromSlider(Number(e.target.value)))}
          />
          <span className="hud__muted">{rpm} rpm</span>
        </label>
        <FiringOrder />
      </div>
    </div>
  )
}
