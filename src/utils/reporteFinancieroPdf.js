// PDF vectorial A4, con texto seleccionable. Sin dependencias ni servicios externos.
const WIDTH = 595.28
const HEIGHT = 841.89
const WIN_ANSI = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '–': 150, '—': 151 }

function pdfText(value) {
  return Array.from(String(value ?? '').normalize('NFC'), ch => {
    const code = ch.charCodeAt(0)
    return (WIN_ANSI[ch] ?? (code >= 32 && code <= 255 ? code : 63)).toString(16).padStart(2, '0')
  }).join('')
}

function pdfColor(hex) {
  const color = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#0F766E'
  return color.slice(1).match(/../g).map(c => (parseInt(c, 16) / 255).toFixed(3)).join(' ')
}

const dollars = value => `$${Number(value).toFixed(2)}`

export function crearReporteFinancieroPdf({ nombreTienda, color, ingresos, cantidadPagados, pendientePorCobrar, fecha = new Date() }) {
  const commands = []
  const ink = '#0F172A'
  const muted = '#475569'
  const line = '#DCE3EA'
  const brand = /^#[0-9a-f]{6}$/i.test(color) ? color : '#0F766E'
  const rect = (x, top, w, h, fill, stroke) => {
    commands.push(`${pdfColor(fill)} rg ${stroke ? `${pdfColor(stroke)} RG 0.7 w ` : ''}${x} ${HEIGHT - top - h} ${w} ${h} re ${stroke ? 'B' : 'f'}`)
  }
  const text = (value, x, top, size = 12, fill = ink, bold = false) => {
    commands.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${pdfColor(fill)} rg 1 0 0 1 ${x} ${HEIGHT - top} Tm <${pdfText(value)}> Tj ET`)
  }
  const fit = (value, width, size) => Math.min(size, width / (Math.max(String(value).length, 1) * 0.68))
  const fechaTexto = fecha.toLocaleString('es-EC', { dateStyle: 'long', timeStyle: 'short', hour12: false })
  const nombre = String(nombreTienda || 'Mi tienda').replace(/\s+/g, ' ').trim()

  rect(0, 0, WIDTH, 10, brand)
  text('REPORTE FINANCIERO', 42, 61, 24, ink, true)
  text(nombre, 42, 91, fit(nombre, 510, 16), brand, true)
  text(`Generado: ${fechaTexto}`, 42, 115, 10, muted)
  text('Moneda: dólares estadounidenses (USD)', 42, 132, 10, muted)
  rect(42, 150, 511, 1, line)

  text('Ingresos por período', 42, 183, 15, ink, true)
  const periodos = [
    ['Últimos 7 días', ingresos.semana, 'Ingresos de la semana'],
    ['Mes calendario actual', ingresos.mes, 'Ingresos del mes'],
    ['Año calendario actual', ingresos.anio, 'Ingresos del año'],
  ]
  periodos.forEach(([periodo, monto, label], i) => {
    const x = 42 + i * 173
    rect(x, 200, 165, 103, '#F8FAFC', line)
    rect(x, 200, 165, 3, brand)
    text(label, x + 12, 227, 10, muted, true)
    const value = dollars(monto)
    text(value, x + 12, 260, fit(value, 141, 23), ink, true)
    text(periodo, x + 12, 281, 9, muted)
  })

  text('Resumen general', 42, 344, 15, ink, true)
  rect(42, 361, 511, 32, '#F1F5F9')
  text('Indicador', 56, 381, 10, muted, true)
  text('Resultado', 390, 381, 10, muted, true)
  const resumen = [
    ['Ventas totales pagadas', `${cantidadPagados} pedidos`, ink],
    ['Ticket promedio', dollars(ingresos.ticketPromedio), ink],
    ['Total histórico cobrado', dollars(ingresos.historico), brand],
    ['Pendiente por cobrar', dollars(pendientePorCobrar), '#B45309'],
  ]
  resumen.forEach(([label, value, fill], i) => {
    const top = 393 + i * 44
    rect(42, top, 511, 44, i % 2 ? '#F8FAFC' : '#FFFFFF')
    rect(42, top + 43, 511, 0.7, line)
    text(label, 56, top + 27, 12, ink)
    text(value, 390, top + 27, fit(value, 149, 14), fill, true)
  })

  rect(42, 599, 511, 81, '#F8FAFC', line)
  text('Criterios del reporte', 56, 620, 11, ink, true)
  text('Los ingresos y el ticket promedio consideran únicamente pedidos pagados.', 56, 639, 10, muted)
  text('Los períodos se calculan según la fecha de creación de cada pedido.', 56, 654, 10, muted)
  text('El saldo pendiente corresponde a pedidos aún pendientes de pago.', 56, 669, 10, muted)

  rect(42, 774, 511, 1, line)
  text('Catálogo Estudiantil Web', 42, 795, 10, muted)
  text('Página 1 de 1', 485, 795, 10, muted)

  // Las cadenas de contenido son ASCII; los textos WinAnsi se insertan como hex.
  // Así las posiciones xref y la longitud del stream coinciden con los bytes.
  const stream = commands.join('\n') + '\n'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  objects.forEach((object, i) => {
    offsets.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.slice(1).forEach(offset => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n` })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new TextEncoder().encode(pdf)
}

export function descargarReporteFinanciero(datos, slug) {
  const fecha = new Date()
  const bytes = crearReporteFinancieroPdf({ ...datos, fecha })
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
  const enlace = document.createElement('a')
  const dia = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`
  const tienda = String(slug || 'tienda').replace(/[^a-zA-Z0-9_-]/g, '-')
  enlace.href = url
  enlace.download = `reporte-financiero-${tienda}-${dia}.pdf`
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
