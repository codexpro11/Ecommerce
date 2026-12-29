import { useWishlist } from '../../context/contexts';
import Icon from '../ui/Icon';
import './WishlistButton.css';

export default function WishlistButton({ product, className = '' }) {
  const { has, toggle } = useWishlist();
  const saved = has(product.id);
  return (
    <button
      type="button"
      className={`wishlist-btn ${saved ? 'is-saved' : ''} ${className}`}
      onClick={() => toggle(product)}
      aria-pressed={saved}
      aria-label={`Save ${product.productName} to wishlist`}
    >
      <Icon name="heart" filled={saved} />
    </button>
  );
}
