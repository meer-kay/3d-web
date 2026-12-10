import { create } from 'zustand'

// Mutable per-frame engine state. Read inside useFrame; never put this in React state
// (it changes 60 times a second and would re-render everything).
export const engineState = {
  angle: 0, // crank angle in degrees, 0–720 (one full 4-stroke cycle)
  delta: 0, // degrees advanced this frame (negative when scrolling backwards)
  drive: 'auto', // 'auto' = runs at rpm, 'scroll' = follows scrollTarget
  scrollTarget: 0,
}

// UI state: changes rarely, safe to subscribe to from React components.
export const useEngineStore = create((set) => ({
  playing: true,
  rpm: 40,
  stroke: 0, // 0 intake, 1 compression, 2 power, 3 exhaust
  scene: 0, // which page section the camera is on
  xray: false, // explore-mode toggle: burn the whole casing away
  peek: false, // hovering a "see inside" link

  togglePlaying: () => set((s) => ({ playing: !s.playing })),
  setRpm: (rpm) => set({ rpm }),
  setStroke: (stroke) => set({ stroke }),
  setScene: (scene) => set({ scene }),
  toggleXray: () => set((s) => ({ xray: !s.xray })),
  setPeek: (peek) => set({ peek }),
}))
