import { formatPrice } from '../../lib/format';
import { discountOf } from '../../lib/products';
import './Price.css';

export default function Price({ product, className = '' }) {
  const discount = discountOf(product);
  return (
    <p className={`price ${className}`}>
      <span>{formatPrice(product.price)}</span>
      {discount && (
        <>
          <s>
            <span className="visually-hidden">Was </span>
            {formatPrice(product.originalPrice)}
          </s>
          <span className="price-off">{discount}% off</span>
        </>
      )}
    </p>
  );
}
