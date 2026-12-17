/**
 * Live state of the open destination's animation. The Director writes `step`;
 * scene parts read the eased `pos` (0 → last step) and `t` (seconds since arrival).
 */
export const show = { step: 0, pos: 0, t: 0 }

export function resetShow() {
  show.step = show.pos = show.t = 0
}
export function tickShow(dt: number) {
  show.t += dt
  show.pos += (show.step - show.pos) * (1 - Math.exp(-dt * 2.4))
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/** 1 while step `i` is on stage, easing to 0 either side. */
export const during = (i: number) => clamp01(1.35 - Math.abs(show.pos - i) * 1.9)
/** 0 → 1 as the story moves from step `i - 1` to `i`, and stays 1 afterwards. */
export const since = (i: number) => clamp01(show.pos - i + 1)
/** Opening flourish: 0 → 1 over `d` seconds after a short delay. */
export const opened = (delay = 0.6, d = 1.2) => {
  const k = clamp01((show.t - delay) / d)
  return k * k * (3 - 2 * k)
}
