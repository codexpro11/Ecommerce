import Reveal from '../ui/Reveal';
import ProductCard from './ProductCard';
import './ProductRail.css';

/** A row that scrolls sideways. `ranked` numbers the products in order. */
export default function ProductRail({ products, ranked = false, label }) {
  return (
    <ol className={`product-rail ${ranked ? 'product-rail--ranked' : ''}`} aria-label={label} tabIndex={0}>
      {products.map((product, i) => (
        <Reveal as="li" key={product.id} index={i}>
          {ranked && (
            <span className="product-rail-rank" aria-hidden="true">
              {i + 1}
            </span>
          )}
          <ProductCard product={product} />
        </Reveal>
      ))}
    </ol>
  );
}
