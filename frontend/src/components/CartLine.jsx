import { Link } from 'react-router-dom';
import { useCart } from '../context/contexts';
import { formatPrice } from '../lib/format';
import ProductImage from './product/ProductImage';
import QuantityStepper from './ui/QuantityStepper';
import './CartLine.css';

/** One line from useCartLines(). */
export default function CartLine({ line, onNavigate }) {
  const { dispatch } = useCart();
  const { productId, productName, price, quantity, max, problem, product } = line;
  return (
    <li className="cart-line">
      <Link to={`/product/${productId}`} onClick={onNavigate} tabIndex={-1} aria-hidden="true">
        <ProductImage product={product ?? { id: productId, productName }} />
      </Link>
      <div className="cart-line-info">
        <div className="cart-line-top">
          <Link to={`/product/${productId}`} onClick={onNavigate} className="cart-line-name">
            {productName}
          </Link>
          <span className="cart-line-price">{formatPrice(price * quantity)}</span>
        </div>
        {product?.brand && <p className="muted">{product.brand}</p>}
        {problem && <p className="cart-line-problem">{problem}</p>}
        <div className="cart-line-actions">
          <QuantityStepper
            value={quantity}
            max={max}
            onChange={(next) => dispatch({ type: 'SET_QUANTITY', productId, quantity: next })}
            label={`Quantity of ${productName}`}
          />
          <button
            type="button"
            className="cart-line-remove"
            onClick={() => dispatch({ type: 'REMOVE', productId })}
            aria-label={`Remove ${productName}`}
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}
