// Synthesised V8 sound (Web Audio, no audio files).
//
// Every time a cylinder fires we play one exhaust pulse: a short low "thump"
// (a sine that drops in pitch) plus a burst of filtered noise, panned toward
// that cylinder's bank. Because the pulses are triggered by the actual firing
// events, the sound follows the firing order, the speed slider and even
// scroll-scrubbing. A cross-plane V8 fires its banks unevenly
// (L R L L R L R R), which is where the classic V8 burble comes from.

let ctx = null
let master = null
let noise = null
let hum = null // continuous mechanical whir, louder at higher rpm

function noiseBuffer(context) {
  const len = context.sampleRate * 1
  const buf = context.createBuffer(1, len, context.sampleRate)
  const data = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    // Brown-ish noise: smoother and deeper than white noise.
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    data[i] = last * 3.5
  }
  return buf
}

function setup() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  noise = noiseBuffer(ctx)

  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -18
  comp.ratio.value = 4
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(comp).connect(ctx.destination)

  // Valvetrain / belt whir underneath the pulses.
  const src = ctx.createBufferSource()
  src.buffer = noise
  src.loop = true
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 1800
  bp.Q.value = 0.8
  const g = ctx.createGain()
  g.gain.value = 0
  src.connect(bp).connect(g).connect(master)
  src.start()
  hum = { gain: g, filter: bp }
}

export function soundOn() {
  if (!ctx) setup()
  ctx.resume()
  master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.15)
}

export function soundOff() {
  if (!ctx) return
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.08)
}

export const soundReady = () => Boolean(ctx) && ctx.state === 'running'

// rpm: how fast the crank is turning right now (for tone and the whir level).
export function setEngineSpeed(rpm) {
  if (!ctx) return
  const t = ctx.currentTime
  const k = Math.min(rpm / 600, 1)
  hum.gain.gain.setTargetAtTime(0.015 + 0.05 * k, t, 0.2)
  hum.filter.frequency.setTargetAtTime(1200 + 1600 * k, t, 0.2)
}

// One firing. side: -1 left bank, 1 right bank. rpm shapes the pulse length.
export function firePulse(side, rpm) {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime + 0.005
  const k = Math.min(rpm / 600, 1)
  const firingsPerSec = Math.max((rpm / 60) * 4, 1)
  const len = Math.min(0.22, 0.9 / firingsPerSec) // pulses get shorter as they crowd together
  const vary = 0.85 + Math.random() * 0.3 // no two firings are identical

  const pan = ctx.createStereoPanner()
  pan.pan.value = side * 0.35
  pan.connect(master)

  // Low thump
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(70 + 40 * k, t)
  osc.frequency.exponentialRampToValueAtTime(32 + 15 * k, t + len)
  const og = ctx.createGain()
  og.gain.setValueAtTime(0.0001, t)
  og.gain.exponentialRampToValueAtTime(0.55 * vary, t + 0.006)
  og.gain.exponentialRampToValueAtTime(0.0001, t + len)
  osc.connect(og).connect(pan)
  osc.start(t)
  osc.stop(t + len + 0.02)

  // Exhaust rasp: noise through a low-pass that opens up with revs
  const src = ctx.createBufferSource()
  src.buffer = noise
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = (380 + 1400 * k) * vary
  lp.Q.value = 3
  const ng = ctx.createGain()
  ng.gain.setValueAtTime(0.0001, t)
  ng.gain.exponentialRampToValueAtTime(0.7 * vary, t + 0.004)
  ng.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.8)
  src.connect(lp).connect(ng).connect(pan)
  src.start(t, Math.random() * 0.7)
  src.stop(t + len + 0.02)
}

// Pause audio while the tab is hidden.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return
    if (document.hidden) ctx.suspend()
    else if (master.gain.value > 0.01) ctx.resume()
  })
}
