// Touch-first devices (phones, tablets) get lighter rendering settings.
export const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
