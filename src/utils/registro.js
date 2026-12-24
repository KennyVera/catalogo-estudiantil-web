/** Normaliza usuarios de forma idéntica en registro, disponibilidad y acceso. */
export function normalizarUsuario(valor) {
  return String(valor ?? '').trim().normalize('NFC').toLowerCase().normalize('NFC')
}

export function usuarioTieneCaracteresValidos(valor) {
  return /^[\p{L}\p{M}\p{Nd}._-]+$/u.test(normalizarUsuario(valor))
}

/** Devuelve el número móvil ecuatoriano en formato internacional sin +, o null. */
export function normalizarWhatsAppEcuador(valor) {
  const numero = String(valor ?? '').replace(/[\s()+.-]/g, '')
  const nacional = numero.startsWith('593') ? numero.slice(3) : numero
  const sinCero = nacional.startsWith('0') ? nacional.slice(1) : nacional
  return /^9\d{8}$/.test(sinCero) ? '593' + sinCero : null
}
