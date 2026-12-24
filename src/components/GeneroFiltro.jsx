import { GENEROS } from '../utils/genero'

export default function GeneroFiltro({ value, onChange, incluirPendientes = false }) {
  const opciones = [{ value: '', label: 'Todos' }, ...GENEROS]
  if (incluirPendientes) opciones.push({ value: 'sin-clasificar', label: 'Sin clasificar' })
  return (
    <div className="genero-filtro" role="group" aria-label="Filtrar por género">
      <span className="genero-filtro-label">Género</span>
      <div className="genero-filtro-opciones">
        {opciones.map(opcion => (
          <button key={opcion.value} type="button" aria-pressed={value === opcion.value}
            onClick={() => onChange(opcion.value)} className="genero-filtro-btn">
            {opcion.label}
          </button>
        ))}
      </div>
    </div>
  )
}
