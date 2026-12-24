import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Camera, CheckCircle2, Trash2, User } from 'lucide-react'
import { obtenerPerfilPersonal, guardarPerfilPersonal, subirAvatarTienda } from '../services/tiendaService'
import { normalizarUsuario, usuarioTieneCaracteresValidos } from '../utils/registro'

function datosIniciales(tienda, datos = {}) {
  return {
    nombre: datos.nombre || '', apellido: datos.apellido || '',
    genero: datos.genero || '', fecha_nacimiento: datos.fecha_nacimiento || '',
    usuario: datos.usuario || tienda.usuario || '',
    avatar_url: Object.prototype.hasOwnProperty.call(datos, 'avatar_url') ? (datos.avatar_url || '') : (tienda.avatar_url || ''),
  }
}

const hoyLocal = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function PerfilPersonal({ tienda, onActualizado, styles }) {
  const [guardado, setGuardado] = useState(() => datosIniciales(tienda))
  const [form, setForm] = useState(() => datosIniciales(tienda))
  const [archivo, setArchivo] = useState(null)
  const [preview, setPreview] = useState('')
  const [imagenError, setImagenError] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [disponible, setDisponible] = useState(false)
  const [mensaje, setMensaje] = useState(null)
  const fotoInput = useRef(null)
  const ultimoAvatar = useRef(tienda.avatar_url || '')

  useEffect(() => {
    let activo = true
    setCargando(true)
    setDisponible(false)
    setMensaje(null)
    obtenerPerfilPersonal(tienda).then(({ data, error }) => {
      if (!activo) return
      if (error) {
        setMensaje({ error: true, texto: error.code === 'PGRST202' || error.code === '42501'
          ? 'Para guardar datos personales, completa primero la actualización de seguridad de la base de datos.'
          : 'No se pudo cargar el perfil. Vuelve a iniciar sesión o inténtalo nuevamente.' })
      } else {
        const datos = datosIniciales(tienda, data || {})
        setGuardado(datos); setForm(datos); setDisponible(true)
      }
    }).catch(() => {
      if (activo) setMensaje({ error: true, texto: 'No se pudo cargar el perfil personal.' })
    }).finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [tienda.id, tienda.codigo_acceso])

  useEffect(() => {
    if (!archivo) { setPreview(''); return }
    const url = URL.createObjectURL(archivo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [archivo])

  useEffect(() => { setImagenError(false) }, [preview, form.avatar_url])

  useEffect(() => {
    const anterior = ultimoAvatar.current
    const nuevo = tienda.avatar_url || ''
    if (anterior === nuevo) return
    ultimoAvatar.current = nuevo
    setGuardado(prev => ({ ...prev, avatar_url: nuevo }))
    setForm(prev => prev.avatar_url === anterior ? { ...prev, avatar_url: nuevo } : prev)
  }, [tienda.avatar_url])

  const cambiar = e => { setForm(prev => ({ ...prev, [e.target.name]: e.target.value })); setMensaje(null) }
  const error = texto => setMensaje({ error: true, texto })
  const elegirFoto = e => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return error('Selecciona una imagen JPG, PNG o WEBP.')
    if (file.size > 4 * 1024 * 1024) return error('La foto no debe superar 4 MB.')
    setArchivo(file); setMensaje(null)
  }
  const descartar = () => { setForm(guardado); setArchivo(null); setMensaje(null) }

  const guardar = async e => {
    e.preventDefault()
    if (!disponible || guardando) return
    const usuario = normalizarUsuario(form.usuario)
    if (!usuario || !usuarioTieneCaracteresValidos(usuario) || usuario.length > 60) return error('El nombre de usuario solo admite letras, números, puntos y guiones (máximo 60 caracteres).')
    if (form.fecha_nacimiento && form.fecha_nacimiento > hoyLocal()) return error('La fecha de nacimiento no puede ser futura.')
    setGuardando(true); setMensaje(null)
    try {
      let avatar_url = form.avatar_url
      if (archivo) {
        const subida = await subirAvatarTienda(tienda.id, archivo)
        if (subida.error) throw subida.error
        avatar_url = subida.publicUrl
      }
      const { data, error: err } = await guardarPerfilPersonal(tienda, { ...form, usuario, nombre: form.nombre.trim(), apellido: form.apellido.trim(), avatar_url })
      if (err) throw err
      const datos = datosIniciales(tienda, data || { ...form, usuario, avatar_url })
      setGuardado(datos); setForm(datos); setArchivo(null)
      onActualizado({ usuario: datos.usuario, avatar_url: datos.avatar_url || null })
      setMensaje({ error: false, texto: 'Datos personales guardados correctamente.' })
    } catch (err) {
      error(err.code === '23505' ? 'Este nombre de usuario ya está en uso. Elige otro.' : err.message || 'No se pudo guardar el perfil.')
    } finally { setGuardando(false) }
  }

  const foto = preview || form.avatar_url
  const bloqueado = cargando || guardando || !disponible
  return (
    <section style={styles.cardSection} className="section-card-responsive personal-profile-section" aria-labelledby="personal-profile-title">
      <div style={styles.sectionHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <User size={20} color="var(--brand)" />
          <h2 id="personal-profile-title" style={styles.sectionTitle}>Datos del usuario</h2>
        </div>
      </div>
      <form onSubmit={guardar} className="personal-profile-form" aria-busy={cargando || guardando}>
        <div className="personal-profile-photo">
          <span style={styles.formLabel}>Foto de perfil</span>
          <div className="personal-profile-avatar">
            {foto && !imagenError ? <img src={foto} alt="Foto de perfil" onError={() => setImagenError(true)} /> : <User size={38} strokeWidth={1.7} />}
          </div>
          <input ref={fotoInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={elegirFoto} />
          <div className="personal-profile-photo-actions">
            <button type="button" style={styles.btnSecundarioSm} onClick={() => fotoInput.current?.click()} disabled={bloqueado}><Camera size={15} /> {foto ? 'Cambiar foto' : 'Subir foto'}</button>
            {foto && <button type="button" style={styles.btnSecundarioSm} disabled={bloqueado} onClick={() => { setArchivo(null); setForm(p => ({ ...p, avatar_url: '' })); setMensaje(null) }}><Trash2 size={14} /> Quitar</button>}
          </div>
          <small>JPG, PNG o WEBP · Máximo 4 MB</small>
        </div>
        <div className="personal-profile-fields">
          <label><span style={styles.formLabel}>Nombres</span><input name="nombre" value={form.nombre} onChange={cambiar} maxLength={100} placeholder="Tus nombres" autoComplete="given-name" disabled={bloqueado} style={styles.formInput} /></label>
          <label><span style={styles.formLabel}>Apellidos</span><input name="apellido" value={form.apellido} onChange={cambiar} maxLength={100} placeholder="Tus apellidos" autoComplete="family-name" disabled={bloqueado} style={styles.formInput} /></label>
          <label><span style={styles.formLabel}>Género</span><select name="genero" value={form.genero} onChange={cambiar} disabled={bloqueado} style={styles.formInput}><option value="">Sin especificar</option><option value="mujer">Mujer</option><option value="hombre">Hombre</option><option value="otro">Otro</option><option value="prefiero_no_decir">Prefiero no decirlo</option></select></label>
          <label><span style={styles.formLabel}>Fecha de nacimiento</span><input name="fecha_nacimiento" type="date" max={hoyLocal()} value={form.fecha_nacimiento} onChange={cambiar} autoComplete="bday" disabled={bloqueado} style={styles.formInput} /></label>
          <label className="personal-profile-username"><span style={styles.formLabel}>Nombre de usuario *</span><input name="usuario" value={form.usuario} onChange={cambiar} autoComplete="username" maxLength={60} required disabled={bloqueado} style={styles.formInput} /><small>Este es el usuario que utilizarás para iniciar sesión.</small></label>
        </div>
        {mensaje && <div className={`personal-profile-feedback ${mensaje.error ? 'is-error' : 'is-success'}`} role="status">{mensaje.error ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}{mensaje.texto}</div>}
        <div className="personal-profile-actions">
          <button type="submit" style={styles.btnGuardarProducto} disabled={bloqueado}>{guardando ? 'Guardando...' : 'Guardar datos personales'}</button>
          <button type="button" style={styles.btnSecundario} disabled={bloqueado} onClick={descartar}>Descartar cambios</button>
        </div>
      </form>
    </section>
  )
}
