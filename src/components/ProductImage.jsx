import { useState } from 'react'
import { Package, Maximize2 } from 'lucide-react'

export default function ProductImage({ src, name, onExpand }) {
  const [failed, setFailed] = useState(false)
  const canShow = Boolean(src) && !failed

  if (!canShow) {
    return (
      <div className="product-image-placeholder" role="img" aria-label="Imagen no disponible">
        <Package size={38} strokeWidth={1.3} />
        <span>Sin imagen</span>
      </div>
    )
  }

  const image = <img src={src} alt={name || 'Producto'} loading="lazy" decoding="async" onError={() => setFailed(true)} />
  return onExpand ? (
    <button className="product-image-trigger" type="button" onClick={onExpand} aria-label={'Ampliar imagen de ' + name}>
      {image}
      <span className="product-image-expand"><Maximize2 size={16} /></span>
    </button>
  ) : image
}
