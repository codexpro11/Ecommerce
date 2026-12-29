import { useState } from 'react';
import { API_IS_REMOTE, getProductImageUrl } from '../../api/client';
import { useCatalogue } from '../../context/contexts';
import { categoryKey } from '../../lib/products';
import { findCutout } from '../../lib/cutout';
import './ProductImage.css';

/**
 * A product photo on its category's backdrop paper. A photo with a plain white
 * background is lifted onto the paper and scaled so every product fills its frame
 * alike. Any other photo fills the frame. Set the frame's shape with `className`.
 */
export default function ProductImage({ product, alt = '', eager = false, className = '', children }) {
  const { categories } = useCatalogue();
  const [photo, setPhoto] = useState({ id: null, status: 'loading', cutout: null });
  const tone = categories.find((c) => c.key === categoryKey(product.category))?.tone ?? 'stone';

  // Moving to another product reuses this component, so an earlier photo's result does not count
  const status = !product.imageName ? 'missing' : photo.id === product.id ? photo.status : 'loading';
  const cutout = status === 'ready' ? photo.cutout : null;

  return (
    <div className={`product-image product-image--${status} ${className}`} style={{ '--paper': `var(--paper-${tone})` }}>
      {status === 'missing' ? (
        <span className="product-image-missing" aria-hidden="true">
          {product.productName}
        </span>
      ) : (
        <img
          key={product.id}
          src={getProductImageUrl(product.id)}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : 'auto'}
          decoding="async"
          crossOrigin={API_IS_REMOTE ? 'anonymous' : undefined}
          className={cutout ? 'is-cutout' : undefined}
          style={cutout ?? undefined}
          onLoad={(e) => setPhoto({ id: product.id, status: 'ready', cutout: findCutout(e.currentTarget) })}
          onError={() => setPhoto({ id: product.id, status: 'missing', cutout: null })}
        />
      )}
      {children}
    </div>
  );
}
