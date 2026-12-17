/**
 * The wish currently in flight: its words as points of light. The Director
 * launches it; WishSky animates `t` and draws it.
 */
export const wishFx = {
  t: -1, // seconds since launch, or -1 when idle
  version: 0,
  points: new Float32Array(0), // x, y in "text widths", centred on 0,0
}
export const GATHER = 1.5
export const HOLD = 1.5
export const FLY = 3
const COUNT = 2600

/** Split into lines that fill a roughly 3:1 block. */
function wrap(text: string) {
  const width = Math.max(14, Math.ceil(Math.sqrt(text.length * 5)))
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    if (line && (line + ' ' + word).length > width) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  lines.push(line)
  return lines
}

/** Draws the text off-screen, samples its pixels, and returns the flight time in seconds. */
export function launchWish(text: string) {
  const lines = wrap(text)
  const size = 64
  const el = document.createElement('canvas')
  const c = el.getContext('2d', { willReadFrequently: true })!
  const font = `600 ${size}px 'Bricolage Grotesque Variable', 'Ubuntu', sans-serif`
  c.font = font
  el.width = Math.ceil(Math.max(...lines.map((l) => c.measureText(l).width))) + 20
  el.height = Math.ceil(lines.length * size * 1.25)
  c.font = font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#fff'
  lines.forEach((l, i) => c.fillText(l, el.width / 2, (i + 0.5) * size * 1.25))
  const { data } = c.getImageData(0, 0, el.width, el.height)
  const lit: number[] = []
  for (let y = 0; y < el.height; y += 2) for (let x = 0; x < el.width; x += 2) if (data[(y * el.width + x) * 4 + 3] > 120) lit.push(x, y)
  const n = lit.length / 2
  const points = new Float32Array(COUNT * 2)
  if (n)
    for (let i = 0; i < COUNT; i++) {
      const k = Math.floor((i / COUNT) * n) * 2
      points[i * 2] = lit[k] / el.width - 0.5
      points[i * 2 + 1] = (el.height / 2 - lit[k + 1]) / el.width
    }
  wishFx.points = points
  wishFx.version++
  wishFx.t = 0
  return GATHER + HOLD + FLY + 0.6
}
