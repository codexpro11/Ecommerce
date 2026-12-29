import Reveal from '../ui/Reveal';
import ProductCard from './ProductCard';
import './ProductGrid.css';

/** `lead` gives the first product a double-size tile. */
export default function ProductGrid({ products, lead = false, headingLevel }) {
  return (
    <ul className={`product-grid ${lead ? 'product-grid--lead' : ''}`}>
      {products.map((product, i) => (
        <Reveal as="li" key={product.id} index={i}>
          <ProductCard product={product} eager={i < 2} headingLevel={headingLevel} />
        </Reveal>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="product-grid" role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="product-skeleton">
          <div />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}
