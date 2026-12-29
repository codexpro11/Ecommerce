import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/contexts';
import { isBuyable, stockOf, stockStatus, toCartItem } from '../../lib/products';
import Icon from '../ui/Icon';
import Price from './Price';
import ProductImage from './ProductImage';
import Rating from './Rating';
import WishlistButton from './WishlistButton';
import './ProductCard.css';

const ADDED_MS = 1600;

export default function ProductCard({ product, eager = false, headingLevel = 'h3' }) {
  const Heading = headingLevel;
  const { level, label } = stockStatus(product);
  return (
    <article className="product-card">
      <div className="product-card-frame">
        <ProductImage product={product} eager={eager} />
        <WishlistButton product={product} className="product-card-save" />
        {level !== 'ok' && <span className={`product-card-flag is-${level}`}>{label}</span>}
        {isBuyable(product) && <QuickAdd product={product} />}
      </div>
      <div className="product-card-info">
        <Heading>
          <Link to={`/product/${product.id}`}>{product.productName}</Link>
        </Heading>
        {product.brand && <p className="product-card-brand">{product.brand}</p>}
        <Rating product={product} />
        <Price product={product} />
      </div>
    </article>
  );
}

function QuickAdd({ product }) {
  const { cart, addItem } = useCart();
  const [added, setAdded] = useState(false);
  const inCart = cart.find((item) => item.productId === product.id)?.quantity ?? 0;
  const allInCart = inCart >= stockOf(product);

  useEffect(() => {
    if (!added) return undefined;
    const timer = setTimeout(() => setAdded(false), ADDED_MS);
    return () => clearTimeout(timer);
  }, [added]);

  const text = added ? 'Added' : allInCart ? 'All in bag' : 'Add to bag';
  return (
    <button
      type="button"
      className={`quick-add ${added ? 'is-added' : ''}`}
      disabled={allInCart && !added}
      onClick={() => {
        if (added && allInCart) return;
        addItem(toCartItem(product));
        setAdded(true);
      }}
      aria-label={`${text}: ${product.productName}`}
    >
      <span className="quick-add-text">{text}</span>
      <Icon name={added || allInCart ? 'check' : 'plus'} size={20} />
    </button>
  );
}
