/** Color de marca por tienda y variantes accesibles para la interfaz. */
export const DEFAULT_COLOR = '#0F766E'
export const THEME_COLORS = [
  { name: 'Esmeralda', value: DEFAULT_COLOR },
  { name: 'Azul', value: '#2563EB' },
  { name: 'Morado', value: '#7C3AED' },
  { name: 'Rosa', value: '#DB2777' },
  { name: 'Naranja', value: '#EA580C' },
  { name: 'Rojo', value: '#DC2626' },
  { name: 'Pizarra', value: '#334155' },
  { name: 'Negro', value: '#171717' },
]

export const validColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const normalize = value => validColor(value) ? value.toUpperCase() : DEFAULT_COLOR
const storageKey = tienda => tienda?.id != null ? 'catalogo_tema_' + tienda.id : null

export function getStoreColor(tienda) {
  if (validColor(tienda?.color_tema)) return normalize(tienda.color_tema)
  try {
    const key = storageKey(tienda)
    const value = key && localStorage.getItem(key)
    return normalize(value)
  } catch {
    return DEFAULT_COLOR
  }
}

export function saveLocalColor(tienda, color) {
  const key = storageKey(tienda)
  if (!key) return false
  try {
    localStorage.setItem(key, normalize(color))
    return true
  } catch {
    return false
  }
}

const hexToRgb = hex => normalize(hex).slice(1).match(/../g).map(v => parseInt(v, 16))
const rgbToHex = rgb => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const mix = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t)
const white = [255, 255, 255]
const black = [0, 0, 0]

function luminance(rgb) {
  return rgb.map(v => {
    const c = v / 255
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4
  }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
}

export function themeVars(color) {
  const raw = hexToRgb(color)
  // Ajustar colores claros para conservar contraste con texto blanco (WCAG AA).
  let primary = raw
  while (1.05 / (luminance(primary.map(Math.round)) + .05) < 4.5) {
    primary = mix(primary, black, .06)
  }
  const variant = (base, target, t) => rgbToHex(mix(base, target, t))
  return {
    '--brand-choice': normalize(color),
    '--brand': rgbToHex(primary),
    '--brand-dark': variant(primary, black, .38),
    '--brand-hover': variant(primary, black, .15),
    '--brand-soft': variant(raw, white, .89),
    '--brand-pale': variant(raw, white, .95),
    '--brand-border': variant(raw, white, .70),
    '--brand-focus': variant(primary, white, .47),
    '--brand-glow': rgbToHex(primary) + '26',
    '--theme-canvas': variant(raw, white, .96),
  }
}
