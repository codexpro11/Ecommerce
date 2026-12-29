import { Link } from 'react-router-dom';
import { useCart } from '../../context/contexts';
import { stockOf, stockStatus, toCartItem } from '../../lib/products';
import Price from '../product/Price';
import ProductImage from '../product/ProductImage';
import Reveal from '../ui/Reveal';
import './Spotlight.css';

/** A full-width banner for one product. */
export default function Spotlight({ product }) {
  const { cart, addItem, open } = useCart();
  const inCart = cart.find((item) => item.productId === product.id)?.quantity ?? 0;
  return (
    <section className="spotlight section" aria-labelledby="spotlight">
      <Link to={`/product/${product.id}`} className="spotlight-photo" tabIndex={-1} aria-hidden="true">
        <ProductImage product={product} />
      </Link>
      <Reveal className="spotlight-text">
        <h2 id="spotlight">
          <Link to={`/product/${product.id}`}>{product.productName}</Link>
        </h2>
        {product.description && <p className="spotlight-description">{product.description}</p>}
        <Price product={product} className="spotlight-price" />
        <div className="spotlight-actions">
          <button
            type="button"
            className="btn btn-accent"
            onClick={() => {
              if (inCart < stockOf(product)) addItem(toCartItem(product));
              open();
            }}
          >
            {inCart < stockOf(product) ? 'Add to bag' : 'View bag'}
          </button>
          <span>{stockStatus(product).label}</span>
        </div>
      </Reveal>
    </section>
  );
}
