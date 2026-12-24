// ============================================================
// services/tiendaService.js
// Operaciones sobre la tabla `tiendas`
// ============================================================
import { supabase } from '../supabaseClient'
import { normalizarUsuario } from '../utils/registro'

const CAMPOS_PUBLICOS = 'id,nombre_tienda,slug,telefono_whatsapp,logo_url,color_tema,activo'
const CAMPOS_CUENTA = `${CAMPOS_PUBLICOS},usuario,avatar_url`
const faltaFuncion = error => ['PGRST202', '42883'].includes(error?.code)

export async function obtenerDatosNegocio(tiendaId) {
  return supabase.from('tiendas')
    .select('nombre_tienda,telefono_whatsapp,logo_url')
    .eq('id', tiendaId)
    .eq('activo', true)
    .single()
}

export async function obtenerPerfilPersonal(tienda) {
  return supabase.rpc('obtener_perfil_personal', { p_tienda: tienda.id, p_password: tienda.codigo_acceso })
}

export async function guardarPerfilPersonal(tienda, perfil) {
  return supabase.rpc('guardar_perfil_personal', {
    p_tienda: tienda.id, p_password: tienda.codigo_acceso, p_nombre: perfil.nombre,
    p_apellido: perfil.apellido, p_genero: perfil.genero || null,
    p_fecha: perfil.fecha_nacimiento || null, p_usuario: normalizarUsuario(perfil.usuario),
    p_avatar: perfil.avatar_url || null,
  })
}

/**
 * Autentica una tienda activa por usuario y contraseña (codigo_acceso).
 * @param {string} usuario
 * @param {string} password
 */
export async function loginConCredenciales(usuario, password) {
  const resultado = await supabase.rpc('autenticar_tienda', { p_usuario: normalizarUsuario(usuario), p_password: password.trim() })
  if (!faltaFuncion(resultado.error)) {
    return { data: resultado.data ? { ...resultado.data, codigo_acceso: password.trim() } : null, error: resultado.error }
  }
  const { data, error } = await supabase
    .from('tiendas')
    .select('*')
    .eq('usuario', normalizarUsuario(usuario))
    .eq('codigo_acceso', password.trim())
    .eq('activo', true)
    .single()

  return { data, error }
}

/**
 * Busca una tienda activa por su slug (vista pública).
 * @param {string} slug
 */
export async function getTiendaPorSlug(slug) {
  const { data, error } = await supabase
    .from('tiendas')
    .select(CAMPOS_PUBLICOS)
    .eq('slug', slug)
    .eq('activo', true)
    .single()

  return { data, error }
}

/**
 * Verifica si un usuario ya está en uso.
 * @param {string} usuario
 */
export async function usuarioDisponible(usuario) {
  const { data, error } = await supabase
    .from('tiendas')
    .select('id')
    .eq('usuario', normalizarUsuario(usuario))
    .maybeSingle()

  if (error) throw error
  return !data // true = disponible
}

/**
 * Verifica si un slug ya está en uso.
 * @param {string} slug
 */
export async function slugDisponible(slug) {
  const { data, error } = await supabase
    .from('tiendas')
    .select('id')
    .eq('slug', slug)
    .maybeSingle()

  if (error) throw error
  return !data // true = disponible
}

/**
 * Genera un slug único en base al nombre_tienda.
 * Si el slug ya existe, añade un sufijo aleatorio o contador.
 * @param {string} nombre
 */
export async function generarSlugUnico(nombre) {
  const baseSlug = nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // quita tildes
    .replace(/[^a-z0-9\s-]/g, '')    // solo letras, números, espacios y guiones
    .trim()
    .replace(/\s+/g, '-')            // espacios → guiones
    .replace(/-+/g, '-')             // guiones duplicados
    || 'tienda'

  let slugCandidato = baseSlug
  let disponible = await slugDisponible(slugCandidato)
  let contador = 1

  while (!disponible) {
    contador++
    slugCandidato = `${baseSlug}-${contador}`
    disponible = await slugDisponible(slugCandidato)
  }

  return slugCandidato
}

/**
 * Registra una nueva tienda con activo = true.
 * @param {{ nombre_tienda, usuario, slug, telefono_whatsapp, codigo_acceso }} payload
 */
export async function registrarTienda(payload) {
  const { data, error } = await supabase
    .from('tiendas')
    .insert([
      {
        ...payload,
        usuario: normalizarUsuario(payload.usuario),
        activo: true,
      },
    ])
    .select(CAMPOS_CUENTA)
    .single()

  return { data: data ? { ...data, codigo_acceso: payload.codigo_acceso } : null, error }
}

/**
 * Sube la foto de perfil al bucket 'avatars' de Supabase y actualiza avatar_url en tiendas.
 * @param {number|string} tiendaId
 * @param {File} file
 */
export async function subirAvatarTienda(tiendaId, file) {
  try {
    const extension = file.name.split('.').pop()
    const filePath = `avatar-${tiendaId}-${Date.now()}.${extension}`

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
      })

    if (uploadError) {
      return { publicUrl: null, error: uploadError }
    }

    const { data: urlData } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath)

    return { publicUrl: urlData.publicUrl, error: null }
  } catch (err) {
    return { publicUrl: null, error: err }
  }
}

export async function actualizarFotoPerfil(tienda, file) {
  const { publicUrl, error } = await subirAvatarTienda(tienda.id, file)
  if (error) return { data: null, error }
  return actualizarConfiguracionTienda(tienda, { avatar_url: publicUrl })
}

/**
 * Actualiza la contraseña (codigo_acceso) de la tienda.
 * @param {number|string} tiendaId
 * @param {string} nuevaPassword
 */
export async function actualizarPassword(tienda, nuevaPassword, actual) {
  const resultado = await supabase.rpc('cambiar_password_tienda', { p_tienda: tienda.id, p_password: actual, p_nueva: nuevaPassword.trim() })
  if (!faltaFuncion(resultado.error)) return resultado
  const { data, error } = await supabase
    .from('tiendas')
    .update({ codigo_acceso: nuevaPassword.trim() })
    .eq('id', tienda.id)
    .select()
    .single()

  return { data, error }
}

/**
 * Sube el logo de la tienda a Supabase Storage y retorna la URL pública.
 * @param {number|string} tiendaId
 * @param {File} file
 */
export async function subirLogoTienda(tiendaId, file) {
  try {
    const extension = file.name.split('.').pop()
    const filePath = `logo-${tiendaId}-${Date.now()}.${extension}`

    // Intentamos en bucket 'avatars' o 'productos'
    let bucketName = 'avatars'
    let uploadRes = await supabase.storage
      .from(bucketName)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
      })

    if (uploadRes.error) {
      bucketName = 'productos'
      uploadRes = await supabase.storage
        .from(bucketName)
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: true,
        })
    }

    if (uploadRes.error) {
      return { publicUrl: null, error: uploadRes.error }
    }

    const { data: urlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(filePath)

    return { publicUrl: urlData.publicUrl, error: null }
  } catch (err) {
    return { publicUrl: null, error: err }
  }
}

/**
 * Actualiza los datos de configuración de la tienda (nombre, teléfono, logo_url).
 * @param {number|string} tiendaId
 * @param {{ nombre_tienda?: string, telefono_whatsapp?: string, logo_url?: string }} payload
 */
export async function actualizarConfiguracionTienda(tienda, payload) {
  const resultado = await supabase.rpc('actualizar_configuracion_tienda', { p_tienda: tienda.id, p_password: tienda.codigo_acceso, p_campos: payload })
  if (!faltaFuncion(resultado.error)) return resultado
  const { data, error } = await supabase
    .from('tiendas')
    .update(payload)
    .eq('id', tienda.id)
    .select()
    .single()

  return { data, error }
}


