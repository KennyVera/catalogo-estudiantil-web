export const GENEROS = [
  { value: 'mujer', label: 'Mujer' },
  { value: 'hombre', label: 'Hombre' },
  { value: 'unisex', label: 'Unisex' },
]

export const mismaCategoria = (a, b) => a != null && b != null && String(a) === String(b)

export const buscarCategoria = (categorias, id) => categorias.find(c => mismaCategoria(c.id, id))

export const etiquetaGenero = genero => GENEROS.find(g => g.value === genero)?.label || ''

export function coincideGenero(producto, filtro, habilitado) {
  if (!habilitado || !filtro) return true
  if (filtro === 'sin-clasificar') return !etiquetaGenero(producto.genero)
  return producto.genero === filtro || (producto.genero === 'unisex' && ['mujer', 'hombre'].includes(filtro))
}
